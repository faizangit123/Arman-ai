import test from 'node:test';
import assert from 'node:assert/strict';
import {maySubmit,replyAction,isThreadReply} from './replyReview.ts';
import {stageSize} from './ivoryLogic.ts';
const r={request:{kind:'email',body:'Will do.'},destination:{address:'maya@example.com'},subject:'Re: Review',mailAccount:'demo',replyToMessage:{id:'sample'}};
test('Only threaded email replies get the card',()=>{
 assert.ok(isThreadReply(r));
 for(const alt of [{forward:true},{notificationKey:'n'},{replyToMessage:null},{request:{kind:'sms'}}])assert.ok(!isThreadReply({...r,...alt}));
});
test('Review applies only to the exact active draft',()=>{
 assert.ok(maySubmit(r,r,false));
 for(const change of [{cc:['other@example.com']},{subject:'changed'},{mailAccount:'other'},{attachment:{name:'file'}},{}])assert.ok(!maySubmit(r,{...r,...change},false));
 assert.ok(!maySubmit(r,null,false));assert.ok(!maySubmit(r,r,true));
});
test('Reject empty replies, malformed subject and stale scheduled time',()=>{
 for(const part of [{subject:'hi\nbcc'},{sendAt:3},{sendAt:NaN},{destination:{address:' '}},{request:{kind:'email',body:' '}},{request:{kind:'email',body:'a'.repeat(4001)}}]){
  const bad={...r,...part};assert.ok(!maySubmit(bad,bad,false,4));
 }
});
test('Composer and direct delivery use different labels',()=>{
 assert.equal(replyAction(r),'Send email');
 assert.equal(replyAction({...r,mailAccount:null}),'Open draft');
 assert.equal(replyAction({...r,sendAt:100}),'Schedule email');
});
test('Home and plain listening share the same stage',()=>{
 for(const [w,h] of [[320,568],[360,640],[412,892],[432,960],[600,960],[844,390]])for(const scale of [1,1.35,2]){
  assert.deepEqual(stageSize(w,h,scale,false,false),stageSize(w,h,scale,true,false));
 }
});
