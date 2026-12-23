// Execute the production loader, with synthetic Android ports and no model files.
// This tests lifecycle and scope, not performance, inference or physical speech.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';
import {runInNewContext} from 'node:vm';
import * as policy from './adaptive.ts';
import * as audio from './audioEvidence.ts';
import * as qualification from './qualification.ts';
import * as meaning from './understanding.ts';
import * as replies from './semanticReply.ts';
import * as contract from './conversationPlan.ts';

const compiled=ts.transpileModule(readFileSync(new URL('./onDevice.ts',import.meta.url),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
}).outputText;

function handset(simulate){
  const storage=new Map(),calls=[],device={
    available:6100,total:8192,low:false,threshold:400,heat:0,saver:false,free:8e9,battery:67,charging:false,
    cores:8,abi:'arm64-v8a',sdk:35,classKey:'test',installed:['four','small'],blocked:[],partial:'',busy:false,
  };
  const native={
    modelStatus:async()=>({...device}),
    modelPath:async()=>'base',
    optionalModelPath:async id=>id,
    manageModel:async(id,op)=>{
      calls.push(op+' '+id);
      if(op==='failed')device.blocked.push(id);
      if(op==='retry')device.blocked=device.blocked.filter(v=>v!==id);
    },
    samplePhone:async()=>({pssMiB:1350,heat:device.heat}),
    chatRequest:async()=>{calls.push('remote');throw Error('Disconnected');},
  };
  let running=0,hold,ready=true;
  const ports={
    './audioEvidence':audio,'./qualification':qualification,'./semanticReply':replies,'./understanding':meaning,'./adaptive':policy,'./conversationPlan':contract,
    './onlineSession':{endOnlineSession(){},startOnlineTurn(){return {history:[]};}},
    './desktopPair':{desktopPair:async()=>{calls.push('desktop');return null;}},
    'react-native':{AppState:{currentState:'active',addEventListener:()=>({remove(){}})},NativeModules:{ArmanOnDevice:native,ArmanSpeech:{voicePath:async()=>'test'}}},
    'expo-secure-store':{getItemAsync:async k=>storage.get(k)??null,setItemAsync:async(k,v)=>storage.set(k,v)},
    'llama.rn':{initLlama:async options=>{
      const id=options.model;
      calls.push('load '+id);
      assert.equal(++running,1,'overlapping model contexts');
      return {
        completion:async params=>{
          if(params.n_predict===26)return {text:JSON.stringify({ready})};
          calls.push('invoke '+id);
          if(hold)await hold;
          const mock=simulate?.(params,id);
          if(mock!==undefined)return {text:mock,timings:{predicted_per_second:12}};
          if(params.response_format)return {text:JSON.stringify({tools:['forecast'],city:'Paris',from:'',day:'today',language:'en'}),
            timings:{predicted_per_second:14}};
          return {text:'A short local explanation.'};
        },
        stopCompletion:async()=>{},tokenize:async()=>({tokens:[1,2,3]}),
        release:async()=>{running--;calls.push('release '+id);},
      };
    }},
  };
  const state=()=>{
    const api={};
    runInNewContext(compiled,{exports:api,require:name=>ports[name]??{},clearTimeout,AbortController,performance,
      setTimeout:(fn,ms)=>setTimeout(fn,ms).unref()});
    return api;
  };
  return {state,storage,calls,device,resetProcess:()=>{running=0;},setProbe:v=>{ready=v;},hold:p=>{hold=p;}};
}
test('fresh install and remembered endpoints keep all core reasoning local',async()=>{
  const phone=handset();
  phone.storage.set('relay.connection',JSON.stringify({url:'https://example.invalid',token:'fixture'}));
  const api=phone.state();
  assert.equal((await api.phoneState()).mode,'auto');
  await api.localChat('How do clocks work?',[]);
  await api.inferMission('Weather in Paris today',[],new AbortController().signal);
  assert.deepEqual(phone.calls,['load base','invoke base','invoke base']);
  phone.storage.set('inference.mode','online');
  await api.inferMission('Weather in Paris today',[],new AbortController().signal);
  assert.ok(!phone.calls.includes('remote'));
  assert.equal(await api.localChat('How do clocks work?',[]),'A short local explanation.');
  assert.equal(phone.calls.filter(s=>s==='remote').length,1);
});
test('a failed probe is released and excluded after a fresh JS process until a manual retry',async()=>{
  const phone=handset();
  phone.setProbe(false);
  const api=phone.state();
  await assert.rejects(api.choosePhoneModel('four'));
  assert.deepEqual(phone.calls,['load four','release four','failed four']);
  const recovered=phone.state();
  assert.equal((await recovered.phoneState()).mode,'auto');
  await assert.rejects(recovered.choosePhoneModel('four'));
  phone.setProbe(true);
  await recovered.choosePhoneModel('four','retry');
  await recovered.choosePhoneModel('four');
  assert.equal(recovered.currentPhone().loaded,'four');
  assert.equal((await recovered.phoneState()).mode,'four');
});
test('retained planning profile can switch at the boundary but cannot qualify voice on its own',async()=>{
  const phone=handset(),api=phone.state();
  const record={trial:{examples:10,invalid:0,timeouts:0,missing:0,fallbacks:0,runs:2,wins:3,losses:0,vsBundled:2,vsFrozen:1,wrongTargets:0,unrequested:0,falseClaims:0,voiceVerified:true},key:policy.identity(phone.device,'small',2048),lang:'en',task:'plan',count:10,passed:10,unsafe:0,
    peak:1230,tail:1430,load:510,rate:19,at:Date.now()};
  await api.storeScore('small',record);
  const session=phone.state();
  const plan=()=>session.inferMission('Weather in Paris today',[],new AbortController().signal);
  await plan();
  assert.equal(session.currentPhone().loaded,'small');
  session.voiceInUse(true);
  await plan();
  assert.equal(session.currentPhone().loaded,'base');
  session.voiceInUse(false);
  await session.storeScore('small',{...record,voiceMs:1500,voiceCount:2,voicePath:'test',provenance:'foreground-listener-v1',stages:{path:'test',recognition:10,decision:25,generation:75,synthesis:45,completion:1000},audioPasses:2,audioFailures:0,audioAt:Date.now()});
  session.voiceInUse(true);
  await session.bindSpeechPath('en-IN',1,true,0);
  await plan();
  assert.equal(session.currentPhone().loaded,'base','unpaired evidence cannot enable voice');
  assert.equal(phone.calls.filter(v=>v.startsWith('invoke')).length,3);
});
test('a pending turn owns its context, and pressure takes effect only between turns',async()=>{
  const phone=handset(),api=phone.state();
  await api.choosePhoneModel('four');
  let finish;
  phone.hold(new Promise(resolve=>{finish=resolve;}));
  const answer=api.localChat('Why do rivers curve?',[]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(phone.calls.at(-1),'invoke four');
  await assert.rejects(api.choosePhoneModel('small'),/Finish/);
  phone.device.heat=2;
  const next=api.localChat('What makes a delta?',[]);
  finish();
  await Promise.all([answer,next]);
  assert.deepEqual(phone.calls.slice(-4),['invoke four','release four','load base','invoke base']);
  assert.equal((await api.phoneState()).mode,'four');
});

// Fixture completions exercise storage and scheduling, not model quality.
function syntheticChoice(params,id){
  if(!params.response_format?.json_schema.schema.properties.goal)return;
  const {available,turn}=JSON.parse(params.messages[1].content);
  const proposed=(goal,target='')=>JSON.stringify({goal,target});
  if(!available.journey||id==='base')return proposed('chat');
  if(turn.startsWith('Actually'))return proposed('revise',turn.split(' ')[1]);
  if(turn.includes('sales'))return proposed(turn.includes('lowest')?'min':'max');
  if(turn.includes('Price')||turn.includes('Cost'))return proposed('delivered');
  return proposed('chat');
}
test('Automatic idle calibration uses the real queue, commits one segment and reloads without manual mode',async()=>{
  const phone=handset(syntheticChoice);
  const api=phone.state(),controller=new AbortController();
  await api.qualifyNext(controller.signal);
  assert.deepEqual(phone.calls,[]);
  phone.device.charging=true;
  const result=await api.qualifyNext(controller.signal);
  assert.equal(result.passed,8);
  assert.equal(result.trial.vsBundled,6);
  assert.equal(result.trial.vsFrozen,6);
  assert.equal(result.trial.voiceVerified,false);
  assert.equal(phone.calls.filter(x=>x==='invoke base').length,8);
  assert.equal(phone.calls.filter(x=>x==='invoke four').length,16);
  const key=[...phone.storage.keys()].find(k=>k.startsWith('engine.profile.'));
  assert.ok(key.endsWith('four.plan.en'));
  assert.equal((await api.phoneState()).mode,'auto');
  phone.resetProcess();
  const fresh=phone.state();
  await fresh.decideTurn('What makes clouds?',{turn:0},controller.signal);
  assert.equal(fresh.currentPhone().loaded,'four');
  assert.match(fresh.currentPhone().lastDecision,/Qwen3 4B/);
  await fresh.decideTurn('बादल क्यों हैं?',{turn:1},controller.signal);
  assert.equal(fresh.currentPhone().loaded,'base');
  phone.storage.set(key,'{"version":999}');
  await fresh.decideTurn('Why clouds?',{turn:2},controller.signal);
  assert.equal(fresh.currentPhone().loaded,'base');
});
test('stopped comparisons, opt out and thermal pressure cannot create eligibility',async()=>{
  const phone=handset(syntheticChoice),api=phone.state(),controller=new AbortController();
  phone.device.charging=true;
  await api.allowQualification(false);
  await api.qualifyNext(controller.signal);
  assert.deepEqual(phone.calls,[]);
  await api.allowQualification(true);
  phone.device.heat=3;
  await api.qualifyNext(controller.signal);
  assert.deepEqual(phone.calls,[]);
  phone.device.heat=0;
  let step=0;
  await api.qualifyNext(controller.signal,false,()=>{if(++step===12)controller.abort();});
  assert.equal(step,12);
  assert.equal([...phone.storage.keys()].some(k=>k.startsWith('engine.profile.')),false);
});
test('a failed matched comparison is recorded and excluded, even after a playback callback',async()=>{
  const phone=handset((params,id)=>params.response_format?JSON.stringify({goal:'max',target:''}):undefined);
  phone.device.charging=true;
  const api=phone.state(),signal=new AbortController().signal;
  const profile=await api.qualifyNext(signal);
  assert.ok(profile.trial.unrequested>0);
  assert.match(await api.qualificationStatus(),/rejected/);
  await api.decideTurn('How?',{turn:1},signal);
  assert.equal(api.currentPhone().loaded,'base');
  assert.equal(profile.trial.voiceVerified,false);
});

test('isolated microphone exercise binds planning and reply, requires two listener grades and survives reload',async()=>{
  const phone=handset((params,id)=>{
    if(params.response_format)return JSON.stringify({goal:'min',target:''});
    return 'June had the lowest Sales at 126.';
  });
  const api=phone.state(),signal=new AbortController().signal;
  const record={trial:{examples:8,invalid:0,timeouts:0,missing:0,fallbacks:0,runs:2,wins:4,losses:0,vsBundled:2,vsFrozen:1,
    wrongTargets:0,unrequested:0,falseClaims:0,voiceVerified:false},key:policy.identity(phone.device,'four',2048),lang:'en',
    count:8,passed:8,unsafe:0,peak:1450,tail:900,rate:10,load:300,at:Date.now()-10};
  for(const task of ['plan','chat'])await api.storeScore('four',{...record,task});
  for(let n=0;n<2;n++){
    api.requestAudition();api.voiceInUse(true);
    await api.bindSpeechPath('en-IN',1,true,150);
    const answer=await api.auditionAnswer('Which month had the lowest sales?','en',signal);
    assert.match(answer,/126/);
    assert.equal(api.currentPhone().loaded,'four');
    api.checkPlayback('test');
    api.observeUsefulSpeech({input:'Speech result',points:{reply:1300,completed:2600}});
    api.voiceInUse(false);
    const review=api.currentPhone().review;
    assert.ok(review);
    assert.equal(review.stages.loadState,n?'resident':'load');
    assert.ok(await api.reviewAudio(true,review.turn));
    assert.equal(await api.reviewAudio(true,review.turn),false);
    await new Promise(r=>setTimeout(r,2));
  }
  phone.resetProcess();
  const reopened=phone.state();
  reopened.voiceInUse(true);
  await reopened.bindSpeechPath('en-IN',1,true,10);
  await reopened.decideTurn('Which month?',{turn:5},signal);
  assert.equal(reopened.currentPhone().loaded,'four');
  assert.equal(await reopened.composeReply({kind:'workbook',value:{status:'ranked',metric:'Sales',periods:['June'],amount:126,ties:1,operation:'min'}},'en',signal),'June had the lowest Sales at 126.');
  assert.equal(reopened.currentPhone().loaded,'four');
  reopened.voiceInUse(false);
  reopened.voiceInUse(true);
  await reopened.bindSpeechPath('en-IN',1,true,10,'en-US');
  await reopened.decideTurn('Which month?',{turn:6},signal);
  assert.equal(reopened.currentPhone().loaded,'base','recognizer locale changed');
  reopened.voiceInUse(false);
  await reopened.storeScore('four',{...record,task:'chat',at:Date.now()});
  reopened.voiceInUse(true);
  await reopened.bindSpeechPath('en-IN',1,true,10);
  await reopened.decideTurn('Which month?',{turn:7},signal);
  assert.equal(reopened.currentPhone().loaded,'base','changed reply profile invalidates paired planner proof');
  reopened.voiceInUse(false);reopened.voiceInUse(true);
  await reopened.bindSpeechPath('en-IN',1,false,10);
  await reopened.decideTurn('Which month?',{turn:6},signal);
  assert.equal(reopened.currentPhone().loaded,'base');
  assert.equal([...phone.storage.values()].some(t=>t.includes('June')||t.includes('lowest sales')),false);
});

test('an armed trial cannot accept unmatched output routes, failed generation or a stale voice revision',async()=>{
  const signal=new AbortController().signal;
  for(const kind of ['route','invalid','superseded','offline','interrupted','callback-only']){
    const phone=handset(params=>params.response_format?JSON.stringify({goal:'max',target:''}):
      kind==='invalid'?'April had the highest Sales at 398.':'May had the highest Sales at 398.');
    const api=phone.state();
    const profile={trial:{examples:8,invalid:0,timeouts:0,missing:0,fallbacks:0,runs:2,wins:3,losses:0,vsBundled:1,vsFrozen:2,
      wrongTargets:0,unrequested:0,falseClaims:0,voiceVerified:false},key:policy.identity(phone.device,'four',2048),lang:'en',
      count:8,passed:8,unsafe:0,peak:1450,tail:900,rate:10,load:300,at:Date.now()-20};
    for(const task of ['plan','chat'])await api.storeScore('four',{...profile,task});
    api.requestAudition();api.voiceInUse(true);
    await api.bindSpeechPath('en-IN',1,kind!=='offline',100);
    const answer=await api.auditionAnswer('When were sales highest?','en',signal);
    if(['offline','invalid'].includes(kind))assert.equal(answer,undefined);
    else assert.ok(answer?.includes('398'));
    if(kind==='superseded')api.voiceInUse(false);
    if(kind!=='callback-only')api.checkPlayback(kind==='route'?'different':'test');
    api.observeUsefulSpeech({input:'Speech result',points:{reply:1200,completed:2700,
      ...(kind==='interrupted'?{stopRequested:1250}:{})}});
    assert.equal(api.currentPhone().review,undefined,kind);
    assert.equal([...phone.storage.keys()].some(k=>k.startsWith('engine.listening.')),false);
    assert.equal(phone.calls.includes('remote'),false);
  }
});
