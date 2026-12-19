import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TripDesk,tripAction} from './tripCheckout.ts';
import {searchTurn,travelPause,travelResume} from './searchReview.ts';

const now=new Date(2030,0,1,12).valueOf();
const trip=searchTurn('Find trains from Delhi to Jaipur tomorrow for two people in 3A under 5000',null,new Date(now));
const price=(total=420000,extra={})=>({
  id:'B',service:'Rail B',depart:'2030-01-02 18:45',arrive:'2030-01-02 22:45',cabin:'3A',
  stops:2,luggage:'1 bag',terms:'Non-refundable',passengerLabel:'Two passengers',paymentLabel:'Sandbox',
  base:total-10000,fees:10000,savings:0,discount:'Coupon rejected. Members only.',total,currency:'INR',
  checked:now,expires:now+300000,...extra,
});
function setup(){
  const data={now,storage:null,submitted:0,checks:0,events:[]};
  const vault={read:async()=>data.storage,write:async v=>{
    if(v)data.events.push(JSON.parse(v).phase);
    data.storage=v;
  }};
  const provider={merchant:'Test rail',
    list:async()=>[price(490000,{id:'A'}),price()],
    refresh:async(t,id)=>{assert.equal(id,'B');return price();},
    checkout:async(t,f,attempt)=>{
      data.submitted++;
      data.events.push('dispatch');
      assert.equal(JSON.parse(data.storage).result.attempt,attempt);
      data.receipt={attempt,offer:f.id,total:f.total,currency:'INR',state:'confirmed',reference:'TEST-27'};
      throw Error('Lost acknowledgement');
    },
    status:async()=>{data.checks++;return data.receipt;},
  };
  const open=()=>new TripDesk(provider,vault,()=>data.now);
  return {data,vault,provider,open,desk:open()};
}
async function select(desk){
  await desk.run(trip,'list');
  await desk.run(trip,'second');
  assert.equal(desk.snapshot().fare.id,'B');
}
async function review(desk){
  await select(desk);
  await desk.run(trip,'review');
  assert.equal(desk.snapshot().phase,'review');
  return desk.snapshot();
}
test('mixed language selection, pause and resume are distinct from approval',()=>{
  for(const q of ['the second one','doosra','दूसरा'])assert.equal(tripAction(q),'second');
  assert.equal(tripAction('Book it'),'review');
  for(const q of ['yes','haan','go ahead','pay by card'])assert.equal(tripAction(q),undefined);
  for(const q of ['hold on','pause trip','trip rok do'])assert.ok(travelPause(q));
  for(const q of ['resume trip','continue my trip','यात्रा फिर से दिखाओ'])assert.ok(travelResume(q));
});
test('price change disarms checkout and a fresh review is required',async()=>{
  const {desk,provider,data}=setup();
  await select(desk);
  assert.match(await desk.run(trip,'discount'),/Coupon rejected/);
  provider.refresh=async()=>price(450000);
  assert.match(await desk.run(trip,'review'),/Fare changed/);
  assert.equal(desk.snapshot().phase,'changed');
  await desk.run(trip,'confirm',desk.snapshot());
  await desk.run(trip,'review');
  const reviewed=desk.snapshot();
  await desk.run(trip,'confirm');
  assert.equal(data.submitted,0);
  assert.match(await desk.run(trip,'confirm',reviewed),/unknown/);
  assert.deepEqual(data.events.slice(-2),['attempt','dispatch']);
  assert.equal(data.submitted,1);
});
test('a changed fare, traveller, terms or service during final recheck cannot be charged',async()=>{
  for(const replacement of [price(460000),price(420000,{terms:'Refundable'}),price(420000,{passengerLabel:'Different travellers'}),
    price(420000,{id:'A'}),price(420000,{fees:25000}),price(420000,{currency:'USD'}),null]){
    const {desk,provider,data}=setup();
    const approved=await review(desk);
    provider.refresh=async()=>replacement;
    await desk.run(trip,'confirm',approved);
    assert.notEqual(desk.snapshot()?.phase,'review');
    assert.equal(data.submitted,0);
  }
});
test('expired, over budget, changed trip and declined decisions never dispatch',async()=>{
  const {desk,data}=setup();
  const reviewed=await review(desk);
  await desk.run({...trip,to:'Agra'},'confirm',reviewed);
  data.now+=300001;
  assert.match(await desk.run(trip,'confirm',reviewed),/expired/);
  await desk.run(trip,'decline');
  assert.equal(desk.snapshot(),null);
  data.now=now;
  const small={...trip,budget:'4000'};
  for(const command of ['list','second'])await desk.run(small,command);
  assert.match(await desk.run(small,'review'),/budget/);
  assert.equal(data.submitted,0);
});
test('review does not survive interruption, backgrounding or restart as an authorization',async()=>{
  const {desk,data,open}=setup();
  const approved=await review(desk);
  desk.interrupt();
  await desk.run(trip,'confirm',approved);
  const reopened=open();
  await reopened.restore();
  assert.equal(reopened.snapshot().phase,'selected');
  await reopened.run(trip,'confirm',approved);
  await reopened.run(trip,'review');
  await reopened.run(trip,'confirm',reopened.snapshot(),()=>false);
  assert.equal(data.submitted,0);
});
test('interruption during provider recheck or a failed vault write prevents dispatch',async()=>{
  const {desk,vault,data,provider}=setup();
  const approved=await review(desk);
  provider.refresh=async()=>{desk.interrupt();return price();};
  await desk.run(trip,'confirm',approved);
  provider.refresh=async()=>price();
  await desk.run(trip,'review');
  vault.write=async()=>{throw Error('Unavailable');};
  await desk.run(trip,'confirm',desk.snapshot());
  assert.equal(data.submitted,0);
});
test('one dispatch across duplicate taps, process loss, cancellation and late reconciliation',async()=>{
  const {desk,data,open}=setup();
  const approved=await review(desk);
  await Promise.all([desk.run(trip,'confirm',approved),desk.run(trip,'confirm',approved)]);
  const restarted=open();
  await restarted.restore();
  assert.equal(restarted.snapshot().result.state,'unknown');
  await restarted.discard();
  for(const action of ['confirm','review','list','decline'])await restarted.run(trip,action,approved);
  assert.equal(data.submitted,1);
  assert.equal(data.checks,0);
  assert.match(await restarted.run(trip,'status'),/Booking confirmed. Ticket issuance is pending/);
  assert.equal(data.submitted,1);
  assert.equal(data.checks,1);
});
test('wrong attempt, missing reference and price mismatch cannot manufacture a ticket',async()=>{
  const {desk,data,provider}=setup();
  await desk.run(trip,'confirm',await review(desk));
  for(const patch of [{attempt:'wrong'},{reference:undefined},{total:300000},{offer:'wrong'}]){
    provider.status=async()=>({...data.receipt,state:'issued',...patch});
    await desk.run(trip,'status');
    assert.equal(desk.snapshot().result.state,'unknown');
  }
  for(const state of ['pending','paymentRequired','paid','confirmed','issued','cancelled','refunded']){
    provider.status=async()=>({...data.receipt,state});
    await desk.run(trip,'status');
    assert.equal(desk.snapshot().result.state,state);
  }
  assert.equal(data.submitted,1);
});
