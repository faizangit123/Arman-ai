import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {checkedReply,replyPrompt} from './semanticReply.ts';

const code=ts.transpile(readFileSync(new URL('./companionTurn.ts',import.meta.url),'utf8'),{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
});
function fixture(receipt,active=()=>true){
  const calls=[];
  const ports={
    'react-native':{NativeModules:{ArmanApps:{voiceFile:async(...args)=>{calls.push(args);return receipt;}}}},
    'expo-secure-store':{getItemAsync:async()=> 'content://fixture'},
    './travelBudget':{saveInNewFolder:()=>undefined,travelBudget:()=>undefined,travelBudgetEmpty:()=>false},
    './companionLogic':{revision:()=>undefined,newFile:()=>undefined,editDraft:()=>undefined,webTarget:()=>undefined},
  };
  const api={};
  runInNewContext(code,{exports:api,require:id=>ports[id]??{}});
  const state={pending:{name:'Costs',type:'xlsx',body:'private rows'},until:Date.now()+60000};
  return {calls,state,run:(input='save here')=>api.companionTurn(state,input,false,active)};
}
test('a copy must have a complete native receipt, hidden from local wording',async()=>{
  const proof={name:'Costs.xlsx',folder:'Cabinet',id:'document-4',checksum:'Q'.repeat(43)+'='};
  const {run,calls,state}=fixture(proof);
  const {fact}=await run();
  assert.equal(fact.kind,'fileCopy');
  assert.equal(state.pending,undefined);
  assert.equal(state.saved.id,proof.id);
  assert.doesNotMatch(JSON.stringify(replyPrompt(fact,'en')),/private|QQQQQ|document-4|content:\/\//);
  assert.ok(checkedReply(fact,'A copy of Costs.xlsx is in Cabinet.'));
  assert.ok(!checkedReply(fact,'A copy of Costs.xlsx is in Archive.'));
  assert.ok(!checkedReply({...fact,receipt:''},'A copy of Costs.xlsx is in Cabinet.'));
  assert.equal(await run(),undefined);
  assert.equal(calls.length,1);
  const lost=fixture({...proof,checksum:''});
  assert.equal((await lost.run()).fact.kind,'failure');
  assert.equal((await lost.run()).fact.kind,'failure');
  assert.equal(lost.calls.length,1);
  const swapped=fixture({...proof,name:'Another.xlsx'});
  assert.equal((await swapped.run()).fact.kind,'failure');
  assert.equal((await swapped.run()).fact.kind,'failure');
  assert.equal(swapped.calls.length,1);
  assert.equal(swapped.state.saved,undefined);
  const mismatch=fixture({...proof,name:'Costs.txt'});
  assert.equal((await mismatch.run()).fact.kind,'failure');
});
test('leaving while Android looks up the workspace stops the pending file action',async()=>{
  let count=0;
  const {run,calls}=fixture(null,()=>++count===1);
  assert.equal((await run()).fact.state,'interrupted');
  assert.equal(calls.length,0);
});

test('workspace launch requires acceptance for the same file and viewer operation',async()=>{
  for(const receipt of [undefined,'Opened Plans.xlsx.',{kind:'folder',name:'Plans.xlsx',accepted:true},
    {kind:'file',name:'Other.xlsx',accepted:true},{kind:'file',name:'Plans.xlsx',accepted:false}]){
    const {run}=fixture(receipt);
    assert.equal((await run('open workbook Plans')).fact.kind,'failure');
  }
  const {run}=fixture({kind:'file',name:'Plans.xlsx',accepted:true});
  const result=await run('open workbook Plans');
  assert.equal(result.fact.kind,'handoff');
  assert.equal(result.fact.destination,'Plans.xlsx');
});
test('folder acknowledgement needs an independent provider id and a lost result blocks another write',async()=>{
  const pending=fixture({kind:'mkdir',name:'June',id:''});
  for(let i=0;i<2;i++)assert.equal((await pending.run('make folder June')).fact.kind,'failure');
  assert.equal(pending.calls.length,1);
  const created=fixture({kind:'mkdir',name:'June',id:'private-provider-handle'});
  const receipt=await created.run('make folder June');
  assert.equal(receipt.fact.state,'folder created');
  assert.equal(created.state.folder,'June');
  assert.doesNotMatch(JSON.stringify(receipt),/private-provider-handle/);
});
