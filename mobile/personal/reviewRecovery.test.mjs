import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewRecovery} from './reviewRecovery.ts';
import {withdrawReview} from './withdrawReview.ts';
import {outboundLimits} from './deviceCall.ts';

const draft='communication.draft',action='phone.permission.action',conversation='conversation.checkpoint';
const both={call:true,sharing:true};
function sample(){
  const data=new Map();
  const disk={
    getItemAsync:async key=>data.get(key)??null,
    setItemAsync:async(key,value)=>{data.set(key,value);},
    deleteItemAsync:async()=>{throw Error('temporarily unavailable');},
  };
  return {data,disk};
}
test('revoked review, contact choices and retry stay withdrawn after failed deletion and restart',async()=>{
  const {data,disk}=sample();
  const port=reviewRecovery(disk);
  const original=JSON.stringify({request:{kind:'call'},destination:{name:'synthetic'}});
  const recipient={kind:'sms',body:'isolated'};
  const message=JSON.stringify({turns:[],recipient,choices:[1],dictating:'private',allocation:{revision:3}});
  data.set(draft,original);
  data.set(conversation,message);
  await port.setItemAsync(action,JSON.stringify({action:{kind:'recipient',request:recipient}}));
  assert.equal(await port.getItemAsync(draft),original);
  assert.equal(await withdrawReview(port,both),false);
  assert.ok(data.has(draft)&&data.has(action));
  const reopened=reviewRecovery(disk);
  assert.equal(await reopened.getItemAsync(draft),null);
  assert.equal(await reopened.getItemAsync(action),null);
  assert.deepEqual(JSON.parse(await reopened.getItemAsync(conversation)),{turns:[],allocation:{revision:3}});
  await reopened.setItemAsync(draft,original);
  assert.equal(await reviewRecovery(disk).getItemAsync(draft),original);
  assert.equal(await reopened.getItemAsync(action),null);
});
test('both spoken constraints survive failed cleanup for each permission recovery channel',async()=>{
  for(const [input,field] of [
    ['Phone kisi ko mat lagana, aur mera address hum dono ke beech hi rahe.','address'],
    ['मेरा पता हमारे बीच रहे और फ़ोन किसी दोस्त को भी मत मिलाना।','address'],
    ['Number apne paas hi rakhna aur phone un logon ko abhi mat karna.','number'],
    ['Kisi ko phone mat lagana aur meri contact details apne paas hi rakhna.','contact'],
    ['मेरा नंबर अपने पास रखना और फोन मत लगाना।','number'],
    ['Keep my address private and avoid dialing anybody.','address'],
    ['Mera number bas hum dono ke beech rahe aur kisi ko phone mat lagana.','number'],
    ['Koi call mat karna aur mera number mere aur tumhare beech hi rehne do.','number'],
    ['मेरा नंबर हम दोनों के बीच ही रहे और कॉल मत करना।','number'],
  ]){
    const exclusion=outboundLimits(input);
    assert.ok(exclusion?.call&&exclusion.sharing,input);
    assert.deepEqual(exclusion.fields,[field]);
    for(const [kind,pending] of [
      ['call','callReview'],['dial','recipient'],['sms','smsReview'],['whatsapp','latestReply'],['email','recipient'],
    ]){
      const {disk,data}=sample();
      const app=reviewRecovery(disk);
      const request={kind,body:'ISOLATED_FIXTURE'};
      await app.setItemAsync(draft,JSON.stringify({request}));
      await app.setItemAsync(action,JSON.stringify({action:{kind:pending,request}}));
      await app.setItemAsync(conversation,JSON.stringify({recipient:request,choices:[1],dictating:'PRIVATE',turns:[]}));
      assert.equal(await withdrawReview(app,exclusion),false);
      assert.equal(data.size,4);
      assert.deepEqual(JSON.parse(data.get('communication.revocations.v1')),{call:1,sharing:1});
      const boot=reviewRecovery(disk);
      assert.deepEqual(await Promise.all([boot.getItemAsync(draft),boot.getItemAsync(action)]),[null,null]);
      assert.deepEqual(JSON.parse(await boot.getItemAsync(conversation)),{turns:[]});
    }
  }
});
test('one restriction preserves the other channel and local permission recovery',async()=>{
  for(const call of [true,false]){
    const {disk}=sample(),port=reviewRecovery(disk);
    const review=JSON.stringify({request:{kind:call?'sms':'call'}});
    const pending=JSON.stringify({action:{kind:'reminder'}});
    await port.setItemAsync(draft,review);
    await port.setItemAsync(action,pending);
    assert.equal(await withdrawReview(port,{call,sharing:!call}),true);
    const reopened=reviewRecovery(disk);
    assert.equal(await reopened.getItemAsync(draft),review);
    assert.equal(await reopened.getItemAsync(action),pending);
  }
});
test('a generation change during a read and corrupt generation both fail closed',async()=>{
  const {disk,data}=sample(),port=reviewRecovery(disk);
  const request=JSON.stringify({request:{kind:'email'}});
  await port.setItemAsync(draft,request);
  const pending=port.getItemAsync(draft);
  await port.revoke(both);
  assert.equal(await pending,null);
  data.set('communication.revocations.v1','{');
  assert.equal(await reviewRecovery(disk).getItemAsync(draft),null);
  await assert.rejects(port.setItemAsync(draft,request));
});

test('revocation while an old checkpoint is being written cannot restore a recipient',async()=>{
  const {data,disk}=sample();
  let open,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const begun=new Promise(resolve=>{open=resolve;});
  const blocked={...disk,setItemAsync:async(k,v)=>{
    if(k===conversation){open();await gate;}
    await disk.setItemAsync(k,v);
  }};
  const app=reviewRecovery(blocked);
  const save=app.setItemAsync(conversation,JSON.stringify({recipient:{kind:'sms'},choices:['fixture'],turns:[]}));
  await begun;
  await app.revoke(both);
  release();
  await save;
  assert.deepEqual(JSON.parse(await reviewRecovery(disk).getItemAsync(conversation)),{turns:[]});
  assert.equal(data.size,2);
});

test('overlapping refusals and remount cannot observe an old grant during a marker write',async()=>{
  const {disk}=sample();
  const {promise,resolve}=Promise.withResolvers();
  let entered;
  const writing=new Promise(done=>{entered=done;});
  const port=reviewRecovery({...disk,setItemAsync:async(k,v)=>{
    if(k==='communication.revocations.v1'){entered();await promise;}
    await disk.setItemAsync(k,v);
  }});
  await port.setItemAsync(draft,JSON.stringify({request:{kind:'sms'}}));
  await port.setItemAsync(action,JSON.stringify({action:{kind:'callReview'}}));
  const first=port.revoke({call:false,sharing:true});
  await writing;
  const second=port.revoke({call:true,sharing:false});
  const restore=port.getItemAsync(draft);
  await new Promise(done=>setImmediate(done));
  resolve();
  assert.ok(await first);assert.ok(await second);
  assert.equal(await restore,null);
  const reopened=reviewRecovery(disk);
  assert.equal(await reopened.getItemAsync(draft),null);
  assert.equal(await reopened.getItemAsync(action),null);
});
