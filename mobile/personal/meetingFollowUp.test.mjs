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
  assert.equal(await api.answerMeetingFollowUp('meeting-42','location'),'It’s at Maple.');
  assert.deepEqual(ids,['meeting-42','meeting-42','meeting-42']);
});
