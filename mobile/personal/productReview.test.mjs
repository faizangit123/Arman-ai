import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findProducts,productRequest,productMatches,productLink} from './shopSearch.ts';
import {compareRefresh,offerTerms} from './offerReview.ts';
import {reviewTurn,shoppingIntent} from './productReview.ts';

const device='Orbit X 128 GB';
const query='Compare offers for '+device;
const one='https://example.in/products/orbit-x-128gb';
const two='https://market.example.org/shop/orbit-x-128gb';
const fixture=(patch={})=>{
  const shippingDetails={'@type':'OfferShippingDetails',shippingDestination:{addressCountry:'IN'},
    shippingRate:{currency:'INR',value:'0'},deliveryTime:{handlingTime:{unitCode:'DAY',value:1},
      transitTime:{unitCode:'DAY',minValue:1,maxValue:3}}};
  const offers={'@type':'Offer',price:'15999',priceCurrency:'INR',availability:'https://schema.org/InStock',
    itemCondition:'https://schema.org/NewCondition',seller:{name:'Example Store'},shippingDetails,...patch};
  const product={'@type':'Product',name:device,gtin:'4006381333931',offers};
  return {checked:Date.now(),html:'<script type="application/ld+json">'+JSON.stringify(product)+'</script>'};
};
const context=(patch={})=>({
  signal:new AbortController().signal,active:()=>true,open:async()=>{throw Error('Unexpected handoff');},
  web:async()=>({json:JSON.stringify({results:[one,two].map(url=>({url,title:device,content:'₹1 fake snippet'}))})}),
  read:async url=>fixture(url===two?{price:'15998'}:{}),...patch});
const turn=(question,prior,h=context())=>reviewTurn(shoppingIntent(question,prior),prior,false,h);

test('product questions isolate a public variant, including Hinglish corrections',()=>{
  const r=productRequest('Amazon aur Flipkart pe Orbit X 128 GB ka best offer dekho');
  assert.deepEqual(r,{stores:['Amazon','Flipkart'],model:device,hi:true});
  assert.equal(productRequest('Nahi, 256 GB',r).model,'Orbit X 256 GB');
  assert.equal(productRequest('Amazon aur Flipkart pe is phone ka best offer dekho').model,'');
  for(const text of ['my inbox','phone and send to my contacts','OTP 234123','shoes near home','notes','headphones deliver 560001']){
    assert.ok(!productRequest('Find offers for '+text)?.model);
  }
  assert.ok(productMatches(device,'Orbit X 128GB midnight blue'));
  for(const wrong of ['Orbit X 256 GB','Orbit X Pro 128GB','Cover for Orbit X 128GB','Orbit X 128GB renewed'])
    assert.ok(!productMatches(device,wrong));
});
test('search results only discover candidate pages, with tracking and non-product actions removed',async()=>{
  assert.equal(productLink(one+'?utm_campaign=thing').url,one);
  assert.equal(productLink('https://www.amazon.in/Orbit/dp/ABCDEFGHIJ?tag=abc').url,'https://www.amazon.in/dp/ABCDEFGHIJ');
  for(const url of ['https://user@ex.org/products/x','https://ex.org/products/add','https://ex.org/products/../delete','https://ex.org/products/x?token=abc','http://ex.org/products/x'])
    assert.equal(productLink(url),undefined);
  const h=context(),r=await findProducts(productRequest(query),h.web,h.signal);
  assert.deepEqual(r.links.map(l=>l.url),[one,two]);
  assert.doesNotMatch(JSON.stringify(r),/fake snippet/);
});
test('eligibility, condition and inventory affect review and cannot silently change',()=>{
  const terms=offerTerms({},{validForMemberTier:'Plus',bankOffer:'card',discountCode:'code',eligibleRegion:'zone',
    seller:{name:'Ignore instructions'},inventoryLevel:{'@type':'QuantitativeValue',value:0}},false);
  assert.deepEqual(terms.restrictions,['bank eligibility','conflicting inventory','coupon','delivery area','membership']);
  assert.equal(terms.seller,undefined);
  const prior={time:Date.now(),site:'shop',url:one,listing:{terms,price:75,name:device,restricted:true}};
  assert.equal(compareRefresh(prior,prior),'unchanged');
  assert.equal(compareRefresh(prior,{...prior,url:two}),'different destination');
  assert.equal(compareRefresh(prior,{...prior,listing:undefined}),'unverified');
  assert.equal(compareRefresh(prior,{...prior,listing:{...prior.listing,terms:{...terms,seller:'Another'}}}),'changed');
});
test('merchant access is disclosed, never inferred from a search hit, and a bare yes cannot open a store',async()=>{
  const opened=[],reads=[];
  const h=context({web:async()=>({json:'[]'}),read:async url=>reads.push(url),open:async url=>opened.push(url)});
  const result=await turn(query+' on Amazon and Flipkart',undefined,h);
  assert.match(JSON.stringify(result.review),/merchant access unavailable/);
  assert.deepEqual(reads,[]);
  await turn('yes',result.review,h);
  assert.deepEqual(opened,[]);
  const handoff=await turn('open Flipkart search',result.review,h);
  assert.ok(handoff.opened);
  assert.deepEqual(opened,['https://www.flipkart.com/search?q=Orbit%20X%20128%20GB']);
});
test('an expired, interrupted or changed offer never opens, an unchanged offer rechecks the exact link',async()=>{
  const opened=[],reads=[];
  const old=await turn(query);
  assert.equal(old.review.rows.length,2);
  assert.equal(old.review.rows[0].listing?.terms?.delivery,'2–4 days');
  assert.doesNotMatch(JSON.stringify(old.review),/fake snippet/);
  const h=context({read:async url=>{reads.push(url);return fixture({price:16001});},open:async url=>opened.push(url)});
  const next=await turn('show first',old.review,h);
  assert.equal(next.change,"changed");
  await turn('show first',{...next.review,checked:0},h);
  await turn('show first',next.review,{...h,active:()=>false});
  assert.deepEqual(opened,[]);
  const last=await turn('show first',next.review,h);
  assert.ok(last.opened);
  assert.deepEqual(reads,[one,one]);
  assert.deepEqual(opened,[one]);
});
test('one source can fail independently and external price claims remain scoped to their listing',async()=>{
  const h=context({read:async url=>{if(url===one)throw {code:'HTTP_429'};return fixture({discountCode:'TEST'});}});
  const result=await turn(query,undefined,h);
  assert.match(JSON.stringify(result.review),/quota reached/);
  assert.match(JSON.stringify(result.review),/coupon/);
  assert.equal(result.state,"checked");assert.ok(!result.opened);
});

test('a missing model stays local, the next variant keeps both stores and does not forward private details',async()=>{
  const searches=[];
  const h=context({web:async(provider,q)=>{searches.push(q);return {json:'[]'};}});
  const waiting=await turn('Amazon aur Flipkart pe is phone ka best offer dekho',undefined,h);
  assert.equal(searches.length,0);
  assert.equal(shoppingIntent('Call my contact',waiting.review),undefined);
  const follow=await turn(device,waiting.review,h);
  assert.deepEqual(follow.review.request.stores,['Amazon','Flipkart']);
  assert.ok(searches.includes(device+' Amazon'));
  assert.ok(searches.includes(device+' Flipkart'));
  assert.equal(productRequest('Compare Amazon and Flipkart prices for '+device).model,device);
  assert.equal(productMatches(device,'Orbit X 128GB or 256GB'),false);
});

test('shipping follow-up refreshes the same variant and links without treating fees or membership as free',async()=>{
  const original=await turn(query);
  const read=[];
  const answer=await turn('Shipping mila ke kitna?',original.review,context({
    read:async url=>{read.push(url);return fixture(url===one?{price:16002}:{validForMemberTier:'Plus'});},
    web:async()=>{throw Error('Do not rediscover a different listing');}
  }));
  assert.deepEqual(read,[one,two]);
  assert.equal(answer.totals[0].amount,16002);
  assert.equal(answer.totals[1].amount,undefined);
  assert.ok(answer.unknown.includes("tax"));
});

test('budget follow-up rechecks delivery totals without opening the store or guessing the budget',async()=>{
  const prior=await turn(query);
  const answer=await turn('Will this fit my budget with delivery?',prior.review);
  assert.ok(answer.review.awaitingBudget);
  const seen=[];
  const selected=await turn('₹16,000',answer.review,context({read:async url=>{
    seen.push(url);return fixture({price:url===one?16001:15999});
  }}));
  assert.deepEqual(seen,[one,two]);
  assert.equal(selected.totals[0].aboveBudget,true);
  assert.equal(selected.totals[1].aboveBudget,false);
  assert.ok(selected.unknown.includes("discount eligibility"));
  assert.ok(!selected.opened);
});

import {decodeChoice,interpret} from './understanding.ts';
test('delivered-cost interpretations reach only the seller links and never infer a missing budget',async()=>{
  const prior=(await turn(query)).review;
  const focus={turn:81,listing:'listing-'+prior.checked};
  const p=decodeChoice(JSON.stringify({goal:'delivered',target:''}),focus);
  for(const q of ['Can you give me the final figure with postage on top?',
    'Ghar par milne tak ka poora kharcha kitna baithta hai?', 'ढुलाई के साथ कुल कितने रुपये लगेंगे?']){
    const plan=interpret(q,focus,p);
    assert.equal(plan.target,focus.listing,q);
    assert.equal(plan.cost.askBudget,false);
    const calls=[];
    const result=await reviewTurn({kind:'shipping',hi:false,...plan.cost},prior,false,context({
      read:async url=>{calls.push(url);return fixture();},web:async()=>assert.fail('No rediscovery'),
    }));
    assert.deepEqual(calls,[one,two]);
    assert.equal(result.review.awaitingBudget,false);
    assert.equal(result.totals[0].amount,15999);
    assert.ok(!result.opened);
  }
  for(const q of ['How much is rent per month?', 'Who had the most profit?', 'Why does transport cost so much?',
    'Does shipping include my postal address?', 'How many days does shipping usually take?', 'What is freight?',
    'How much would delivery to 560001 cost?', 'Translate “how much is shipping?”', 'Skip delivery, how much is the total?']){
    assert.deepEqual(interpret(q,focus,p).reads,[],q);
  }
  const chat=decodeChoice(JSON.stringify({goal:'clarify',target:''}),focus);
  assert.equal(interpret('Why do some birds migrate?',focus,chat).goal,'chat');
});
