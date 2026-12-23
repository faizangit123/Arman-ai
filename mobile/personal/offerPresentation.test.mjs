import {test} from 'node:test';
import assert from 'node:assert/strict';
import {priceRows,priceDetail,sellerFindings} from './offerPresentation.ts';
test('shipping breakdown expires and cannot attach to a later comparison or swapped seller',()=>{
  const review={rows:[{site:'a',time:100},{site:'b',time:100}]};
  const totals=[{site:'a',amount:305.5},{site:'b',amount:206,changed:true}];
  const data=priceRows({review,state:'checked',totals},300);
  assert.match(priceDetail(data,review,0,109),/305.5.*\nAbove ₹300 before other charges/);
  assert.doesNotMatch(priceDetail(data,review,1,109),/206|Within/);
  assert.equal(priceDetail(data,{...review},0,109),undefined);
  assert.equal(priceRows({review,state:'checked',totals:[...totals].reverse()}),undefined);
  assert.equal(priceDetail(data,review,0,120100),'Refresh required');
});
test('each seller gets one scoped figure and conflicting variants require review',()=>{
  const a={site:'a',subtotalINR:65},b={site:'b',subtotalINR:50};
  const data={kind:'offers',state:'refreshed',offers:[a,b]};
  assert.deepEqual(sellerFindings(data).map(f=>f.offers),[[a],[b]]);
  assert.equal(sellerFindings({...data,offers:[a,a]})[0].kind,'clarification');
});
