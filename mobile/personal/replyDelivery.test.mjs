import {test} from 'node:test';
import assert from 'node:assert/strict';
import {remainingReply,mayReadStatus} from './replyDelivery.ts';
test('progress cannot consume the first answer and stopped playback never silently resumes',()=>{
  const lead={text:'Report.',played:true};
  assert.equal(remainingReply('Report. Next.',lead).rest,'Report. Next.');
  const spoken={...lead,answer:true};
  assert.deepEqual(remainingReply('Report. Next.',spoken),{prefix:'Report. ',rest:'Next.'});
  assert.equal(remainingReply('Report.',spoken).rest,'');
  assert.equal(remainingReply('Report. Next.',{...spoken,played:false}),undefined);
  assert.equal(remainingReply('Report.changed',spoken),undefined);
  assert.equal(remainingReply('Replacement.',spoken),undefined);
});
test('a read button must bind to the approved wording and respect mute',()=>{
  assert.equal(mayReadStatus('Details','Other',false,false),false);
  assert.equal(mayReadStatus('Details','Details',true,false),false);
  assert.equal(mayReadStatus('Details','Details',false,true),false);
  assert.ok(mayReadStatus('Ready','Ready',false,false));
});

import {speechExpiry} from './replyDelivery.ts';
test('manual replay and long comparisons share the oldest verified expiry',()=>{
  const time=7000000,first={kind:'source',checked:time-4000},second={kind:'comparison',checked:time-6000};
  assert.equal(speechExpiry([first,second],time),time+894000);
  assert.equal(speechExpiry([{kind:'plan',rain:{checked:time+1}}],time),0);
  assert.equal(speechExpiry([{kind:'offers',state:'refreshed',offers:[{subtotalINR:47,checked:time-900000}]}],time),time);
  assert.equal(speechExpiry([{kind:'offers',state:'refreshed',offers:[]}],time),0);
  assert.equal(speechExpiry([{kind:'reminder'}],time),Infinity);
});

import {replyLocale} from './replyDelivery.ts';
test('replay preserves the detected output language independently of recognition',()=>{
  assert.equal(replyLocale('en-IN','hi','कौन सा स्टेशन?'),'hi-IN');
  assert.equal(replyLocale('hi-IN','mixed','Kis station se?'),'en-IN');
  assert.equal(replyLocale('en-US','en','Which station?'),'en-US');
  assert.equal(replyLocale('en-IN-x-hinglish','mixed','किस स्टेशन से?'),'hi-IN');
  assert.equal(replyLocale('hi-IN','en','Which station?'),'en-IN');
});
