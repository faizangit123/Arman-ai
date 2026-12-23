import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

test('a follow-up spoken before calendar preparation finishes reads the same meeting',async()=>{
  const source=readFileSync(new URL('./meetingPrep.ts',import.meta.url),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  let available=false;
  const ids=[];
  const bridge={
    readMeetingFacts:async id=>{
      ids.push(id);
      return JSON.stringify(available?{location:'Maple',start:'10:00'}:{pending:true,message:'Preparing'});
    },
    readBrief:async id=>{ids.push(id);available=true;return 'Ready';},
  };
  const api={};
  runInNewContext(code,{exports:api,require:id=>id==='react-native'?{NativeModules:{MeetingPrep:bridge}}:{},setTimeout});
  const result=await api.answerMeetingFollowUp('meeting-42','location');
  assert.equal(result.state,'available');
  assert.equal(result.value,'Maple');
  assert.deepEqual(ids,['meeting-42','meeting-42','meeting-42']);
});
import {agendaChoice} from './agendaChoice.ts';
test('calendar selection distinguishes event numbers from other numbered results',()=>{
  assert.equal(agendaChoice('Prepare the second meeting.'),1);
  assert.equal(agendaChoice('Brief me on calendar event number three'),2);
  assert.equal(agendaChoice('Meri doosri meeting ki taiyari karo'),1);
  for(const phrase of ['Read the second one','Reply to number two','Prepare my next meeting','Do not prepare the first event'])assert.equal(agendaChoice(phrase),undefined);
});
