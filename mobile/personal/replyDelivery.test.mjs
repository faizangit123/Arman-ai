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
