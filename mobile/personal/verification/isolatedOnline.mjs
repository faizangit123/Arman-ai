// Full JS coordinator and prose validator. The transport, consent and
// storage are isolated in memory. Nothing can initiate a network call.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as routes from '../intelligence/routes.ts';
import * as free from '../intelligence/freeOnline.ts';
import * as rules from '../semanticReply.ts';
import * as publicEvidence from '../intelligence/publicEvidence.ts';
import * as checks from '../meaningCheck.ts';
import * as conversation from '../conversationEvidence.ts';
import * as contract from '../conversationPlan.ts';
import * as meaning from '../understanding.ts';
import * as policy from '../adaptive.ts';
import * as qualification from '../qualification.ts';
import * as audio from '../audioEvidence.ts';

const frozen=process.env.ARMAN_FROZEN_190==='1';
const directory=process.env.ARMAN_AUDIT_DIR;
if(frozen&&(!/^D:[\\/]AV7-build[\\/]tmp[\\/]route150-[\w-]+[\\/]revision190[\\/](four|2507)$/i.test(directory)||
    process.env.OLLAMA_NO_CLOUD!=='1'))throw Error('Isolated D-drive snapshot required');
const frozenSource=name=>readFileSync(directory+'/../'+name+'.ts','utf8');
function compile(name){
  const source=frozen?frozenSource(name):readFileSync(new URL('../'+name+'.ts',import.meta.url),'utf8');
  return ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
}
const delivery=compile('intelligence/androidOnline'),review=compile('onDevice');
// Legacy metadata deliberately retained to test that it is ignored.
export function bound(focus,answer,subject,register='en',override={}){
  return {kind:'conversation',answer,binding:{focus,subject,property:'cause',resolved:'cause',asked:'cause',support:answer,
    about:subject,addressed:'cause',register,verdict:'complete',...override}};
}
export const session=(mode=free.automaticMode,storage=new Map(),listenerReviews=[],simulate,control)=>{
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
    './reviewed':{listenerReviews},'./routes':routes,'./freeOnline':free,'./intelligence/publicEvidence':publicEvidence,'./conversationEvidence':conversation,'./meaningCheck':checks,
    './audioEvidence':audio,'./qualification':qualification,'./semanticReply':rules,'./understanding':meaning,
    './adaptive':policy,'./conversationPlan':contract,
    'expo-secure-store':{deleteItemAsync:async k=>storage.delete(k),getItemAsync:async k=>storage.get(k)??null,setItemAsync:async(k,v)=>storage.set(k,v)},
    'react-native':{AppState:activity,NativeModules:{ArmanOnDevice:native},
      Alert:{alert:(title,text,buttons)=>{lastDialog=text;buttons[Number(confirmed)].onPress();}},
      DeviceEventEmitter:{addListener:(name,cb)=>{
        assert.equal(name,'ArmanGenerationChunk');
        listeners.add(cb);
        return {remove:()=>listeners.delete(cb)};
      }}},
  };
  if(simulate){
    // A reviewer is available ONLY in explicit synthetic transport tests.
    Object.assign(native,{modelPath:async()=>'base',modelStatus:async()=>({
      available:5000,total:8192,low:false,threshold:400,heat:0,saver:false,free:8e9,battery:67,charging:false,
      cores:8,abi:'arm64-v8a',sdk:35,classKey:'fixture',installed:[],blocked:[],partial:'',busy:false,
    })});
    ports['llama.rn']={initLlama:async()=>({
      completion:async p=>{
        if(p.n_predict===26)return {text:JSON.stringify({ready:true})};
        const input=JSON.parse(p.messages[1].content);
        assert.ok(!('binding' in input));
        const decision=simulate(input);
        return {text:JSON.stringify({fact:'isolated control',expected:0,stated:0,
          relation:decision==='accepted'?'equivalent':decision})};
      },
      stopCompletion:async()=>{},release:async()=>{},tokenize:async()=>({tokens:[1]}),
    })};
  }
  function module(code){
    const api={};
    runInNewContext(code,{exports:api,require:name=>ports[name]??{},clearTimeout,setTimeout:(fn,ms)=>setTimeout(fn,ms).unref(),AbortController,performance,Date});
    return api;
  }
  if(frozen)ports['./freeOnline']=module(compile('intelligence/freeOnline'));
  if(control)ports['./freeOnline']=module(control.free);
  if(control?.evidence)ports['./intelligence/publicEvidence']=module(control.evidence);
  ports['../onDevice']=module(control?.review??review);
  const bridge=module(control?.bridge??delivery);
  const ask=(text='Why does warm air rise?',language='en',signal=new AbortController().signal,previous)=>
    bridge.onlineConversation({text,language,signal,previous,privateContext:false,current:()=>true,
      progress:s=>status.push(s)}).then(v=>{if(v?.current())seen.push(v.answer);return v;});
  function write(id,data,index){for(const cb of listeners)cb({id,data,index});}
  function reply(id,answer,delivery='normal',model='synthetic/unit'){
    const content=JSON.stringify(typeof answer==='string'?{answer,kind:'conversation'}:answer);
    const frame=delta=>'data: '+JSON.stringify({model,id:'turn',...delta})+'\n\n';
    const data=frame({choices:[{index:0,delta:delivery==='empty'?{}:{content},finish_reason:delivery==='truncated'?'length':'stop'}]})+
      frame({choices:[],usage:{cost:delivery==='cost'?1:routes.workerModels.includes(model)?undefined:0,prompt_tokens:65,completion_tokens:23}})+'data: [DONE]\n\n';
    write('stale-'+id,'unexpected');
    write(id,data.slice(0,50),0);
    const finish=()=>write(id,data.slice(50),delivery==='duplicate'?0:1);
    if(delivery==='delayed')setImmediate(finish);
    else finish();
    return {code:200,chunks:delivery==='mismatch'?1:2};
  }
  let responder=id=>reply(id,bound('warm air','Warm air expands and becomes less dense than cooler air.','warm air buoyancy'));
  return {ask,requests,native,seen,listeners,cancelled,bridge,reply,storage,status,dialog:()=>lastDialog,
    approve:(check=false)=>{confirmed=check?2:1;},respond:fn=>{responder=fn;}};
};

export function transportSession(mode,storage,reviews){
  let verdict=()=> 'accepted';
  const isolated=session(mode,storage,reviews,input=>verdict(input));
  return {...isolated,assess:fn=>{verdict=fn;}};
}
