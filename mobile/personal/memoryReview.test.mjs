import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as reviews from './memoryReview.ts';
import {currentMemory,prepareMemory,verifyMemory} from './memoryReview.ts';
const before={kind:'place',label:'home',value:'Example Lane',source:'Home is Example Lane',created:1,expires:0,id:21};
const change={kind:'place',label:'home',value:'Sample Road',source:'Home is Sample Road'};
test('location reviews bind the old and new value and require a read-back',()=>{
  const add=prepareMemory([],change,undefined,false,100);
  assert.equal(currentMemory([before],add,101),false);
  const replace=prepareMemory([before],change,undefined,false,100);
  assert.equal(replace.action,'replace');
  assert.ok(currentMemory([before],replace,101));
  assert.ok(!currentMemory([before],replace,300100));
  assert.ok(!currentMemory([{...before,created:2}],replace,102));
  assert.ok(!verifyMemory([before],replace,21));
  assert.ok(verifyMemory([{...before,...change}],replace,21));
  assert.ok(!verifyMemory([{...before,...change,id:11}],replace,11));
});
test('removing a memory requires the exact reviewed version to survive until the write',()=>{
  const remove=prepareMemory([before],before,21,true,100);
  assert.ok(currentMemory([before],remove,101));
  assert.ok(!currentMemory([{...before,value:'Different'}],remove,101));
  assert.ok(!currentMemory([],remove,101));
  assert.ok(!verifyMemory([before],remove,21));
  assert.ok(verifyMemory([],remove,21));
  assert.equal(prepareMemory([before],change,21,true),undefined);
});

test('serialized memory approvals recheck after waiting and withhold a failed read-back',async()=>{
  const code=ts.transpile(readFileSync(new URL('./factStore.ts',import.meta.url),'utf8'),
    {target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS});
  let record=null,writes=0,drop=false;
  const storage={getItemAsync:async()=>record,setItemAsync:async(_,next)=>{writes++;if(!drop)record=next;}};
  const api={};
  runInNewContext(code,{exports:api,require:id=>id==='./memoryReview'?reviews:storage});
  const add=prepareMemory([],change);
  const attempts=await Promise.allSettled([api.applyMemory(add,()=>true),api.applyMemory(add,()=>true)]);
  assert.deepEqual(attempts.map(a=>a.status),['fulfilled','rejected']);
  assert.equal(writes,1);
  const rows=await api.listFacts();
  const remove=prepareMemory(rows,rows[0],rows[0].id,true);
  await assert.rejects(api.applyMemory(remove,()=>false),/expired/);
  assert.equal(writes,1);
  drop=true;
  await assert.rejects(api.applyMemory(remove,()=>true),/unverified/);
  assert.equal((await api.listFacts()).length,1);
  assert.equal(writes,2);
});
