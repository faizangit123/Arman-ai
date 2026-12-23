import test from 'node:test';
import assert from 'node:assert/strict';
import {newReadTask,executeReads,taskPending} from './readTask.ts';
import {spokenIntent} from './spokenIntent.ts';
import {spokenClause,voiceTurn} from './voiceTurns.ts';

test('restart retries failed reads and retains a completed result',async()=>{
  let stored,calls=[];
  const options={save:async task=>{stored=JSON.stringify(task);},cancelled:()=>false,progress(){},
    read:async tool=>{calls.push(tool);if(tool==='reminders')throw Error('permission needed');return 'saved';}};
  await executeReads(newReadTask(['clock','reminders']),options);
  const restored=JSON.parse(stored);
  assert.equal(restored.errors.reminders,'permission needed');
  assert.equal(taskPending(restored),true);
  await executeReads(restored,{...options,read:async tool=>{calls.push(tool);return 'two reminders';}});
  assert.deepEqual(calls,['clock','reminders','reminders']);
  assert.equal(taskPending(JSON.parse(stored)),false);
  assert.equal(restored.results.clock,'saved');
});
test('cancelling during a read discards its result and prevents subsequent reads',async()=>{
  let stopped=false,reads=0;
  const task=newReadTask(['notes','reminders']);
  await executeReads(task,{save:async()=>{},cancelled:()=>stopped,progress(){},
    read:async()=>{reads++;stopped=true;return 'do not retain';}});
  assert.deepEqual(task.results,{});assert.equal(task.cancelled,true);assert.equal(reads,1);
  assert.throws(()=>newReadTask(['send','clock']));
});
test('Hindi and Hinglish voice preserve names and wording through pauses, follow-ups and closing a session',()=>{
  assert.equal(spokenClause('','मेरी अगली').waiting,true);
  assert.equal(spokenIntent(spokenClause('मेरी अगली','मीटिंग की तैयारी करो').text),'Get me ready for my next meeting');
  assert.equal(spokenIntent('मीटिंग से एक घंटे पहले याद दिलाना'),'Remind me 1 hours before the meeting');
  assert.equal(spokenIntent('meeting kitne baje hai?'),'When is the meeting?');
  assert.equal(spokenIntent('Robin ko WhatsApp bhejo ki Lunch 2 बजे!'),'Send a WhatsApp to Robin saying Lunch 2 बजे!');
  assert.equal(voiceTurn('talk','सुनना बंद करो।').kind,'end');
});

test('resuming a briefing keeps its checked clock distinct from a live reading',async()=>{
  const {readLabel}=await import('./readTask.ts');
  const task=newReadTask(['clock','reminders']);
  task.results.clock='12:22:17';
  assert.match(readLabel(task,'clock'),/Earlier reading/);
  task.clockAt=Date.now()-120000;
  const saved=JSON.parse(JSON.stringify(task));
  assert.match(readLabel(saved,'clock'),/Local time · .*\d/);
  assert.equal(readLabel(saved,'reminders'),'Scheduled reminders');
});

test('blank live and restored results stay pending until a source returns evidence',async()=>{
  const {restoreReads}=await import('./readTask.ts');
  const task=newReadTask(['notes','reminders','clock']);
  const base={save:async()=>{},cancelled:()=>false,progress(){}};
  await executeReads(task,{...base,read:async step=>step==='notes'?'No saved notes.':' \n '});
  assert.equal(taskPending(task),true);
  assert.deepEqual(task.results,{notes:'No saved notes.'});
  assert.match(task.errors.reminders,/No result/);
  const old=JSON.parse(JSON.stringify(task));
  old.results.clock='  ';
  old.results.reminders=null;
  assert.equal(taskPending(old),true);
  const restored=restoreReads(old);
  const retried=[];
  await executeReads(restored,{...base,read:async step=>{
    retried.push(step);
    return step==='clock'?'09:15':'No reminders scheduled.';
  }});
  assert.deepEqual(retried.sort(),['clock','reminders']);
  assert.equal(taskPending(restored),false);
  assert.deepEqual(restored.errors,{});
  assert.equal(restored.results.notes,'No saved notes.');
});
