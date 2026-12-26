// Full JS coordinator and prose validator. The transport, consent and
// storage are isolated in memory. Nothing can initiate a network call.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as routes from '../intelligence/routes.ts';
import * as free from '../intelligence/freeOnline.ts';
import * as rules from '../semanticReply.ts';
import * as checks from '../meaningCheck.ts';
import * as conversation from '../conversationEvidence.ts';
import * as contract from '../conversationPlan.ts';
import * as meaning from '../understanding.ts';
import * as policy from '../adaptive.ts';
import * as qualification from '../qualification.ts';
import * as audio from '../audioEvidence.ts';

function compile(name){
  const source=readFileSync(new URL('../'+name+'.ts',import.meta.url),'utf8');
  return ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
}
const delivery=compile('intelligence/androidOnline'),review=compile('onDevice');
// Explicit simulated provider fields for transport cases only. Plain
// string replies stay unbound and must never bypass the real reviewer.
export function bound(focus,answer,subject,register='en',override={}){
  return {kind:'conversation',answer,binding:{focus,subject,property:'cause',resolved:'cause',asked:'cause',support:answer,
    about:subject,addressed:'cause',register,verdict:'complete',...override}};
}
export const session=(mode=free.automaticMode,storage=new Map(),listenerReviews=[])=>{
  storage.set('inference.mode',mode);
  storage.set(free.keySlot,['sk','or','x'.repeat(32)].join('-'));
  const activity={currentState:'active',addEventListener:()=>({remove(){}})};
  const listeners=new Set(),requests=[],cancelled=[],seen=[],status=[];
  let lastDialog,confirmed=false;
  const native={
    generationAvailable:async()=>true,generationEligibility:async()=>200,
    cancelGeneration:id=>cancelled.push(id),
    freeGeneration:async(id,key,body)=>{
      assert.equal(key,storage.get(free.keySlot));
      const payload=JSON.parse(body);
      requests.push(payload);
      return responder(id,payload);
    },
  };
  const ports={
    './reviewed':{listenerReviews},'./routes':routes,'./freeOnline':free,'./conversationEvidence':conversation,'./meaningCheck':checks,
    './audioEvidence':audio,'./qualification':qualification,'./semanticReply':rules,'./understanding':meaning,
    './adaptive':policy,'./conversationPlan':contract,
    'expo-secure-store':{getItemAsync:async k=>storage.get(k)??null,setItemAsync:async(k,v)=>storage.set(k,v)},
    'react-native':{AppState:activity,NativeModules:{ArmanOnDevice:native},
      Alert:{alert:(title,text,buttons)=>{lastDialog=text;buttons[Number(confirmed)].onPress();}},
      DeviceEventEmitter:{addListener:(name,cb)=>{
        assert.equal(name,'ArmanGenerationChunk');
        listeners.add(cb);
        return {remove:()=>listeners.delete(cb)};
      }}},
  };
  function module(code){
    const api={};
    runInNewContext(code,{exports:api,require:name=>ports[name]??{},clearTimeout,setTimeout,AbortController,performance,Date});
    return api;
  }
  ports['../onDevice']=module(review);
  const bridge=module(delivery);
  const ask=(text='Why does warm air rise?',language='en',signal=new AbortController().signal,previous)=>
    bridge.onlineConversation({text,language,signal,previous,privateContext:false,current:()=>true,
      progress:s=>status.push(s)}).then(v=>{if(v?.current())seen.push(v.answer);return v;});
  function write(id,data,index){for(const cb of listeners)cb({id,data,index});}
  function reply(id,answer,delivery='normal',model='synthetic/unit'){
    const content=JSON.stringify(typeof answer==='string'?{answer,kind:'conversation'}:answer);
    const frame=delta=>'data: '+JSON.stringify({model,id:'turn',...delta})+'\n\n';
    const data=frame({choices:[{index:0,delta:{content},finish_reason:'stop'}]})+
      frame({choices:[],usage:{cost:model===routes.gemma?undefined:0,prompt_tokens:65,completion_tokens:23}})+'data: [DONE]\n\n';
    write('stale-'+id,'unexpected');
    write(id,data.slice(0,50),0);
    const finish=()=>write(id,data.slice(50),delivery==='duplicate'?0:1);
    if(delivery==='delayed')setImmediate(finish);
    else finish();
    return {code:200,chunks:delivery==='mismatch'?1:2};
  }
  let responder=id=>reply(id,bound('warm air','Warm air expands and becomes less dense than cooler air.','warm air buoyancy'));
  return {ask,requests,native,seen,listeners,cancelled,bridge,reply,storage,status,dialog:()=>lastDialog,
    approve:()=>{confirmed=true;},respond:fn=>{responder=fn;}};
};
