import assert from 'node:assert/strict';
import test from 'node:test';
import {matchesModel,modelMessage,queryModel,voiceInventory} from './offlineLanguage.ts';
import {spokenLocale} from './companionLogic.ts';

test('recognition language matching distinguishes installed regions and maps Hinglish',()=>{
  assert.equal(matchesModel(spokenLocale('en-IN-x-hinglish'),['en_IN']),true);
  assert.equal(matchesModel('en-IN',['en-US']),false);
  assert.equal(matchesModel('hi-IN',['en-IN','HI_in']),true);
});

test('an Android request or scheduled download is not installation proof',async()=>{
  for(const state of ['scheduled','requested','failed','unavailable','busy','unknown']){
    const calls=[];
    const result=await queryModel('hi-IN',true,async(tag,download)=>{calls.push([tag,download]);return state;});
    assert.deepEqual(calls,[['hi-IN',true]]);
    assert.equal(result,state);
    assert.doesNotMatch(modelMessage(result,'hi-IN'),/Android lists/);
  }
});

test('completed downloads recheck Android without requesting another transfer',async()=>{
  for(const evidence of ['installed','scheduled','unknown','error']){
    const calls=[];
    const result=await queryModel('en-US',true,async(tag,download)=>{
      calls.push([tag,download]);
      if(download)return 'downloaded';
      if(evidence==='error')throw Error('Unavailable');
      return evidence;
    });
    assert.deepEqual(calls,[['en-US',true],['en-US',false]]);
    assert.equal(result,['installed','scheduled'].includes(evidence)?evidence:'downloaded');
    assert.equal(modelMessage(result,'en-US').includes('Android lists'),evidence==='installed');
  }
});

test('checking model availability is read-only',async()=>{
  assert.equal(await queryModel('en-IN',false,async(tag,download)=>{
    assert.equal(tag,'en-IN');assert.equal(download,false);return 'available';
  }),'available');
});

test('voice availability keeps regional fallback separate and rejects missing proof',async()=>{
  for(const [value,state] of [['installed','installed'],['regional','regional'],['missing','missing'],
    ['busy','busy'],['available','unknown'],[undefined,'unknown'],[true,'unknown'],['error','unknown']]){
    const seen=[];
    const probe=voiceInventory(async tag=>{
      assert.equal(tag,'hi-IN');
      if(value==='error')throw Error();
      return value;
    },status=>seen.push(status));
    await probe.check('en-IN-x-hinglish');
    await probe.check('hi-IN');
    assert.deepEqual(seen,['unknown',state]);
  }
});

test('leaving speech settings retires the old voice check before checking the new locale',async()=>{
  const seen=[],pending=[];
  const probe=voiceInventory((tag,refresh)=>new Promise(resolve=>pending.push({tag,refresh,resolve})),state=>seen.push(state));
  const old=probe.check('en-IN');
  await probe.check('en-IN');
  probe.clear();
  const next=probe.check('hi-IN',true);
  assert.deepEqual(pending.map(p=>p.refresh),[false,true]);
  assert.deepEqual(pending.map(p=>p.tag),['en-IN','hi-IN']);
  pending[0].resolve('installed');
  await old;
  assert.deepEqual(seen,[]);
  pending[1].resolve('missing');
  await next;
  assert.deepEqual(seen,['missing']);
});
