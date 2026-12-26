import test from 'node:test';
import assert from 'node:assert/strict';
import {correctedClock,reminderTurn} from './reminderDialogue.ts';
import {presentedAlarms,scheduledCorrection} from './reminderEdit.ts';
import {reconcileSchedule} from './scheduleRecovery.ts';
const now=+new Date(2030,2,8,12), at=+new Date(2030,2,9,8);
const draft={key:'dialogue-812',body:'wash the nets',at};
const record=spec=>({identifier:spec.key,content:{body:spec.body,data:{at:spec.at,repeatKey:spec.key}},
  trigger:{type:'date',value:spec.at}});
test('a spoken clock edit keeps the reviewed day and title and still needs approval',()=>{
  for(const [phrase,hour] of [['Nahi, shaam saat baje kar do',19],['सुबह आठ बजे नहीं',undefined],
    ['रात ९ बजे कर दो',21],['Actually, 6 pm instead',18],['at 7',undefined],['5 pm and send a text',undefined]]){
    const time=correctedClock(phrase,at,now);
    if(!hour){assert.equal(time,undefined,phrase);continue;}
    assert.equal(time,+new Date(2030,2,9,hour),phrase);
    const pending=reminderTurn(phrase,draft,now);
    assert.equal(pending.kind,'collect');
    assert.deepEqual(pending.draft,{...draft,at:time});
    const edit=scheduledCorrection([record(draft)],draft,time,now);
    assert.deepEqual(edit.replaces,draft);
    assert.equal(scheduledCorrection([record({...draft,body:'other'})],draft,time,now),undefined);
    assert.equal(scheduledCorrection([record(draft),record(draft)],draft,time,now),undefined);
    assert.equal(reconcileSchedule(edit,[record(edit)],now).state,'confirmed');
  }
});

test('only an Android post is display evidence and an earlier time never attests a corrected alarm',()=>{
  const notice={request:record(draft),date:at+4500};
  const rows=[record({...draft,at:at+90000})];
  assert.deepEqual(presentedAlarms([],rows,at+5000),[]);
  assert.deepEqual(presentedAlarms([{...notice,date:at-120000}],rows,at+5000),[]);
  const shown=presentedAlarms([notice,notice],rows,at+5000);
  assert.deepEqual(shown,[{key:draft.key,due:at,posted:notice.date,replaced:true}]);
  assert.equal(JSON.stringify(shown).includes(draft.body),false);
});
