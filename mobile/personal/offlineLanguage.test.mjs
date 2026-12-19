import assert from 'node:assert/strict';
import test from 'node:test';
import {matchesModel,modelMessage,queryModel} from './offlineLanguage.ts';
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
