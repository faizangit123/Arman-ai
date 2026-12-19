import {test} from 'node:test';
import assert from 'node:assert/strict';
import {priceRequest,readOffer,describePrices,checkPage} from './marketplace.ts';

const amazon='https://www.amazon.in/dp/EXAMPLE';
const other='https://www.flipkart.com/fixture';
const pair=priceRequest('Compare '+amazon+' and '+other);
const shippingDetails={'@type':'OfferShippingDetails',shippingDestination:{addressCountry:'IN'},
  shippingRate:{currency:'INR',value:'50.15'}};
function page(patch={},gtin='4006381333931'){
  const offers={'@type':'Offer',price:'550.20',priceCurrency:'INR',availability:'https://schema.org/InStock',shippingDetails,...patch};
  return '<script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:'Fixture',gtin,offers})+'</script>';
}
const describe=(second,gtin)=>describePrices([readOffer(page()),readOffer(page(second,gtin))].map(
  (listing,i)=>({...pair[i],listing,time:1000})));

test('comparison accepts distinct supported HTTPS origins and preserves link order',()=>{
  assert.deepEqual(pair.map(p=>p.url),[amazon,other]);
  assert.equal(priceRequest('compare '+other+' aur '+amazon)[0].site,'Flipkart');
  for(const invalid of [amazon,'https://amazon.in.invalid/a','https://amazon.in@invalid.example/a','https://amazon.in\\@evil/a']){
    assert.deepEqual(priceRequest('compare '+amazon+' with '+invalid),[]);
  }
});

test('only matching valid identifiers allow a subtotal comparison, including free delivery',()=>{
  const free={shippingDetails:{...shippingDetails,shippingRate:{currency:'INR',value:'0'}}};
  const result=describe({...free,price:'599.95'});
  assert.match(result,/subtotal ₹600.35/);
  assert.match(result,/Flipkart has the lower listed subtotal by ₹0.4\./);
  assert.match(result,/Eligibility and checkout totals are unverified/);
  for(const id of ['4006381333932','012345678905',null]){
    const text=describe(free,id);
    assert.doesNotMatch(text,/lower listed|subtotals match/);
    assert.match(text,/same product variant/);
  }
});

test('regions, price conditions and multiple shipping rates prevent ranking',()=>{
  for(const details of [undefined,[shippingDetails,shippingDetails],{...shippingDetails,doesNotShip:true},
    {...shippingDetails,shippingDestination:{addressCountry:'IN',addressRegion:'KA'}},
    {...shippingDetails,shippingRate:{currency:'USD',value:0}}]){
    const text=describe({shippingDetails:details});
    assert.match(text,/shipping unknown/);
    assert.doesNotMatch(text,/lower listed|subtotals match/);
  }
  const limited=describe({validForMemberTier:'members'});
  assert.match(limited,/offer conditions/);
  assert.doesNotMatch(limited,/lower listed|subtotals match/);
});

test('reject conflicting products, invalid dates and unsupported prices',()=>{
  for(const html of [page()+page(),page({priceValidUntil:'2099-02-30'}),page({priceValidUntil:'2020-01-01'}),
    page({price:[500]}),page({price:'0'}),page({priceCurrency:'USD'}),page({availability:'https://schema.org/SoldOut'})]){
    assert.equal(readOffer(html),undefined);
  }
});

test('an aborted, redirected or oversized result cannot supply a price',async t=>{
  const controller=new AbortController();
  const response={ok:true,url:amazon,headers:new Headers({'content-type':'text/html'}),text:async()=>page()};
  const fake=t.mock.method(globalThis,'fetch',async()=>response);
  for(const patch of [{redirected:true},{url:other},{text:async()=>' '.repeat(3500001)+page()}]){
    fake.mock.mockImplementation(async()=>({...response,...patch}));
    assert.equal((await checkPage(pair[0],controller.signal)).listing,undefined);
  }
  fake.mock.mockImplementation(async()=>response);
  controller.abort();
  assert.equal((await checkPage(pair[0],controller.signal)).listing,undefined);
});
