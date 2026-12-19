import assert from 'node:assert/strict';
import test from 'node:test';
import {SearchHandoff,readHandoff,handoffStatus} from './travelHandoff.ts';
import {searchTurn,searchQuery} from './searchReview.ts';

const trip=searchTurn('Find trains from Delhi to Jaipur tomorrow for two people in 3A under 5000',null);
test('only the saved itinerary is handed to Android and a restored outcome has no launch authority',async()=>{
  const calls=[];
  const result=await new SearchHandoff().open(trip,()=>true,async h=>calls.push(h.state),async url=>{
    assert.equal(new URL(url).searchParams.get('q'),searchQuery(trip));
    calls.push('open');return true;
  });
  const restored=readHandoff(JSON.parse(JSON.stringify(result)));
  assert.deepEqual(calls,['unknown','open','opened']);
  assert.match(handoffStatus(restored,trip),/haven’t verified/);
  assert.equal(handoffStatus(restored,{...trip,travellers:3}),'');
  assert.equal(readHandoff({...result,state:'booked'}),null);
});
test('interruption, initial persistence failure and concurrent taps cannot open a second search',async()=>{
  let count=0;
  const h=new SearchHandoff(),launch=async()=>{count++;return true;};
  await assert.rejects(h.open(trip,()=>true,async()=>{throw Error('Storage failed');},launch));
  const muted=await h.open(trip,()=>false,async()=>{},launch);
  assert.equal(muted.state,'failed');
  const args=[trip,()=>true,async()=>{},launch];
  const [first,second]=await Promise.allSettled([h.open(...args),h.open(...args)]);
  assert.equal(first.status,'fulfilled');
  assert.equal(second.status,'rejected');
  assert.equal(count,1);
});
test('an acknowledgement or final write loss leaves an uncertain result, distinct from a missing handler',async()=>{
  const attempt=async(launch,store=async()=>{})=>new SearchHandoff().open(trip,()=>true,store,launch);
  assert.equal((await attempt(async()=>{throw {code:'HANDOFF'};})).state,'failed');
  assert.equal((await attempt(async()=>{throw Error('Lost reply');})).state,'unknown');
  assert.equal((await attempt(async()=>true,async h=>{if(h.state==='opened')throw Error('Storage failed');})).state,'unknown');
});
