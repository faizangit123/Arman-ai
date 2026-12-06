import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

const source=ts.transpileModule(readFileSync(new URL('./desktopPair.ts',import.meta.url),'utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
test('legacy desktop pairs upgrade atomically; interrupted cleanup cannot resurrect a forgotten credential',async()=>{
  const data=new Map([['desktop.token','old'],['desktop.certificate','cert1']]);
  let interrupt=false;
  const storage={getItemAsync:async key=>data.get(key)??null,setItemAsync:async(key,v)=>data.set(key,v),
    deleteItemAsync:async key=>{if(interrupt)throw Error('interrupted');data.delete(key);}};
  function cold(){const out={};runInNewContext(source,{exports:out,require:()=>storage});return out;}
  assert.equal((await cold().desktopPair()).certificate,'cert1');
  await cold().storeDesktopPair({token:'new',certificate:null});
  assert.equal((await cold().desktopPair()).certificate,null);
  data.set('desktop.token','stale');interrupt=true;
  await assert.rejects(cold().storeDesktopPair(null));
  assert.equal(await cold().desktopPair(),null);
});
