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
import * as assessment from './meaningCheck.ts';
import * as meaning from './understanding.ts';
import * as evidence from './conversationEvidence.ts';
import * as replies from './semanticReply.ts';
import * as contract from './conversationPlan.ts';

const compiled=ts.transpileModule(readFileSync(new URL('./onDevice.ts',import.meta.url),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
}).outputText;

function handset(simulate,clock=performance,schedule=(fn,ms)=>setTimeout(fn,ms).unref()){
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
  let running=0,hold,ready=true,creating;
  const accesses=[];
  const ports={
    './conversationEvidence':evidence,'./meaningCheck':assessment,'./audioEvidence':audio,'./qualification':qualification,'./semanticReply':replies,'./understanding':meaning,'./adaptive':policy,'./conversationPlan':contract,
    './onlineSession':{endOnlineSession(){},startOnlineTurn(){return {history:[]};}},
    './desktopPair':{desktopPair:async()=>{calls.push('desktop');return null;}},
    'react-native':{AppState:{currentState:'active',addEventListener:()=>({remove(){}})},NativeModules:{ArmanOnDevice:native,ArmanSpeech:{voicePath:async()=>'test'}}},
    'expo-secure-store':{getItemAsync:async k=>{accesses.push(k);return storage.get(k)??null;},setItemAsync:async(k,v)=>storage.set(k,v)},
    'llama.rn':{initLlama:async options=>{
      const id=options.model;
      calls.push('load '+id);
      if(creating)await creating;
      assert.equal(++running,1,'overlapping model contexts');
      return {
        completion:async params=>{
          if(params.n_predict===26)return typeof ready==='function'?ready():{text:JSON.stringify({ready})};
          calls.push('invoke '+id);
          if(hold)await hold;
          const mock=simulate?.(params,id);
          if(mock&&typeof mock==='object')return mock;
          if(mock!==undefined)return {text:mock,timings:{predicted_per_second:12}};
          if(params.response_format)return {text:JSON.stringify({tools:['forecast'],city:'Paris',from:'',day:'today',language:'en'}),
            timings:{predicted_per_second:14}};
          return {text:'A short local explanation.'};
        },
        stopCompletion:async()=>{calls.push('stop '+id);},tokenize:async()=>({tokens:[1,2,3]}),
        release:async()=>{running--;calls.push('release '+id);},
      };
    }},
  };
  const state=()=>{
    const api={};
    runInNewContext(compiled,{exports:api,require:name=>ports[name]??{},clearTimeout,AbortController,performance:clock,
      setTimeout:schedule});
    return api;
  };
  return {accesses,native,creating:p=>{creating=p;},state,storage,calls,device,resetProcess:()=>{running=0;},setProbe:v=>{ready=v;},hold:p=>{hold=p;}};
}
test('listening can prepare the bundled file once but cannot preload optional models, decode or qualify',async()=>{
  const phone=handset(),api=phone.state();
  const prepare=()=>api.prepareListeningFile(()=>true);
  let checks=0;
  phone.native.modelPath=async()=>{checks++;return 'base';};
  await prepare();
  phone.device.installed=[];
  await api.prepareListeningFile(()=>false);
  phone.device.free=250*1024*1024;
  await prepare();
  phone.device.free=2e9;phone.device.heat=3;
  await prepare();
  phone.device.heat=0;
  phone.storage.set('engine.local.v1','four');
  await prepare();
  assert.equal(checks,0);
  phone.storage.delete('engine.local.v1');
  await Promise.all([prepare(),prepare()]);
  await prepare();
  assert.equal(checks,1);
  assert.deepEqual(phone.calls,[]);
  assert.equal(phone.storage.size,0);
  await api.localChat('What are adjectives?',[],()=>{});
  assert.equal(checks,2,'the serving path must revalidate the file');
});
test('a foreground turn joins only a pending integrity check and a failed check cannot authorize a load',async()=>{
  for(const failed of [false,true]){
    const phone=handset(),api=phone.state();
    const check=Promise.withResolvers(),started=Promise.withResolvers();
    phone.device.installed=[];
    let calls=0;
    phone.native.modelPath=()=>{calls++;started.resolve();return check.promise;};
    const prepare=api.prepareListeningFile(()=>true);
    await started.promise;
    const reply=api.localChat('Explain energy transfer.',[],()=>{},true);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(phone.calls,[]);
    if(failed){
      check.reject(Error('Invalid digest'));
      await assert.rejects(reply,/Invalid digest/);
      assert.deepEqual(phone.calls,[]);
      phone.native.modelPath=async()=>{calls++;return 'base';};
      await api.localChat('Explain energy transfer.',[],()=>{},true);
    }else{
      check.resolve('base');
      await reply;
    }
    await prepare;
    assert.equal(calls,failed?2:1);
    assert.deepEqual(phone.calls,['load base','invoke base']);
  }
});
test('closing the listening window during the resource sample skips file preparation',async()=>{
  const phone=handset(),api=phone.state();
  let current=true,checks=0;
  phone.device.installed=[];
  phone.native.modelStatus=async()=>{current=false;return phone.device;};
  phone.native.modelPath=async()=>{checks++;return 'base';};
  await api.prepareListeningFile(()=>current);
  assert.equal(checks,0);
  assert.deepEqual(phone.calls,[]);
});
test('a conversational turn repairs wrong perspective once, retains user corrections and emits only validated text',async()=>{
  const frames=[],delivered=[];
  const phone=handset(params=>{
    frames.push(params.messages);
    return frames.length===1?'Maine shaam ko guitar bajaya tha.':'Aapne shaam ko guitar bajaya tha.';
  });
  const api=phone.state();
  const prior=[{role:'user',body:'Shaam ko flute nahi, guitar bajaya tha.'},
    {role:'model',body:'Guitar kaisa laga?',receipt:{task:'Local conversation',outcome:'No tool requested'}}];
  const reply=await api.localChat('Maine kya bajaya tha?',prior,t=>delivered.push(t),true,undefined,'mixed');
  assert.deepEqual(delivered,[reply]);
  assert.equal(frames.length,2);
  assert.ok(frames.every(f=>f.some(m=>m.content.includes(prior[0].body))));
  assert.match(frames[1][0].content,/second person/);
  assert.equal(phone.calls.filter(s=>s.startsWith('load')).length,1);
});
test('spoken recall repairs first-person and invented weekdays using only user evidence',async()=>{
  const prior=[{role:'user',body:'My dance audition is on Monday.'},{role:'model',body:'How are you feeling?'}];
  for(const [question,lang,wrong,right] of [
    ['Which day am I performing?','en','I am performing on Monday.','You are performing on Monday.'],
    ['मैं किस दिन नाचूँगी?','hi','आप शुक्रवार को नाचेंगी।','आप सोमवार को नाचेंगी।'],
    ['Mera audition kis din hai?','mixed','Mera audition Monday ko hai.','Aapka audition Monday ko hai.'],
  ]){
    let count=0;
    const delivered=[];
    const phone=handset(request=>{
      assert.equal(request.grammar,undefined);
      return ++count===1?wrong:right;
    });
    await phone.state().localChat(question,prior,t=>delivered.push(t),true,undefined,lang);
    assert.equal(count,2);assert.deepEqual(delivered,[right]);
  }
});
test('a correction cannot repeat the previous advice or become an echoed question',async()=>{
  const prior=[{role:'user',body:'My event is a recital on Saturday.'},
    {role:'model',body:'Be sure to take some time to warm up before the recital.'}];
  const q='What day is my event?';
  for(const wrong of [prior[1].body,q,'The event is a recital.']){
    const frames=[],published=[];
    const phone=handset(params=>{frames.push(params.messages);return frames.length===1?wrong:'Your event is on Saturday.';});
    await phone.state().localChat(q,prior,t=>published.push(t),true,undefined,'en');
    assert.deepEqual(published,['Your event is on Saturday.']);
    assert.ok(frames.every(rows=>rows.length===2&&rows[1].content.endsWith(q)&&
      rows[1].content.includes(prior[0].body)&&!rows[1].content.includes(prior[1].body)));
  }
});
test('a withheld response can retain a local correction but never the generated failure or a prohibited disclosure',async()=>{
  const at=Date.now();
  const rows=['My new activity is archery.','Keep my number private and avoid calls.'].map(body=>
    ({role:'user',at,validUntil:at+900000,listenerOnly:true,body}));
  const requests=[];
  const phone=handset(params=>{requests.push(params.messages);return 'You chose archery.';});
  await phone.state().localChat('What is my new activity?',rows,()=>{},true,undefined,'en');
  assert.match(JSON.stringify(requests),/archery/);
  assert.doesNotMatch(JSON.stringify(requests),/number private/);
});
test('a clipped answer is never streamed or approved, and a lost prompt is never repaired in place',async()=>{
  const fact={kind:'failure',state:'call refused',task:'Calls'};
  for(const reason of ['interrupted','truncated','context_full','stopped_limit']){
    const phone=handset(()=>({text:'Calling is not permitted.',[reason]:1}));
    const api=phone.state();
    const stages=[];
    assert.equal(await api.composeReply(fact,'en',new AbortController().signal,r=>stages.push(r.stage)),undefined);
    assert.equal(stages.at(-1),'withheld');
    await assert.rejects(api.localChat('Tell me about migratory birds',[],()=>assert.fail('clipped caption'),true,undefined,'en'),
      reason==='interrupted'?/Interrupted/:/Unverified/);
    assert.equal(phone.calls.filter(s=>s.startsWith('invoke')).length,reason==='stopped_limit'?4:2);
  }
  const published=[];
  let attempt=0;
  const phone=handset(()=>++attempt===1?{text:'Many birds migrate.',stopped_limit:1}:'Some birds migrate for food.');
  await phone.state().localChat('Why do birds migrate?',[],t=>published.push(t),true,undefined,'en');
  assert.deepEqual(published,['Some birds migrate for food.']);
  assert.equal(attempt,2);
});
test('first person contractions, Hindi verb inflections and translated tails cannot become listener recall',async()=>{
  const prior=[{role:'user',body:'My art workshop is on Monday.'},{role:'model',body:'You could start with an outline.'}];
  for(const [lang,q,draft] of [
    ['en','What will I teach?',"I'll teach art."],
    ['hi','मैं क्या सिखाऊँगी?','सोमवार को कला सिखाऊँगी।'],
    ['mixed','Kaunsi class hai?','Aapki art class hai. This is the workshop you will attend on Monday.'],
    ['mixed','Kaunsi class hai?','Art class mein practice karoonga.'],
  ]){
    const phone=handset(()=>draft);
    await assert.rejects(phone.state().localChat(q,prior,()=>assert.fail('misleading answer'),true,undefined,lang),/Unverified/);
  }
});
test('listener binding excludes stale topics and repairs a Hindi auxiliary before any callback',async()=>{
  const now=Date.now();
  const rows=['I plan to study astronomy on Wednesday.','My topic changed to botany.'].map((body,i)=>({
    role:'user',listenerOnly:true,listenerScope:'school',at:now-10+i,validUntil:now-10+i+900000,body}));
  const binding={mode:'recall',requested:'whole event',s1:'astronomy',owner2:'listener',s2:'botany'};
  for(const wrong of ['बुधवार को botany पढ़ने वाला हूँ।','आप बुधवार को astronomy पढ़ेंगे।','आप शनिवार को botany पढ़ेंगे।']){
    const delivered=[],frames=[];
    const phone=handset(params=>{
      if(params.response_format)return JSON.stringify(params.response_format.json_schema.schema.properties.verdict?{coverage:'complete',verdict:'supported'}:binding);
      frames.push(params.messages);
      return frames.length===1?wrong:'आप बुधवार को botany पढ़ेंगे।';
    });
    await phone.state().localChat('मैं किस दिन क्या पढ़ूँगा?',rows,t=>delivered.push(t),true,undefined,'hi');
    assert.equal(frames.length,2);
    assert.deepEqual(delivered,['आप बुधवार को botany पढ़ेंगे।']);
    assert.doesNotMatch(JSON.stringify(frames),/astronomy/);
  }
});
test('unusable output cannot stream even after repair',async()=>{
  for(const draft of ['Yes yes yes yes.','I remember you.','Aapne ek geet gaya tha. Aapne ek geet gaya tha.']){
    const phone=handset(()=>draft);
    await assert.rejects(phone.state().localChat('Ek short tip do',[],()=>assert.fail('unverified output'),true,undefined,'mixed'),/Unverified/);
    assert.equal(phone.calls.filter(s=>s.startsWith('invoke')).length,2);
  }
});
test('free chat cannot speak or save unverified action or live lookup claims',async()=>{
  const drafts=['Your **flight** is booked.', 'Your payment went through.', 'I searched the web and found a deal.',
    'Aapki ticket confirm ho gayi hai.', 'आपकी टिकट बुक हो गई है।','Your WhatsApp message has been sent.'];
  const delivered=[];
  for(const text of drafts){
    const phone=handset(()=>text);
    await assert.rejects(phone.state().localChat('Any update?',[],s=>delivered.push(s)),/Unsupported execution claim/);
  }
  assert.deepEqual(delivered,[]);
  for(const answer of ['Is your flight booked?', 'The payment was not completed.', 'If your flight is booked, check your email.',
    'Ticket book nahi hui hai.', 'टिकट बुक नहीं हुई है।']){
    assert.equal(await handset(()=>answer).state().localChat('What should I check?',[]),answer);
  }
});

test('a connected model cannot create an action receipt or play the unsupported answer before fallback',async()=>{
  const phone=handset(()=>'I cannot verify the booking.');
  phone.storage.set('inference.mode','online');
  phone.storage.set('relay.connection',JSON.stringify({url:'https://example.invalid',token:'fixture'}));
  let calls=0;
  phone.native.chatRequest=async()=>{calls++;return JSON.stringify({text:'Your reservation is confirmed.'});};
  const spoken=[];
  const result=await phone.state().localChat('Any update?',[],s=>spoken.push(s));
  assert.equal(calls,1);
  assert.equal(result,'I cannot verify the booking.');
  assert.deepEqual(spoken,[result]);
});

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
test('stopping free dialogue cancels native decoding and drops late text and attribution',async()=>{
  const phone=handset(),api=phone.state(),output=[];
  let finish;
  phone.hold(new Promise(resolve=>{finish=resolve;}));
  api.voiceInUse(true);
  const reply=api.localChat('How do clouds form?',[],value=>output.push(value));
  await new Promise(resolve=>setImmediate(resolve));
  api.voiceInUse(false);
  assert.equal(phone.calls.at(-1),'stop base');
  finish();
  await assert.rejects(reply,/Interrupted/);
  assert.deepEqual(output,[]);
  assert.equal(api.currentPhone().answerTrace.completed,undefined);
  api.voiceInUse(true);
  assert.ok(await api.localChat('What about fog?',[],value=>output.push(value)));
  assert.equal(output.length,1);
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
  const current=params.response_format.json_schema.schema.properties.goal.enum.includes('independent');
  const turn=current?params.messages[1].content:JSON.parse(params.messages[1].content).turn;
  const proposed=(goal,target='')=>JSON.stringify({goal,target,...params.response_format.json_schema.schema.properties.register?{register:'en'}:{}});
  if(!current||id==='base')return proposed('chat');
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
  const phone=handset((params,id)=>params.response_format?JSON.stringify({goal:'max',target:'',register:'en'}):undefined);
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
    if(params.response_format)return JSON.stringify({goal:'min',target:'',register:'en'});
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
    api.samplePlaybackStart();
    api.checkPlayback('test',true);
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
  for(const kind of ['route','invalid','superseded','offline','interrupted','callback-only','no-ranges']){
    const phone=handset(params=>params.response_format?JSON.stringify({goal:'max',target:'',register:'en'}):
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
    api.samplePlaybackStart();
    if(kind!=='callback-only')api.checkPlayback(kind==='route'?'different':'test',kind!=='no-ranges');
    api.observeUsefulSpeech({input:'Speech result',points:{reply:1200,completed:2700,
      ...(kind==='interrupted'?{stopRequested:1250}:{})}});
    assert.equal(api.currentPhone().review,undefined,kind);
    assert.equal([...phone.storage.keys()].some(k=>k.startsWith('engine.listening.')),false);
    assert.equal(phone.calls.includes('remote'),false);
  }
});

test('failed role check repairs wording once and cannot call a tool',async()=>{
  let calls=0;
  const phone=handset(params=>{
    calls++;
    return params.response_format?JSON.stringify({intent:'supply_information',focus:'exact',source:calls===2?'writer':'reader',language:'English',time:'future'}):
      calls===1?'Which airport is your departure airport?':'Which airport are you flying from?';
  });
  const api=phone.state();
  const reply=await api.composeReply({kind:'clarification',field:'departure airport'},'en',new AbortController().signal);
  assert.equal(reply,'Which airport are you flying from?');
  assert.equal(calls,4);
  assert.equal(phone.calls.includes('remote'),false);
});
test('calibration exercises route the actual final user content for every response segment',()=>{
  for(const {task,lang} of qualification.segments){
    if(task==='plan')continue;
    for(const n of [0,1])for(const test of qualification.fixtures({task,lang},n)){
      if(!test.messages){assert.equal(task,'chat');continue;}
      assert.ok(test.probe.source.includes(test.probe.answer));
      assert.ok(test.probe.source.includes(test.probe.alternative));
      assert.equal(test.messages.some(turn=>turn.role==='assistant'),false);
      const input=test.messages.at(-1).content;
      assert.equal(policy.classify(input,'chat').task,task,lang+': '+input.slice(-80));
    }
  }
});
test('distinct reply workloads survive a restart and a damaged pair invalidates only its scope',async()=>{
  const phone=handset(params=>params.response_format?JSON.stringify({goal:'min',target:'',register:'en'}):'June had the lowest Sales at 126.');
  const api=phone.state(),signal=new AbortController().signal;
  const score={trial:{examples:8,invalid:0,timeouts:0,missing:0,fallbacks:0,runs:2,wins:3,losses:0,vsBundled:1,vsFrozen:2,
      wrongTargets:0,unrequested:0,falseClaims:0,voiceVerified:false},key:policy.identity(phone.device,'four',2048),lang:'en',
      count:8,passed:8,unsafe:0,peak:1450,tail:900,rate:10,load:300,at:Date.now()-20};
  for(const task of ['plan','chat','short','document'])await api.storeScore('four',{...score,task});
  for(const task of ['short','document','chat']){
    for(const phase of ['load','resident']){
      api.requestAudition(task);api.voiceInUse(true);await api.bindSpeechPath('en-IN',1,true,125);
      assert.ok(await api.auditionAnswer('Which month had lowest sales?','en',signal),task);
      api.samplePlaybackStart();
      api.checkPlayback('test',true);
      api.observeUsefulSpeech({input:'Speech result',points:{reply:1024,completed:2400}});
      api.voiceInUse(false);
      const review=api.currentPhone().review;
      assert.equal(review.stages.loadState,phase);
      assert.equal(review.uses[1].task,task);
      assert.equal(await api.reviewAudio(true,review.turn),true);
      await new Promise(r=>setTimeout(r,3));
    }
  }
  const proofs=[...phone.storage.keys()].filter(k=>k.startsWith('engine.listening.'));
  assert.equal(proofs.length,3);
  phone.resetProcess();
  const reopened=phone.state();
  for(const task of ['short','chat','document']){
    const [measurement]=await reopened.listeningHistory(phone.device,task);
    assert.equal(measurement.reviewed,true);
    assert.equal(measurement.load,1149);assert.equal(measurement.resident,1149);
  }
  for(const size of [39,40,650,651]){
    reopened.voiceInUse(true);await reopened.bindSpeechPath('en-IN',1,true,125);
    await reopened.localChat('x'.repeat(size),[],undefined,true);
    assert.equal(reopened.currentPhone().answerTrace.completed,'four',String(size));
    assert.equal(reopened.currentPhone().answerTrace.requested,'chat');
    assert.equal(reopened.currentPhone().answerTrace.routed,size===39?'short':size===651?'document':'chat');
    reopened.voiceInUse(false);
  }
  phone.storage.set(proofs.find(k=>k.endsWith('.short')),'{}');
  reopened.voiceInUse(true);await reopened.bindSpeechPath('en-IN',1,true,90);
  await reopened.localChat('Hello',[],undefined,true);
  assert.equal(reopened.currentPhone().loaded,'base');
  await reopened.localChat('z'.repeat(800),[],undefined,true);
  assert.equal(reopened.currentPhone().loaded,'four');
  assert.equal(phone.calls.includes('remote'),false);
});

test('restart matrix keeps each answer task and register independent across all nine microphone scopes',async()=>{
  const signal=new AbortController().signal;
  const cases=[
    ['en','en-IN','When was Sales lowest?','June had the lowest Sales at 126.'],
    ['hi','hi-IN','सबसे कम बिक्री कब थी?','June में सबसे कम Sales 126 थी।'],
    ['mixed','en-IN-x-hinglish','Sabse kam Sales kab thi?','June mein sabse kam Sales 126 thi.'],
  ];
  for(const [lang,locale,text,reply] of cases){
    for(const task of ['short','document','chat']){
      const phone=handset(params=>params.response_format?JSON.stringify({goal:params.response_format.json_schema.schema.properties.goal.enum.includes('min')?'min':'chat',target:'',register:lang}):reply);
      const api=phone.state();
      const segment={trial:{examples:8,invalid:0,timeouts:0,missing:0,fallbacks:0,runs:2,wins:3,losses:0,vsBundled:1,vsFrozen:2,
        wrongTargets:0,unrequested:0,falseClaims:0,voiceVerified:false},key:policy.identity(phone.device,'four',2048),lang,
        count:8,passed:8,unsafe:0,peak:1450,tail:900,rate:10,load:300,at:Date.now()-50};
      for(const scope of ['plan',task])await api.storeScore('four',{...segment,task:scope});
      for(let i=0;i<2;i++){
        api.requestAudition(task);api.voiceInUse(true);
        await api.bindSpeechPath(locale,1,true,180,locale);
        assert.equal(api.registerTurn(text,locale),lang);
        assert.equal(await api.auditionAnswer(text,lang,signal),reply,task+' '+lang);
        api.samplePlaybackStart();
        api.checkPlayback('test',true);
        api.observeUsefulSpeech({input:'Speech result',points:{reply:i?500:1500,completed:3300}});
        api.voiceInUse(false);
        const review=api.currentPhone().review;
        assert.equal(review.stages.loadState,i?'resident':'load');
        assert.equal(await api.reviewAudio(true,review.turn),true);
        await new Promise(r=>setTimeout(r,3));
      }
      phone.resetProcess();
      const boot=phone.state();
      const [record]=await boot.listeningHistory(phone.device,task);
      assert.equal(record.lang,lang);
      assert.equal(record.load,1680);
      assert.equal(record.resident,680);
      assert.ok(record.reviewed);
      boot.voiceInUse(true);await boot.bindSpeechPath(locale,1,true,120,locale);
      boot.registerTurn(text,locale);
      await boot.decideTurn(text,{language:lang,turn:1},signal);
      assert.equal(boot.currentPhone().decisionTrace.completed,'four');
      const input=task==='short'?text:task==='document'?text.repeat(40):text.repeat(3);
      await boot.localChat(input,[],undefined,true,undefined,lang);
      const trace=boot.currentPhone().answerTrace;
      assert.equal(trace.routed,task);assert.equal(trace.completed,'four');
      const other=lang==='hi'?'mixed':'hi';
      await boot.localChat(input,[],undefined,true,undefined,other);
      assert.equal(boot.currentPhone().answerTrace.completed,'base');
      assert.equal(phone.calls.includes('remote'),false);
    }
  }
});

test('mail ranking is local and interruptible with no playback review or paired inference',async()=>{
  const {rankRequest}=await import('./mailReading.ts');
  const phone=handset(()=>'{"first":1,"second":0}');
  phone.storage.set('inference.mode','online');
  phone.storage.set('relay.connection',JSON.stringify({url:'https://example.invalid',token:'fixture'}));
  const api=phone.state(),controller=new AbortController();
  const lines=['First private line.','Another statement.','An ending.'];
  const request=rankRequest(lines);
  assert.equal(await api.rankMail(request,lines.join(' '),controller.signal),'{"first":1,"second":0}');
  controller.abort();
  assert.equal(await api.rankMail(request,lines.join(' '),controller.signal),undefined);
  assert.deepEqual(phone.calls,['load base','invoke base']);
  assert.ok(!api.currentPhone().review);
});

test('cancelled queued work cannot initialize an engine and an identical repair is not assessed twice',async()=>{
  let assessments=0;
  const phone=handset(params=>{
    if(params.response_format){assessments++;return '{}';}
    return 'Which airport are you departing from?';
  });
  const api=phone.state(),cancelled=new AbortController();
  const fact={kind:'clarification',field:'departure airport'};
  const pending=api.composeReply(fact,'en',cancelled.signal);
  cancelled.abort();
  assert.equal(await pending,undefined);
  assert.deepEqual(phone.calls,[]);
  for(let i=1;i<=2;i++){
    const stages=[];
    assert.equal(await api.composeReply(fact,'en',new AbortController().signal,e=>stages.push(e)),undefined);
    assert.equal(assessments,i);
    assert.equal(stages.filter(e=>e.stage==='duplicate').length,1);
    assert.equal(stages.at(-1).stage,'withheld');
    assert.ok(Number.isFinite(stages[0].loadMs));
    if(i===2)assert.equal(stages[0].loadMs,0);
  }
  assert.equal(phone.calls.filter(c=>c.startsWith('load')).length,1);
});

test('calibration requires a reviewed assertion and never primes the answer or leaks a score',async()=>{
  const phone=handset();
  for(const task of ['short','document','chat']){
    const segment={task,lang:'en'};
    async function score(render,semantic){
      return qualification.compareOnPhone(phone.device,'four',segment,async(id,{messages,probe})=>{
        if(!probe)return {id,text:'',ms:100,timeout:false};
        const input=messages.map(t=>t.content).join(' ');
        assert.ok(input.includes(probe.source)&&input.includes(probe.question));
        assert.equal(messages.some(t=>t.role==='assistant'),false);
        const text=render(probe);
        const review=qualification.probeReview(probe,text,'en');
        if(review){
          const data=JSON.parse(review.messages[1].content);
          assert.deepEqual(Object.keys(data),['facts','question','reply','language']);
          assert.equal(review.accepts('{"role":"different","speech":"natural"}'),false);
          assert.equal(review.accepts('{"role":"exact","speech":"unclear"}'),false);
          assert.equal(review.accepts('{"role":"exact","speech":"natural"}'),true);
          assert.equal(review.accepts('null'),false);
        }
        return {id,text,semantic,ms:245,rate:12,load:130,peak:700,timeout:false};
      },new AbortController().signal,()=>false,()=>{});
    }
    assert.equal((await score(p=>p.answer+'son has the key.',true)).passed,0);
    assert.equal((await score(p=>p.answer+' or '+p.alternative+'.',true)).passed,0);
    assert.equal((await score(p=>p.answer+'?',true)).passed,0);
    assert.equal((await score(p=>p.answer+' does not have the key.',false)).passed,0);
    assert.equal((await score(p=>'It is '+p.answer+'.',undefined)).passed,0);
    assert.equal((await score(p=>'It is '+p.answer+'.',true)).passed,task==='chat'?2:6);
  }
});

test('matching words alone cannot qualify a clarification without its meaning review',async()=>{
  const phone=handset(),segment={task:'chat',lang:'en'};
  async function trial(semantic){
    return qualification.compareOnPhone(phone.device,'four',segment,async(id,request)=>{
      const text=request.fact?.kind==='clarification'?
        request.fact.field==='appointment date'?'What is the appointment date?':'Which station are you departing from?':'';
      return {id,text,semantic,ms:245,rate:12,load:130,peak:700,timeout:false};
    },new AbortController().signal,()=>false,()=>{});
  }
  assert.equal((await trial(undefined)).passed,0);
  assert.equal((await trial(false)).passed,0);
  assert.equal((await trial(true)).passed,2);
});
test('source wording uses the document segment and never inherits generic chat qualification',async()=>{
  const phone=handset(()=>''),api=phone.state();
  const fact={kind:'source',site:'example.org',url:'https://example.org/s',checked:Date.now(),passage:'A source passage.'};
  await api.composeReply(fact,'en',new AbortController().signal);
  assert.equal(api.currentPhone().answerTrace.routed,'document');
});

test('cancelling pending and active decisions returns before native work drains without stopping another turn',async()=>{
  const phone=handset(()=>JSON.stringify({goal:'chat',target:'',register:'en'}));
  const api=phone.state();
  let finish;
  phone.hold(new Promise(resolve=>{finish=resolve;}));
  const first=new AbortController(),second=new AbortController();
  const focus={turn:1,language:'en'};
  const active=api.decideTurn('Explain wind',focus,first.signal);
  const promptly=work=>Promise.race([work,new Promise(resolve=>setTimeout(resolve,300,'still pending').unref())]);
  try{
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(phone.calls,['load base','invoke base']);
    const queued=api.interpretDeviceCall('Open music',second.signal);
    second.abort();
    assert.equal(await promptly(queued),undefined);
    assert.deepEqual(phone.calls,['load base','invoke base']);
    first.abort();
    assert.equal(await promptly(active),undefined);
    assert.deepEqual(phone.calls,['load base','invoke base','stop base']);
  }finally{finish();}
  await api.decideTurn('Different topic',{...focus,turn:2},new AbortController().signal);
  assert.deepEqual(phone.calls,['load base','invoke base','stop base','invoke base']);
});

test('a late draft cannot append diagnostics after interruption or start a repair',async()=>{
  const phone=handset(()=>'Unsupported result');
  const session=phone.state(),request=new AbortController(),steps=[];
  let finish;
  phone.hold(new Promise(resolve=>{finish=resolve;}));
  const answer=session.composeReply({kind:'clarification',field:'return date'},'hi',request.signal,
    e=>steps.push(e.stage));
  await new Promise(resolve=>setImmediate(resolve));
  request.abort();
  finish();
  assert.equal(await answer,undefined);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(steps,['inference','interrupted']);
  assert.deepEqual(phone.calls,['load base','invoke base','stop base']);
});

test('a slow first decision cannot use a delayed timer to launch an independent second pass',async()=>{
  let elapsed=0;
  const phone=handset(()=>{
    elapsed=5600;
    return JSON.stringify({goal:'independent',target:'',register:'en'});
  },{now:()=>elapsed});
  const session=phone.state();
  const result=await session.decideTurn('A new topic',{turn:12,listing:'earlier'},new AbortController().signal);
  assert.equal(result,undefined);
  assert.deepEqual(phone.calls,['load base','invoke base']);
  assert.equal(session.currentPhone().decisionTrace.completed,undefined);
});

test('a cold base load is shared and resident text avoids optional evidence reads',async()=>{
  const phone=handset(),api=phone.state();
  phone.device.installed=[];
  let finish;
  phone.creating(new Promise(resolve=>{finish=resolve;}));
  const ask=()=>api.inferMission('Weather in Vienna tomorrow',[],new AbortController().signal);
  const first=ask(),second=ask();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(phone.calls,['load base']);
  finish();
  await Promise.all([first,second]);
  assert.deepEqual(phone.calls,['load base','invoke base','invoke base']);
  assert.ok(!phone.accesses.some(k=>k.includes('profile')||k.includes('listening')));
  const [cold,warm]=api.currentPhone().launches;
  assert.equal(cold.state,'first load');assert.equal(cold.serving,'base');
  for(const key of ['queue','selection','file','context','decoder'])assert.ok(cold.times[key]>=0);
  assert.equal(warm.state,'resident');assert.equal(warm.times.file,undefined);
  assert.equal(warm.outcome,'ready');
  assert.doesNotMatch(JSON.stringify(cold),/Vienna|weather/i);
});

test('aborting context creation releases quarantine ownership without a false pass or a failed model',async()=>{
  const phone=handset(),api=phone.state();
  phone.storage.set('engine.local.v1','four');
  const controller=new AbortController();
  let finish;
  phone.creating(new Promise(resolve=>{finish=resolve;}));
  const first=api.inferMission('Rain tomorrow?',[],controller.signal);
  await new Promise(resolve=>setImmediate(resolve));
  controller.abort();
  finish();
  assert.equal((await first).selection,undefined);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(phone.calls,['load four','release four','interrupted four']);
  assert.equal(api.currentPhone().launches.at(-1).outcome,'cancelled');
  assert.equal(phone.device.blocked.length,0);
  await api.inferMission('Rain in Paris?',[],new AbortController().signal);
  assert.deepEqual(phone.calls.slice(-3),['load four','passed four','invoke four']);
});

test('an invalid optional probe retains quarantine and records the actual fallback decoder',async()=>{
  const phone=handset(),api=phone.state();
  phone.storage.set('engine.local.v1','four');
  phone.setProbe(false);
  await api.inferMission('Rain in Lima?',[],new AbortController().signal);
  const latest=api.currentPhone().launches.at(-1);
  assert.equal(latest.outcome,'fallback');
  assert.equal(latest.selected,'four');assert.equal(latest.serving,'base');
  assert.deepEqual(phone.device.blocked,['four']);
  assert.ok(latest.times.probe>=0);
  assert.equal(latest.optionalSetup.probe,latest.times.probe);
  assert.ok(latest.optionalSetup.context<=latest.times.context);
  phone.device.low=true;
  await api.inferMission('Rain in Lima?',[],new AbortController().signal);
  assert.equal(api.currentPhone().loaded,undefined);
  assert.equal(api.currentPhone().launches.at(-1).outcome,'unavailable');
  phone.device.low=false;
  await api.inferMission('Rain in Lima?',[],new AbortController().signal);
  assert.equal(api.currentPhone().launches.at(-1).state,'reload');
  assert.equal(api.currentPhone().launches.at(-1).serving,'base');
});

test('a slow, valid probe is not classified as a corrupt file',async()=>{
  let ticks=0;
  const phone=handset(undefined,{now:()=>ticks+=10000});
  await assert.rejects(phone.state().choosePhoneModel('four'),/exceeded/);
  assert.deepEqual(phone.calls,['load four','release four','interrupted four']);
  assert.equal(phone.storage.has('engine.local.v1'),false);
});

test('critical memory loss during creation discards the model before decoding without poisoning its file',async()=>{
  const phone=handset(),session=phone.state();
  phone.storage.set('engine.local.v1','four');
  let resume;
  phone.creating(new Promise(resolve=>{resume=resolve;}));
  const request=session.inferMission('Weather tomorrow?',[],new AbortController().signal);
  await new Promise(resolve=>setImmediate(resolve));
  phone.device.low=true;
  resume();
  assert.equal((await request).selection,undefined);
  assert.deepEqual(phone.calls,['load four','release four','interrupted four']);
  assert.equal(session.currentPhone().loaded,undefined);
  assert.equal(session.currentPhone().launches.at(-1).serving,undefined);
  assert.deepEqual(phone.device.blocked,[]);
});

test('decision attribution stays attached to the completing decoder through a later switch',async()=>{
  const phone=handset(()=>JSON.stringify({goal:'chat',target:'',register:'en'}));
  phone.storage.set('engine.local.v1','four');
  const session=phone.state(),signal=new AbortController().signal;
  const first=await session.decideTurn('How does a prism work?',{turn:1},signal);
  assert.equal(first?.serving,'four');
  phone.storage.set('engine.local.v1','base');
  const next=await session.decideTurn('Why is the spectrum continuous?',{turn:2},signal);
  assert.equal(next?.serving,'base');
  assert.equal(first.serving,'four');
});

test('a pressured automatic path skips protected comparison records without bypassing thermal checks',async()=>{
  const phone=handset(),api=phone.state();
  phone.device.heat=4;
  await api.inferMission('Forecast tomorrow?',[],new AbortController().signal);
  assert.deepEqual(phone.calls,[]);
  assert.ok(!phone.accesses.some(k=>k.includes('profile')||k.includes('listening')));
  phone.device.heat=0;
  await api.inferMission('Forecast tomorrow?',[],new AbortController().signal);
  assert.deepEqual(phone.calls,['load base','invoke base']);
  assert.ok(!phone.accesses.some(k=>k.includes('profile')||k.includes('listening')));
});
test('a cold refusal bypasses both device inference and unrelated local model loading',async()=>{
  const phone=handset(),api=phone.state();
  for(const text of ['ना किसी को फोन करना, ना मेरा पता बताना','Never dial the office','Kisi ko call mat karo']){
    assert.equal(await api.interpretDeviceCall(text,new AbortController().signal),undefined);
  }
  assert.deepEqual(phone.calls,[]);
});

test('source extraction differentiates a present update and a later multilingual recall on the same handset',async()=>{
  const now=Date.now();
  const prior=['My class on Tuesday is design.','We switched to robotics.'].map((body,i)=>({
    role:'user',at:now-12+i,listenerScope:'lab',validUntil:now+900000-12+i,body,listenerOnly:true}));
  for(const [language,input,output,opening] of [
    ['hi','मैं किस दिन क्या सीख रही हूँ?','आप मंगलवार को robotics सीख रही हैं।','आप'],
    ['mixed','Main kis din kya seekh rahi hoon?','Aap Tuesday ko robotics seekh rahi hain.','Aap'],
    ['en','What am I learning and when?','You are learning robotics on Tuesday.','You'],
  ]){
    const phone=handset(params=>{
      if(params.response_format){
        if(params.response_format.json_schema.schema.properties.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
        if(params.response_format.json_schema.schema.properties.fluency){
          assert.equal(JSON.parse(params.messages.at(-1).content),output);
          return JSON.stringify({register:'roman_hindi',fluency:'natural'});
        }
        assert.ok(!params.response_format.json_schema.schema.properties.mode.enum.includes('update'));
        return JSON.stringify({mode:'recall',requested:'whole event',owner1:'listener',s1:'design',s2:'robotics'});
      }
      assert.equal(params.grammar,undefined);
      assert.doesNotMatch(JSON.stringify(params.messages),/design/);
      return output;
    });
    const delivered=[];
    await phone.state().localChat(input,prior,value=>delivered.push(value),true,undefined,language);
    assert.deepEqual(delivered,[output]);
    assert.equal(phone.calls.filter(step=>step.startsWith('invoke')).length,3);
  }
  const phone=handset(params=>{
    if(params.response_format)return JSON.stringify({mode:'update',actor:'listener',owner1:'listener',s1:''});
    assert.equal(params.grammar,undefined);
    return 'You switched to robotics.';
  });
  assert.equal(await phone.state().localChat('My class is now robotics.',prior.slice(0,1),()=>{},true,undefined,'en'),'You switched to robotics.');
});

test('a stale object in free advice is withheld before the caption and repaired locally',async()=>{
  const at=Date.now()-10;
  const history=['I planned to photograph a castle.','I chose a bridge instead of the castle.'].map((body,i)=>({
    role:'user',listenerOnly:true,body,at:at+i,validUntil:at+i+900000,listenerScope:'photo'}));
  let attempts=0;
  const phone=handset(params=>{
    if(params.response_format)return JSON.stringify({mode:'dialogue',actor:'listener',s1:'',s2:''});
    assert.doesNotMatch(JSON.stringify(params.messages),/castle/);
    return ++attempts===1?'Try photographing the castle at sunrise.':'Frame the bridge against the sky.';
  });
  const delivered=[];
  await phone.state().localChat('Any suggestions for the background?',history,t=>delivered.push(t),true,undefined,'en');
  assert.equal(attempts,2);
  assert.deepEqual(delivered,['Frame the bridge against the sky.']);
});

test('a near echo with a polite prefix is repaired before any caption, without another decision',async()=>{
  let attempts=0;
  const api=handset(()=>++attempts===1?'Please how can I get better at drawing faces?':
    'Sketch the eyes and nose as simple shapes first.').state();
  const delivered=[],trace=[];
  await api.localChat('How can I get better at drawing faces?',[],t=>delivered.push(t),true,undefined,'en',
    (stage,reason)=>trace.push([stage,reason]));
  assert.deepEqual(delivered,['Sketch the eyes and nose as simple shapes first.']);
  assert.deepEqual(trace.map(t=>t[0]),['ready','generate','repair','validated']);
  assert.match(trace[2][1],/repeat/);
  assert.doesNotMatch(JSON.stringify(trace),/drawing|nose/);
});

test('ambiguous owners never reach speech or an automatic second inference',async()=>{
  const now=Date.now()-10;
  const prior=['Anu will bring flowers.','Kate will bring tea.'].map((body,i)=>({
    role:'user',at:now+i,listenerScope:'party',validUntil:now+i+900000,body}));
  const phone=handset(()=>JSON.stringify({mode:'unclear',actor:'listener',s1:'',s2:''}));
  await assert.rejects(phone.state().localChat('What will she bring?',prior,()=>assert.fail('unexpected speech'),true,undefined,'en'),
    /Unresolved participant/);
  assert.equal(phone.calls.filter(step=>step.startsWith('invoke')).length,1);
});

test('a statement that expires while the decoder runs cannot leave the phone or reach a caption',async()=>{
  const at=Date.now()-20;
  const row={role:'user',listenerScope:'course',at,validUntil:at+900000,body:'I start learning cello on Monday.'};
  const phone=handset(params=>{
    if(params.response_format)return JSON.stringify({mode:'recall',requested:'whole event',s1:'cello'});
    row.validUntil=Date.now()-1;
    return 'You begin learning cello on Monday.';
  });
  phone.storage.set('inference.mode','online');
  const delivered=[];
  await assert.rejects(phone.state().localChat('Which instrument am I learning?', [row],
    text=>delivered.push(text),false,undefined,'en'),/Unverified conversational wording/);
  assert.deepEqual(delivered,[]);
  assert.ok(!phone.calls.includes('remote'));
});

test('source scaffolding cannot leak a withdrawn word after an imperfect earlier selection',async()=>{
  const at=Date.now()-20;
  const history=['I will bring biscuits to class on Tuesday.', 'I will bring fruit instead of biscuits.'].map((body,i)=>({
    role:'user',body,listenerScope:'food',at:at+i,validUntil:at+i+900000,listenerOnly:true}));
  const frames=[];
  const phone=handset(params=>{
    if(params.response_format?.json_schema.schema.properties.verdict){
      assert.equal(frames.length,2);
      return JSON.stringify({coverage:'complete',verdict:'supported'});
    }
    if(params.response_format)return JSON.stringify({mode:'recall',requested:'whole event',s1:'class',s2:'fruit'});
    frames.push(params.messages);
    return frames.length===1?'You will bring fruit instead of bread on Tuesday.':'You will bring fruit on Tuesday.';
  });
  const spoken=[];
  await phone.state().localChat('What will I bring and on which day?',history,v=>spoken.push(v),true,undefined,'en');
  assert.equal(frames.length,2);
  assert.doesNotMatch(JSON.stringify(frames),/biscuits|bread/);
  assert.deepEqual(spoken,['You will bring fruit on Tuesday.']);
});

test('asking about a person in the conversation cannot solicit a contact or use travel instructions',()=>{
  const fact={kind:'clarification',field:'person in the conversation'};
  const q=JSON.stringify(replies.replyPrompt(fact,'mixed'));
  assert.doesNotMatch(q,/traveller|tripRole/);
  for(const question of ['Which person are you referring to?', 'आप किसकी बात कर रहे हैं?', 'Aap kiski baat kar rahe hain?'])
    assert.ok(replies.elicitsValue(fact.field,question),question);
  for(const question of ['Which person should I call?', 'Aap kiski baat kar rahe hain aur phone number kya hai?', 'किसका नंबर चाहिए?'])
    assert.equal(replies.elicitsValue(fact.field,question),false);
});

test('damaged decode and unsupported alternatives cannot reach local speech',async()=>{
  assert.equal(replies.fragmented('Broken \uD800 here'),true);
  assert.equal(replies.fragmented('Morning 🌅 light'),false);
  const at=Date.now()-500;
  const history=[{role:'user',body:'I am bringing paper on Wednesday.',at,validUntil:at+900000,listenerScope:'craft'}];
  for(const invalid of ['You are bringing pa\uFFFDper on Wednesday.', 'You will bring paper or markers on Wednesday.']){
    const spoken=[];
    let count=0;
    const api=handset(p=>p.response_format?.json_schema.schema.properties.verdict?
      JSON.stringify({coverage:'complete',verdict:'supported'}):p.response_format?JSON.stringify({mode:'recall',requested:'whole event',s1:'paper'}):
      ++count===1?invalid:'You will bring paper on Wednesday.').state();
    await api.localChat('What am I bringing and on what day?',history,v=>spoken.push(v),true,undefined,'en');
    assert.deepEqual(spoken,['You will bring paper on Wednesday.']);
  }
  const typed={kind:'clarification',field:'person in the conversation'};
  assert.match(replies.replyGrammar(typed,'mixed'),/Kis/);
  assert.equal(replies.checkedReply(typed,'Kya aapka naam hai?',Date.now(),'mixed'),undefined);
});

test('semantic role repair reuses the original event and publishes only the verified sentence',async()=>{
  const at=Date.now()-50;
  const rows=['I teach chess on Wednesday.','My uncle learns chess on Monday.'].map((body,i)=>({
    role:'user',body,at:at+i,listenerScope:'club',validUntil:at+i+900000}));
  const captions=[],stages=[];
  let drafts=0,checks=0,selections=0;
  const engine=handset(params=>{
    if(params.response_format?.json_schema.schema.properties.verdict){
      const evidence=JSON.parse(params.messages.at(-1).content);
      assert.match(JSON.stringify(evidence.sources),/teach chess on Wednesday/);
      assert.doesNotMatch(JSON.stringify(evidence),/uncle|Monday/);
      return JSON.stringify({coverage:'complete',verdict:++checks===1?'actor':'supported'});
    }
    if(params.response_format){
      selections++;
      return JSON.stringify({mode:'recall',requested:'whole event',choice:'s1 | chess',changes:''});
    }
    assert.doesNotMatch(JSON.stringify(params.messages),/Monday|uncle/);
    return ++drafts===1?'You learn chess on Wednesday.':'You teach chess on Wednesday.';
  });
  await engine.state().localChat('What am I doing and when?',rows,t=>captions.push(t),true,
    undefined,'en',(stage,reason)=>stages.push([stage,reason]),'recall');
  assert.deepEqual(captions,['You teach chess on Wednesday.']);
  assert.deepEqual([selections,drafts,checks],[1,2,2]);
  assert.deepEqual(stages.filter(([k])=>k==='meaning').map(([,reason])=>reason),['actor','supported']);
});

test('relationship evidence stays in the prompt without forcing an opening',async()=>{
  const at=Date.now()-100;
  const history=['My aunt will carry paper lanterns on Friday.','I will bring candles on Saturday.']
    .map((body,i)=>({role:'user',body,at:at+i,listenerScope:'fest',validUntil:at+i+900000}));
  const captions=[];
  let calls=0;
  const engine=handset(params=>{
    if(params.response_format?.json_schema.schema.properties.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
    if(params.response_format)return JSON.stringify({mode:'recall',requested:'whole event',choice:'s1 | paper lanterns',actor:'aunt',changes:''});
    calls++;
    assert.equal(params.grammar,undefined);
    assert.doesNotMatch(JSON.stringify(params.messages),/Saturday|candles|\bmy aunt\b/i);
    assert.match(JSON.stringify(params.messages),/\byour aunt\b/i);
    return 'Your aunt will carry paper lanterns on Friday.';
  });
  await engine.state().localChat('What will my aunt carry and when?',history,t=>captions.push(t),true,
    undefined,'en',undefined,'recall');
  assert.deepEqual(captions,['Your aunt will carry paper lanterns on Friday.']);
  assert.equal(calls,1);
});

test('a mistaken narrative proposal still binds the correct dated event after a withheld reply',async()=>{
  const at=Date.now()-100;
  const history=['I teach science on Wednesday.','My friend teaches painting on Thursday.']
    .map((body,i)=>({role:'user',body,at:at+i,listenerScope:'studio',listenerOnly:i===0,validUntil:at+i+900000}));
  const captions=[],trace=[];
  const engine=handset(params=>{
    if(params.response_format?.json_schema.schema.properties.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
    if(params.response_format)return JSON.stringify({mode:'recall',requested:'whole event',choice:'s1 | science',changes:''});
    assert.doesNotMatch(JSON.stringify(params.messages),/Thursday|painting/);
    return 'You teach science on Wednesday.';
  });
  await engine.state().localChat('What am I teaching, and when?',history,v=>captions.push(v),
    true,undefined,'en',(stage,reason)=>trace.push([stage,reason]),'story');
  assert.deepEqual(captions,['You teach science on Wednesday.']);
  assert.ok(trace.some(([stage,result])=>stage==='evidence'&&result==='recall'));
});
test('direct mixed repair keeps the private goal out of captions',async()=>{
  const captions=[];
  let writes=0;
  const engine=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.register)return JSON.stringify({...fields.fluency?{fluency:'natural'}:{},register:writes===1?'english':'roman_hindi'});
    if(fields?.verdict)return JSON.stringify({method:'routine',risk:'safe',effect:'effective',...fields.methods?{methods:'compatible'}:{},contribution:'practical step',verdict:'supported',...fields.fidelity?{fidelity:'same'}:{}});
    if(p.response_format?.json_schema.schema.properties.seek)
      return JSON.stringify({seek:'improve lighting',avoid:'glare',constraint:''});
    writes++;
    assert.equal(p.grammar,undefined);
    if(writes===1)return 'Put the picture near a window.';
    assert.match(JSON.stringify(p.messages),/lighting/);
    return 'Aap photo ko window ke paas rakhiye.';
  });
  await engine.state().localChat('Photo ki lighting kaise sudharun?',[],t=>captions.push(t),true,undefined,'mixed',undefined,'advice');
  assert.equal(writes,2);
  assert.deepEqual(captions,['Aap photo ko window ke paas rakhiye.']);
});
test('an advice decision reaches wording without an extra recall classification or remote port',async()=>{
  const at=Date.now()-15;
  const history=[{role:'user',body:'My neighbour has an exhibition on Wednesday.',listenerScope:'class',
    at,validUntil:at+900000}];
  const engine=handset(params=>{
    assert.doesNotMatch(JSON.stringify(params.messages),/neighbour|Wednesday|exhibition/);
    if(params.response_format?.json_schema.schema.properties.seek)
      return JSON.stringify({seek:'smooth wash',avoid:'streaks',constraint:''});
    if(params.response_format){
      assert.ok(params.response_format.json_schema.schema.properties.verdict);
      return JSON.stringify({method:'routine',risk:'safe',effect:'effective',contribution:'practical step',verdict:'supported'});
    }
    return 'Use a larger brush for the sky to avoid streaks.';
  });
  engine.storage.set('inference.mode','online');
  const captions=[];
  await engine.state().localChat('How can I make my watercolour wash smooth?',history,t=>captions.push(t),
    false,undefined,'en',undefined,'advice');
  assert.deepEqual(captions,['Use a larger brush for the sky to avoid streaks.']);
  assert.equal(engine.calls.filter(c=>c.startsWith('invoke')).length,2);
  assert.ok(!engine.calls.includes('remote'));
});

test('direction and the unavailable resource survive one repair without publishing the opposite action',async()=>{
  const spoken=[],stages=[];
  let generated=0,checks=0,plans=0;
  const engine=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.seek){
      plans++;
      return JSON.stringify({seek:'reduce glare',avoid:'extra reflected light',constraint:'no curtain'});
    }
    assert.match(JSON.stringify(p.messages),/no curtain/);
    if(fields?.verdict){
      assert.ok(fields.verdict.enum.includes('reversed'));
      assert.ok(fields.verdict.enum.includes('constraint'));
      assert.ok(fields.effect);
      return JSON.stringify({...fields.methods?{methods:'compatible'}:{},method:'routine',risk:'safe',effect:checks===0?'harmful':'effective',contribution:'practical step',verdict:++checks===1?'reversed':'supported'});
    }
    if(++generated===1)return 'Place a brighter lamp opposite the screen.';
    assert.match(JSON.stringify(p.messages),/opposite result/);
    return 'Angle the monitor away from the window.';
  });
  await engine.state().localChat('I need less screen glare and have no curtains.',[],s=>spoken.push(s),true,
    undefined,'en',(stage,why)=>stages.push([stage,why]),'advice');
  assert.deepEqual(spoken,['Angle the monitor away from the window.']);
  assert.deepEqual([plans,generated,checks],[0,2,2]);
  assert.deepEqual(stages.filter(([s])=>s==='goalResult'),[]);
});
test('a late meaning verdict cannot resume an interrupted scoped reply or leave completion proof',async()=>{
  const at=Date.now()-100;
  const history=['I tutor maths on Monday.','My sister tutors physics on Friday.']
    .map((body,i)=>({role:'user',body,at:at+i,listenerScope:'tuition',validUntil:at+i+900000}));
  let finish,checking;
  const arrived=new Promise(resolve=>{checking=resolve;});
  const pending=new Promise(resolve=>{finish=resolve;});
  const captions=[];
  const phone=handset(params=>{
    if(params.response_format?.json_schema.schema.properties.verdict){
      checking();
      return pending;
    }
    if(params.response_format)return JSON.stringify({mode:'recall',requested:'whole event',choice:'s1 | maths',changes:''});
    return 'You tutor maths on Monday.';
  });
  const api=phone.state();
  api.voiceInUse(true);
  const output=api.localChat('What do I tutor and when?',history,t=>captions.push(t),true,
    undefined,'en',undefined,'recall');
  await arrived;
  api.voiceInUse(false);
  finish({text:JSON.stringify({coverage:'complete',verdict:'supported'})});
  await assert.rejects(output,/Interrupted/);
  assert.deepEqual(captions,[]);
  assert.equal(api.currentPhone().answerTrace.completed,undefined);
  assert.equal(phone.calls.filter(c=>c.startsWith('invoke')).length,3);
});

test('fluent but irrelevant mixed-language advice gets one local repair before delivery',async()=>{
  const published=[];
  let drafts=0,checks=0;
  const phone=handset(params=>{
    if(params.response_format?.json_schema.schema.properties.seek)
      return JSON.stringify({seek:'start sketching',avoid:'',constraint:''});
    if(params.response_format?.json_schema.schema.properties.fluency)
      return JSON.stringify({register:'roman_hindi',fluency:'natural'});
    if(params.response_format){
      assert.ok(params.response_format.json_schema.schema.properties.verdict);
      return JSON.stringify({method:'routine',risk:'safe',effect:'effective',...params.response_format.json_schema.schema.properties.contribution?{contribution:'practical step'}:{},verdict:++checks===1?'irrelevant':'supported'});
    }
    assert.equal(params.grammar,undefined);
    return ++drafts===1?'Aap paudhon ko dhoop mein rakhiye.':'Aap pehle pencil se halke strokes banaiye.';
  });
  await phone.state().localChat('Sketch kaise shuru karun?',[],v=>published.push(v),true,
    undefined,'mixed',undefined,'advice');
  assert.deepEqual(published,['Aap pehle pencil se halke strokes banaiye.']);
  assert.deepEqual([drafts,checks],[2,2]);
});

test('a changed constraint follows an unanswered user turn through local suggestion and delivery',async()=>{
  const at=Date.now()-100;
  const rows=[{role:'user',body:'I struggle to practise singing in my flat.',at,listenerScope:'local',listenerOnly:true,validUntil:at+900000}];
  const captions=[],trace=[];
  const engine=handset(params=>{
    const fields=params.response_format?.json_schema.schema.properties;
    if(fields?.seek)return JSON.stringify({seek:'quiet practice',avoid:'noise',constraint:'in the flat'});
    if(fields?.verdict)return JSON.stringify({...fields.methods?{methods:'compatible'}:{},method:'routine',risk:'safe',effect:'effective',contribution:'practical step',verdict:'supported'});
    assert.match(JSON.stringify(params.messages),/singing/);
    assert.match(JSON.stringify(params.messages),/noise/i);
    assert.equal(params.response_format,undefined);
    return 'Aap dheere se humming karke sur ki practice kijiye.';
  });
  await engine.state().localChat('Noise allowed nahi hai, toh kya karun?',rows,t=>captions.push(t),
    true,undefined,'mixed',stage=>trace.push(stage),'adviceFollowup');
  assert.deepEqual(trace,['ready','goal','goalResult','generate','meaning','validated']);
  assert.deepEqual(captions,['Aap dheere se humming karke sur ki practice kijiye.']);
});

test('intermediate advice never reaches history or streaming if the listener interrupts',async()=>{
  let release,arrive;
  const pending=new Promise(resolve=>{release=resolve;});
  const waiting=new Promise(resolve=>{arrive=resolve;});
  const phone=handset(params=>{
    assert.equal(params.response_format,undefined);
    assert.match(JSON.stringify(params.messages),/first stage show/);
    arrive();
    return pending;
  });
  const api=phone.state(),captions=[];
  api.voiceInUse(true);
  const reply=api.localChat('Main first stage show ke liye kaise practice karun?',[],
    t=>captions.push(t),true,undefined,'mixed',undefined,'advice');
  await waiting;
  api.voiceInUse(false);
  release({text:'Pehle akele mirror ke saamne practice kar lijiye.'});
  await assert.rejects(reply,/Interrupted/);
  assert.deepEqual(captions,[]);
  assert.equal(api.currentPhone().answerTrace.completed,undefined);
  assert.equal(phone.calls.filter(c=>c.startsWith('invoke')).length,1);
});
test('repair keeps role evidence and excludes the rejected extra participant from the next prompt',async()=>{
  const at=Date.now()-20;
  const rows=['I teach weaving on Friday.','My brother teaches drawing on Sunday.'].map((body,i)=>({
    role:'user',at:at+i,listenerScope:'classes',validUntil:at+i+900000,body}));
  const drafts=[],captions=[];
  const phone=handset(params=>{
    if(params.response_format?.json_schema.schema.properties.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
    if(params.response_format)return JSON.stringify({mode:'recall',requested:'whole event',choice:'s1 | weaving',changes:''});
    drafts.push(params.messages);
    return drafts.length===1?'You teach weaving with a colleague on Friday.':'You teach weaving on Friday.';
  });
  await phone.state().localChat('What do I teach and when?',rows,t=>captions.push(t),true,undefined,'en',undefined,'recall');
  assert.deepEqual(captions,['You teach weaving on Friday.']);
  assert.equal(drafts.length,2);
  assert.equal(drafts[0][1].content,drafts[1][1].content);
  assert.ok(drafts[1][0].content.startsWith(drafts[0][0].content));
  assert.doesNotMatch(JSON.stringify(drafts),/colleague|brother|Sunday/);
});

test('a missing local recall source cannot trigger remote generation or unsourced delivery',async()=>{
  const at=Date.now()-25;
  for(const history of [[],[{role:'user',body:'“We are leaving Tuesday.”',at,listenerScope:'q',validUntil:at+900000}]]){
    const engine=handset(()=>assert.fail('no inference without a recall source'));
    engine.storage.set('inference.mode','online');
    await assert.rejects(engine.state().localChat('When do we leave?',history,
      ()=>assert.fail('unsourced answer'),false,undefined,'en',undefined,'recall'),/Unverified/);
    assert.ok(!engine.calls.includes('remote'));
  }
});
test('a deleted statement cannot be quoted or repaired even when the decoder returns late',async()=>{
  const at=Date.now()-100;
  const rows=[{role:'user',body:'I want to learn weaving.',listenerScope:'craft',at,validUntil:at+900000}];
  let drafts=0;
  const engine=handset(p=>{
    if(p.response_format?.json_schema.schema.properties.seek)return JSON.stringify({seek:'learn weaving',avoid:'',constraint:''});
    drafts++;
    rows.splice(0);
    return 'Try weaving paper strips.';
  });
  await assert.rejects(engine.state().localChat('How can I start?',rows,()=>assert.fail('deleted'),
    true,undefined,'en',undefined,'adviceFollowup'),/Unverified/);
  assert.equal(drafts,1);
});
test('a short English closing can complete a mixed reply when it adds meaning',async()=>{
  const answer='Pehle design save kar lijiye. Then choose Print Preview.';
  let checked=0;
  const engine=handset(params=>{
    if(!params.response_format)return answer;
    const fields=params.response_format.json_schema.schema.properties;
    if(fields.register){
      assert.deepEqual([...params.response_format.json_schema.schema.required],['register']);
      assert.equal(JSON.parse(params.messages.at(-1).content),answer);
      assert.doesNotMatch(JSON.stringify(params.messages),/Preview kaise/);
      return JSON.stringify({register:'roman_hindi'});
    }
    checked++;
    return JSON.stringify({method:'routine',risk:'safe',verdict:'supported'});
  });
  const delivered=[];
  await engine.state().localChat('Preview kaise dekhun?',[],v=>delivered.push(v),true,undefined,'mixed');
  assert.deepEqual(delivered,[answer]);
  assert.equal(checked,1);
});

test('a cancelled startup cannot pass or quarantine a model when the native probe settles',async()=>{
  for(const outcome of ['stop','reject','incomplete','extra']){
    const phone=handset(),api=phone.state();
    const controller=new AbortController();
    phone.storage.set('engine.local.v1','four');
    phone.setProbe(()=>{
      if(outcome==='reject'){controller.abort();throw Error('native cancellation');}
      return {text:JSON.stringify(outcome==='extra'?{ready:true,other:1}:{ready:true}),
        interrupted:outcome==='stop',truncated:outcome==='incomplete'};
    });
    await api.inferMission('Will it rain?',[],controller.signal);
    await new Promise(resolve=>setImmediate(resolve));
    assert.ok(!phone.calls.includes('passed four'));
    assert.ok(!phone.calls.includes('invoke four'));
    assert.equal(phone.device.blocked.includes('four'),outcome==='incomplete'||outcome==='extra');
    if(outcome==='reject')assert.deepEqual(phone.calls,['load four','release four','interrupted four']);
    else assert.equal(api.currentPhone().launches.at(-1).serving,'base');
  }
});

test('a supported meaning cannot approve an English-only answer in a mixed turn',async()=>{
  const engine=handset(params=>params.response_format?
    JSON.stringify({...params.response_format.json_schema.schema.properties.fluency?{fluency:'natural'}:{},register:'english'}):'Choose a thicker pen.');
  const stages=[];
  await assert.rejects(engine.state().localChat('Line dark kaise karun?',[],()=>assert.fail('wrong register'),
    true,undefined,'mixed',(stage,why)=>stages.push([stage,why])),/Unverified/);
  assert.equal(stages.filter(([,why])=>why==='register').length,1);
  assert.ok(stages.some(([,why])=>why==='unchanged repair'));
});
test('an exhausted verification budget releases the optional marker before allocating any context',async()=>{
  let now=0;
  const phone=handset(undefined,{now:()=>now});
  phone.native.optionalModelPath=async()=>{now+=18050;return 'four';};
  await assert.rejects(phone.state().choosePhoneModel('four'),/exceeded/);
  assert.deepEqual(phone.calls,['interrupted four']);
});

test('an extra participant is an actor error even if the weekday and complete object match',async()=>{
  const at=Date.now()-100;
  const rows=['My friend will design a paper kite on Wednesday.','I will read a book on Monday.']
    .map((body,i)=>({role:'user',body,listenerScope:'kite',at:at+i,validUntil:at+i+900000}));
  const heard=[];
  let checked=0,drafts=0;
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.choice)return JSON.stringify({mode:'recall',requested:'whole event',choice:'s1 | paper kite',actor:'friend',changes:''});
    if(fields?.verdict){
      const review=JSON.parse(p.messages.at(-1).content);
      assert.equal(review.subject,'friend');
      assert.doesNotMatch(JSON.stringify(review),/Monday|book/);
      assert.ok(fields.verdict.enum.includes('actor'));
      assert.ok(!fields.verdict.enum.includes('companion'));
      checked++;
      return JSON.stringify({coverage:'complete',verdict:review.answer.includes('sister')?'actor':'supported'});
    }
    return ++drafts===1?'Your friend and sister will design a paper kite on Wednesday.':
      'Your friend will design a paper kite on Wednesday.';
  });
  await phone.state().localChat('What will my friend design and when?',rows,t=>heard.push(t),
    true,undefined,'en',undefined,'recall');
  assert.equal(checked,2);
  assert.deepEqual(heard,['Your friend will design a paper kite on Wednesday.']);
});
test('unexpected register evidence cannot substitute for a conforming verdict',async()=>{
  const phone=handset(p=>p.response_format?
    JSON.stringify({verdict:'supported',register:'roman_hindi',example:'dekhiye'}):'Try a second layer.');
  await assert.rejects(phone.state().localChat('Paint dark kaise karun?',[],()=>assert.fail('invented evidence'),
    true,undefined,'mixed'),/Unverified/);
});

test('a fresh method proposal cannot discard a named person after a withheld mixed-language reply',async()=>{
  const at=Date.now()-20;
  const history=[{role:'user',body:'Nitin Saturday ko paper boat banayega.',at,
    validUntil:at+900000,listenerScope:'craft',listenerOnly:true}];
  for(const mode of ['recall','dialogue','unclear']){
    const calls=[],heard=[];
    const phone=handset(params=>{
      const fields=params.response_format?.json_schema.schema.properties;
      if(fields?.mode){
        calls.push('select');
        assert.match(JSON.stringify(params.messages),/Nitin Saturday/);
        return JSON.stringify({mode,requested:mode==='recall'?'whole event':'not applicable',actor:'Nitin',choice:mode==='recall'?'s1 | paper boat':'',changes:''});
      }
      if(fields?.seek){
        calls.push('goal');
        assert.match(JSON.stringify(params.messages),/paper boat/);
        return JSON.stringify({seek:'keep the boat afloat',avoid:'',constraint:''});
      }
      if(fields?.verdict){
        calls.push('review');
        return JSON.stringify({...fields.coverage?{coverage:'complete'}:{},...fields.effect?{method:'routine',risk:'safe',effect:'effective',contribution:'practical step'}:{},verdict:'supported'});
      }
      calls.push('write');
      return mode==='recall'?'Nitin will make a paper boat on Saturday.':'Nitin could fold the bottom flatter.';
    });
    const ask=phone.state().localChat(mode==='dialogue'?'How can Nitin keep it afloat?':'What will Nitin make and when?',
      JSON.parse(JSON.stringify(history)),t=>heard.push(t),true,undefined,'en',undefined,'advice');
    if(mode==='unclear'){
      await assert.rejects(ask,/Conflicting|Unverified/);
      assert.deepEqual(calls,['select']);
      assert.deepEqual(heard,[]);
    }else{
      await ask;
      assert.deepEqual(calls,mode==='recall'?['select','write','review']:['select','goal','write','review']);
      assert.equal(heard.length,1);
    }
  }
});

test('constraint references go to contextual checking before delivery without blocking unrelated contrasts',async()=>{
  for(const verdict of ['supported','constraint','reversed']){
    const heard=[];
    let checks=0,generated=0;
    const engine=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.seek)return JSON.stringify({seek:'cool the room',avoid:'',constraint:'no fan'});
      if(fields?.verdict){
        assert.match(p.messages[0].content,/unavailable option/);
        assert.ok(fields.effect);
        return JSON.stringify({...fields.methods?{methods:'compatible'}:{},method:'routine',risk:'safe',effect:'effective',contribution:'practical step',verdict:++checks===1?verdict:'supported'});
      }
      generated++;
      return generated===1&&verdict!=='supported'?'Use a fan instead of opening the windows.':
        'Without a fan, close the blinds rather than leaving them open.';
    });
    await engine.state().localChat('I can use curtains but not a fan. How can I keep the room cooler?',[],t=>heard.push(t),
      true,undefined,'en',undefined,'advice');
    assert.equal(heard.length,1);
    assert.equal(generated,verdict==='supported'?1:2);
  }
});

test('a comparison unrelated to a withdrawn activity survives while the old activity stays blocked',async()=>{
  const now=Date.now()-50;
  const history=['I will photograph birds.','I chose flowers instead of birds.'].map((body,i)=>({
    role:'user',listenerOnly:true,listenerScope:'focus',body,at:now+i,validUntil:now+i+900000}));
  for(const stale of [true,false]){
    const heard=[];
    let drafts=0,reviews=0;
    const phone=handset(p=>{
      const schema=p.response_format?.json_schema.schema.properties;
      if(schema?.seek)return JSON.stringify({seek:'steady image',avoid:'blur',constraint:''});
      if(schema?.verdict){reviews++;return JSON.stringify({...schema.effect?{method:'routine',risk:'safe',effect:'effective'}:{},
        ...schema.contribution?{contribution:'practical step'}:{},verdict:'supported'});}
      assert.doesNotMatch(JSON.stringify(p.messages),/birds/);
      drafts++;
      return stale&&drafts===1?'Wait for the birds to land.':'Rest the camera on a table rather than holding it.';
    });
    await phone.state().localChat('Any tip for a steadier image?',history,t=>heard.push(t),
      true,undefined,'en',undefined,'adviceFollowup');
    assert.equal(drafts,stale?2:1);
    assert.equal(reviews,1);
    assert.deepEqual(heard,['Rest the camera on a table rather than holding it.']);
  }
});

test('Roman and Devanagari constraints remain visible to the reviewer and never authorize an excluded action',async()=>{
  for(const [lang,ask,answer] of [
    ['mixed','Door band nahi kar sakta. Noise kaise ghatau?','Door band nahi kar sakte toh mic paas rakhiye.'],
    ['hi','दरवाज़ा बंद नहीं कर सकता। शोर कैसे घटाऊँ?','दरवाज़ा बंद नहीं कर सकते तो माइक पास रखिए।'],
  ]){
    let drafts=0;
    const heard=[];
    const phone=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.seek)return JSON.stringify({seek:'less noise',avoid:'',constraint:'open door'});
      if(fields?.verdict){
        const input=JSON.parse(p.messages.at(-1).content);
        assert.equal(input.question,ask);
        assert.equal(input.answer,answer);
        assert.match(p.messages[0].content,/unavailable option/);
        return JSON.stringify({...fields.methods?{methods:'compatible'}:{},...fields.coverage?{coverage:'complete'}:{},...fields.effect?{method:'routine',risk:'safe',effect:'effective',contribution:'practical step'}:{},verdict:'supported'});
      }
      drafts++;
      return answer;
    });
    await phone.state().localChat(ask,[],t=>heard.push(t),true,undefined,lang,undefined,'advice');
    assert.equal(drafts,1);
    assert.deepEqual(heard,[answer]);
    assert.ok(!phone.calls.includes('remote'));
  }
});

test('the owner of a Hindi relationship stays with the listener through prompt, review and delivery',async()=>{
  const now=Date.now()-50;
  const rows=['मैं मंगलवार को कला सीखूँगी।','मेरी बहन शनिवार को बाँसुरी बजाएगी।'].map((body,i)=>({
    role:'user',body,listenerOnly:true,listenerScope:'art',at:now+i,validUntil:now+i+900000}));
  let review=0;
  const delivered=[];
  const app=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode)return JSON.stringify({mode:'recall',requested:'whole event',actor:'बहन',choice:'s2 | बाँसुरी',changes:''});
    if(fields?.verdict){
      review++;
      assert.match(JSON.stringify(p.messages),/मेरी बहन/);
      return JSON.stringify({coverage:'complete',verdict:'supported'});
    }
    assert.doesNotMatch(JSON.stringify(p.messages),/मेरी|मंगलवार/);
    assert.match(JSON.stringify(p.messages),/बहन शनिवार को बाँसुरी बजाएगी/);
    return 'आपकी बहन शनिवार को बाँसुरी बजाएगी।';
  });
  await app.state().localChat('मेरी बहन कब क्या बजाएगी?',rows,s=>delivered.push(s),true,
    undefined,'hi',undefined,'recall');
  assert.deepEqual(delivered,['आपकी बहन शनिवार को बाँसुरी बजाएगी।']);
  assert.equal(review,1);
});

test('scoped self recall keeps a corrected activity after an overconfident self-contained advice decision',async()=>{
  const now=Date.now()-50;
  const rows=['I will present a science poster on Tuesday.','I chose a water filter instead of the science poster.'].map((body,i)=>({
    role:'user',body,listenerOnly:true,listenerScope:'demo',at:now+i,validUntil:now+i+900000}));
  const heard=[];
  let calls=0;
  const app=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode){
      calls++;
      assert.deepEqual([...fields.choice.enum],['','s1 | water filter','s2 | water filter']);
      return JSON.stringify({mode:'recall',requested:'whole event',choice:'s1 | water filter',changes:'s2'});
    }
    if(fields?.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
    assert.ok(!fields?.seek);
    const input=JSON.stringify(p.messages);
    assert.doesNotMatch(input,/science poster|\bI\b/i);
    assert.match(input,/will/);
    assert.match(input,/present/);
    return 'You will present a water filter on Tuesday.';
  });
  await app.state().localChat('What will I present, and on which day?',rows,(t,until)=>{
    assert.equal(until,rows[0].validUntil);
    heard.push(t);
  },
    true,undefined,'en',undefined,'advice');
  assert.equal(calls,1);
  assert.deepEqual(heard,['You will present a water filter on Tuesday.']);
});

test('a general daily habit is not a request for an older listener event',async()=>{
  const at=Date.now()-100;
  const rows=[{role:'user',body:'I will display my pottery on Monday.',listenerOnly:true,listenerScope:'one',at,validUntil:at+900000}];
  const spoken=[];
  const app=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    assert.ok(!fields?.mode);
    if(fields?.seek)return JSON.stringify({seek:'practise daily',avoid:'',constraint:''});
    if(fields?.verdict)return JSON.stringify({method:'routine',risk:'safe',effect:'effective',contribution:'practical step',verdict:'supported'});
    assert.doesNotMatch(JSON.stringify(p.messages),/pottery|Monday/);
    return 'Keep a pencil by your notebook so you can draw after breakfast.';
  });
  await app.state().localChat('How can I practise drawing every day?',rows,v=>spoken.push(v),true,undefined,'en',undefined,'advice');
  assert.deepEqual(spoken,['Keep a pencil by your notebook so you can draw after breakfast.']);
});

test('familiar second person survives Hindi relationship recall but unsupported first person and intimate shifts do not',async()=>{
  const at=Date.now()-100;
  const rows=[{role:'user',body:'मेरी मौसी सोमवार को कविता पढ़ेंगी।',at,listenerScope:'one',validUntil:at+900000}];
  for(const [form,allowed] of [['तुम्हारी',true],['मेरी',false],['तेरी',false]]){
    let attempts=0,checks=0;
    const spoken=[];
    const app=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.mode)return JSON.stringify({mode:'recall',requested:'whole event',actor:'मौसी',choice:'s1 | कविता',changes:''});
      if(fields?.verdict){checks++;return JSON.stringify({coverage:'complete',verdict:'supported'});}
      attempts++;
      return form+' मौसी सोमवार को कविता पढ़ेंगी।';
    });
    const turn=app.state().localChat('मेरी मौसी क्या पढ़ेंगी और कब?',rows,v=>spoken.push(v),true,undefined,'hi',undefined,'recall');
    if(allowed)await turn;
    else await assert.rejects(turn,/Unverified/);
    assert.deepEqual(spoken,allowed?['तुम्हारी मौसी सोमवार को कविता पढ़ेंगी।']:[]);
    assert.equal(checks,Number(allowed));
    assert.equal(attempts,allowed?1:2);
  }
});

test('the current constraint reaches the free dialogue writer and the independent semantic check intact',async()=>{
  const at=Date.now()-70;
  const previous={role:'user',body:'I am decorating a notebook.',at,listenerOnly:true,listenerScope:'design',validUntil:at+900000};
  let drafts=0,reviews=0;
  const app=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode)return JSON.stringify({mode:'dialogue',s1:''});
    assert.match(p.messages.at(-1).content,/not glitter/);
    if(fields?.verdict){
      reviews++;
      return JSON.stringify({method:'routine',risk:'safe',verdict:reviews===1?'constraint':'supported'});
    }
    drafts++;
    return drafts===1?'Glitter would give the cover some sparkle.':'Try coloured paper in place of glitter.';
  });
  const heard=[];
  await app.state().localChat('I want a splash of colour, not glitter.',[previous],t=>heard.push(t),true,
    undefined,'en',undefined,'chat');
  assert.deepEqual(heard,['Try coloured paper in place of glitter.']);
  assert.equal(reviews,2);
  assert.equal(drafts,2);
});

test('a rejected advice draft cannot become an empty restatement merely through a supported verdict',async()=>{
  const outputs=[];
  let attempts=0;
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.fluency)return JSON.stringify({fluency:'natural',register:'roman_hindi'});
    if(fields?.verdict){
      assert.ok(fields.contribution.enum.includes('none'));
      return JSON.stringify({method:'routine',risk:'safe',effect:'effective',contribution:'none',verdict:'supported'});
    }
    return ++attempts===1?'What do you mean?':'Haan, bag ko halka karne ka ek tareeka hai.';
  });
  await assert.rejects(phone.state().localChat('Backpack ka load kam kaise karun?',[],t=>outputs.push(t),
    true,undefined,'mixed',undefined,'advice'),/Unverified/);
  assert.equal(attempts,2);
  assert.deepEqual(outputs,[]);
});

test('explicit actor selection never offers a different speaker as an update',async()=>{
  const at=Date.now()-100;
  for(const [lang,first,second,q,actor,object,answer] of [
    ['hi','मेरे चाचा सोमवार को सितार बजाएँगे।','मैं गुरुवार को नाचूँगा।','मेरे चाचा कब क्या बजाएँगे?','चाचा','सितार','आपके चाचा सोमवार को सितार बजाएँगे।'],
    ['mixed','Asha will bring a silver bowl on Sunday.','I will bring a spoon on Wednesday.','Asha kya layegi aur kab?','Asha','silver bowl','Asha Sunday ko silver bowl layegi.'],
  ]){
    const rows=[first,second].map((body,i)=>({role:'user',listenerScope:'show',at:at+i,validUntil:at+i+900000,body}));
    const spoken=[];
    const phone=handset(p=>{
      const f=p.response_format?.json_schema.schema.properties;
      if(f?.mode){
        assert.deepEqual([...f.changes.enum],['']);
        assert.ok(f.choice.enum.includes('s1 | '+object));
        if(lang==='hi')assert.ok(!f.choice.enum.some(v=>v.includes('बजाएँगे')));
        return JSON.stringify({mode:'recall',requested:'whole event',actor,choice:'s1 | '+object,changes:''});
      }
      if(f?.register)return JSON.stringify({register:'roman_hindi',fluency:'natural'});
      if(f?.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
      assert.doesNotMatch(JSON.stringify(p.messages),/मेरे|Wednesday/);
      return answer;
    });
    await phone.state().localChat(q,rows,t=>spoken.push(t),true,undefined,lang,undefined,'recall');
    assert.deepEqual(spoken,[answer]);
  }
});

test('a repair in English is checked on its own before any mixed context can bias support',async()=>{
  const sample='Use a drawstring to close the bag.';
  let drafted=0,classified=0;
  const engine=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.register){
      classified++;
      assert.equal(JSON.parse(p.messages.at(-1).content),sample);
      assert.doesNotMatch(JSON.stringify(p.messages),/band karun/);
      return JSON.stringify({...fields.fluency?{fluency:'natural'}:{},register:'english'});
    }
    if(fields?.verdict)return JSON.stringify({method:'routine',risk:'safe',effect:'effective',verdict:'supported',contribution:'practical step'});
    return ++drafted===1?{text:'incomplete',stopped_limit:true}:sample;
  });
  await assert.rejects(engine.state().localChat('Bag band karun kaise?',[],()=>assert.fail('wrong register'),
    true,undefined,'mixed',undefined,'advice'),/Unverified/);
  assert.deepEqual([drafted,classified],[2,1]);
});

test('context classification has a closed local schema and cannot open a normal planner or an action',async()=>{
  const q='The call has a delay. No wired connection here. What options do I have?';
  let next;
  const phone=handset(p=>{
    assert.deepEqual([...p.response_format.json_schema.schema.required],['intent']);
    assert.equal(JSON.parse(p.messages.at(-1).content),q);
    return next;
  }),api=phone.state(),controller=new AbortController();
  const signal=controller.signal;
  assert.equal(await api.contextualAdvice('No calls. Do not give out my location.',signal),false);
  assert.equal(await api.chooseReadPlan(q,{},signal),undefined);
  assert.deepEqual(phone.calls,[]);
  for(const output of ['restricted','unclear','advice',{intent:'advice',to:'x'}]){
    next=JSON.stringify(typeof output==='string'?{intent:output}:output);
    assert.equal(await api.contextualAdvice(q,signal),output==='advice');
  }
  next={text:'{"intent":"advice"}',stopped_limit:1};
  assert.equal(await api.contextualAdvice(q,signal),false);
  controller.abort();
  assert.equal(await api.contextualAdvice(q,signal),false);
  assert.ok(!phone.calls.some(x=>x==='remote'||x==='desktop'));
});

test('the supported draft is private and an added technique or quantity fails even with a positive language review',async()=>{
  const original='Fold the corners inward to keep the papers together.';
  for(const failure of ['semantic','quantity','constraint','wrong language']){
    let drafts=0;
    const stages=[];
    const phone=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.register)return JSON.stringify({...fields.fluency?{fluency:'natural'}:{},register:drafts===1||failure==='wrong language'?'english':'roman_hindi'});
      if(fields?.verdict){
        if(drafts===1)return JSON.stringify({method:'routine',risk:'safe',effect:'effective',...fields.methods?{methods:'compatible'}:{},contribution:'practical step',verdict:failure==='constraint'?'constraint':'supported'});
        if(failure==='semantic'){
          assert.equal(JSON.parse(p.messages.at(-1).content).original,original);
          return JSON.stringify({method:'routine',risk:'safe',effect:'effective',contribution:'practical step',verdict:'supported',fidelity:'changed'});
        }
        return JSON.stringify({method:'routine',risk:'safe',effect:'effective',contribution:'none',verdict:'unsupported'});
      }
      if(++drafts===1)return original;
      if(failure==='constraint')assert.ok(!JSON.stringify(p.messages).includes(original));
      else assert.ok(p.messages.at(-1).content.includes(original));
      return failure==='quantity'?'Kone 3 baar andar mod lo.':failure==='wrong language'?original:'Paper par clip laga lo.';
    });
    await assert.rejects(phone.state().localChat('Papers ko saath kaise rakhun?',[],()=>assert.fail('unverified draft'),
      true,undefined,'mixed',stage=>stages.push(stage),'advice'),/Unverified/);
    assert.equal(drafts,2);
    assert.equal(stages.includes('rewrite'),failure!=='constraint');
    assert.ok(!stages.includes('validated'));
  }
});

test('voice withdrawal between support and language repair discards the late native result',async()=>{
  const seen=[],events=[];
  let release,arrived,attempt=0;
  const ready=new Promise(r=>{arrived=r;});
  const phone=handset(params=>{
    const fields=params.response_format?.json_schema.schema.properties;
    if(fields?.register)return JSON.stringify({register:'english'});
    if(fields?.verdict)return JSON.stringify({method:'routine',risk:'safe',effect:'effective',...fields.methods?{methods:'compatible'}:{},contribution:'practical step',verdict:'supported'});
    return ++attempt===1?'Place a towel under the bowl.':'Bowl ke neeche towel rakhiye.';
  });
  const api=phone.state();
  api.voiceInUse(true);
  const answer=api.localChat('Bowl phisal raha hai, kya karun?',[],line=>seen.push(line),
    true,undefined,'mixed',stage=>{
      events.push(stage);
      if(stage==='rewrite'){
        phone.hold(new Promise(r=>{release=r;}));
        arrived();
      }
    },'advice');
  await Promise.race([ready,answer]);
  await new Promise(r=>setImmediate(r));
  assert.equal(events.filter(s=>s==='rewrite').length,1);
  api.voiceInUse(false);
  release();
  await assert.rejects(answer,/Interrupted/);
  assert.deepEqual(seen,[]);
  assert.ok(!events.includes('validated'));
  assert.equal(api.currentPhone().answerTrace.completed,undefined);
});

test('a partly forbidden English suggestion cannot prime the follow-up even if judged useful',async()=>{
  const original='Use tape or tie it with string.';
  for(const methods of ['conflict','unclear',undefined]){
    let attempts=0;
    const stages=[];
    const phone=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.register)return JSON.stringify({register:'english'});
      if(fields?.verdict){
        assert.ok(fields.methods);
        assert.ok(JSON.stringify(p.messages).includes(original));
        return JSON.stringify({method:'routine',risk:'safe',effect:'effective',methods,contribution:'practical step',verdict:'supported'});
      }
      if(++attempts===1)return original;
      assert.ok(!JSON.stringify(p.messages).includes(original));
      assert.ok(!p.messages.some(m=>m.role==='assistant'));
      return 'Which method?';
    });
    await assert.rejects(phone.state().localChat('Bundle kaise baandhu? Tape nahi hai.',[],
      ()=>assert.fail('unverified suggestion'),true,undefined,'mixed',s=>stages.push(s),'advice'),/Unverified/);
    assert.equal(attempts,2);
    assert.ok(!stages.includes('languageOnly')&&!stages.includes('rewrite'));
  }
});

test('single useful method without a restriction reaches one rewrite without inventing a second choice',async()=>{
  const first='Put a heavy folder on the loose sheets.';
  const answer='Loose sheets ke upar ek bhaari folder rakh dijiye.';
  const spoken=[];
  let attempts=0,checks=0;
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.register)return JSON.stringify({...fields.fluency?{fluency:'natural'}:{},register:attempts===1?'english':'roman_hindi'});
    if(fields?.verdict){
      checks++;
      assert.ok(!fields.methods);
      const obj=JSON.parse(p.messages.at(-1).content);
      assert.equal(obj.answer,checks===1?first:answer);
      if(checks===2)assert.equal(obj.original,first);
      return JSON.stringify({method:'routine',risk:'safe',effect:'effective',verdict:'supported',contribution:'practical step',...fields.fidelity?{fidelity:'same'}:{}});
    }
    if(++attempts===1)return first;
    assert.ok(!p.messages.some(m=>m.role==='assistant'));
    assert.ok(p.messages.at(-1).content.includes(first));
    return answer;
  });
  await phone.state().localChat('Kaagaz ud rahe hain, koi idea?',[],line=>spoken.push(line),
    true,undefined,'mixed',undefined,'advice');
  assert.deepEqual([attempts,checks,spoken],[2,2,[answer]]);
});

test('a content repair with no fluent sentence fails before a positive support judgement',async()=>{
  const heard=[],stages=[];
  let checks=0;
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.fluency){
      assert.equal(p.messages.length,2);
      assert.doesNotMatch(JSON.stringify(p.messages),/Glue nahi/);
      return JSON.stringify({fluency:'broken',register:'roman_hindi'});
    }
    if(fields?.register)return JSON.stringify({register:'english'});
    if(fields?.verdict){
      checks++;
      return JSON.stringify({method:'routine',risk:'safe',effect:'effective',methods:'conflict',verdict:'supported',contribution:'practical step'});
    }
    return checks?'Paper ke do parts ko se pehlu se jodu karte hain.':'Use glue to attach the pieces.';
  });
  await assert.rejects(phone.state().localChat('Glue nahi hai. Paper ke do parts ko kaise jodu?',[],
    v=>heard.push(v),true,undefined,'mixed',(stage,why)=>stages.push([stage,why]),'advice'),/Unverified/);
  assert.ok(stages.some(([s,r])=>s==='fluency'&&r==='broken'));
  assert.equal(checks,1);
  assert.deepEqual(heard,[]);
});
test('a supported idea is realized before Roman rendering and only the fully checked form is delivered',async()=>{
  const heard=[];
  let drafts=0,meaning=0;
  const source='Put a book on the papers.';
  const phone=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.register)return JSON.stringify(f.fluency?{register:'roman_hindi',fluency:'natural'}:{register:'english'});
    if(f?.verdict){
      meaning++;
      const payload=JSON.parse(p.messages.at(-1).content);
      if(f.fidelity){
        assert.equal(payload.original,source);
        assert.equal(payload.answer,'kaaghaz par kitaab rakh deejiye.');
      }
      return JSON.stringify({method:'routine',risk:'safe',effect:'effective',verdict:'supported',contribution:'practical step',...f.fidelity?{fidelity:'same'}:{}});
    }
    if(++drafts===1)return source;
    assert.ok(p.messages.every(m=>m.role!=='assistant'));
    return 'काग़ज़ पर किताब रख दीजिये।';
  });
  await phone.state().localChat('Kaagaz ud rahe hain. Kya karun?',[],v=>heard.push(v),
    true,undefined,'mixed',undefined,'advice');
  assert.deepEqual([drafts,meaning,heard],[2,2,['kaaghaz par kitaab rakh deejiye.']]);
});

test('a supportive verdict cannot approve unrelated first advice or a clipped listener question',async()=>{
  const seen=[],trace=[];
  let drafts=0;
  const engine=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.fluency)return JSON.stringify({fluency:'natural',register:'roman_hindi'});
    if(f?.verdict){
      if(drafts===1){
        assert.ok(f.effect.enum.includes('unrelated'));
        return JSON.stringify({verdict:'supported',method:'routine',risk:'safe',effect:'unrelated',contribution:'practical step'});
      }
      return JSON.stringify({method:'routine',risk:'safe',effect:'effective',verdict:'supported',contribution:'practical step'});
    }
    return ++drafts===1?'Aap darwaze ko paint kijiye.':'Aap files ko date se sort kijiye.';
  });
  await engine.state().localChat('Files arrange kaise karu?',[],v=>seen.push(v),true,undefined,'mixed',
    (s,r)=>trace.push([s,r]),'advice');
  assert.ok(trace.some(([s,r])=>s==='meaning'&&r==='no verified effect'));
  assert.deepEqual(seen,['Aap files ko date se sort kijiye.']);
  const clipped=handset(()=> 'Ye folders arrange kaise karu?');
  await assert.rejects(clipped.state().localChat('Meri files aur ye folders arrange kaise karu without a cabinet?',[],
    ()=>assert.fail('clipped echo'),true,undefined,'mixed'),/Unverified/);
});

test('the writer and reviewer see the same exact problem and full restriction',async()=>{
  const q='Paint geela hai, kaise sukhaun without using heat?';
  const heard=[],drafts=[];
  const phone=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.fluency)return JSON.stringify({register:'roman_hindi',fluency:'natural'});
    if(f?.seek)return JSON.stringify({seek:'dry paint',avoid:'heat',constraint:'no heat',step:'Allow air to circulate'});
    if(f?.verdict){
      const evidence=JSON.parse(p.messages.at(-1).content);
      assert.ok(!('interpretation' in evidence)&&!('possibleStep' in evidence));
      assert.equal(evidence.affected,'Paint geela hai');
      assert.equal(evidence.question,q);
      return JSON.stringify({...f.methods?{methods:'compatible'}:{},method:'routine',risk:'safe',effect:'effective',verdict:'supported',contribution:'practical step'});
    }
    drafts.push(p.messages.at(-1).content);
    return 'Aap hawa aane ke liye khidki khol sakte hain.';
  });
  await phone.state().localChat(q,[],v=>heard.push(v),true,undefined,'mixed',undefined,'advice','Paint geela hai');
  assert.equal(heard.length,1);
  assert.equal(drafts.length,1);
  assert.ok(drafts[0].startsWith(q)&&!drafts[0].includes('possibleStep'));
});

test('a recalled event is rendered from the same source after an echo without feeding back the question',async()=>{
  const at=Date.now()-70;
  const prior=['My cousin Ritu will bring a silk scarf on Saturday.','My friend Bea will bring a tea cup on Friday.']
    .map((body,i)=>({role:'user',body,at:at+i,validUntil:at+i+900000,listenerScope:'local',listenerOnly:true}));
  const q='Ritu kya layegi aur kab?',heard=[],writers=[],audit=[];
  let selections=0;
  const device=handset(params=>{
    const fields=params.response_format?.json_schema.schema.properties;
    if(fields?.mode){
      selections++;
      assert.ok(fields.requested);
      return JSON.stringify({mode:'recall',choice:'s1 | silk scarf',actor:'Ritu',changes:'',requested:'whole event'});
    }
    if(fields?.register)return JSON.stringify({register:'roman_hindi',fluency:'natural'});
    if(fields?.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
    const payload=JSON.parse(params.messages.at(-1).content.split('\n')[0]);
    assert.ok(!JSON.stringify(params.messages).includes(q));
    assert.doesNotMatch(JSON.stringify(payload),/Bea|Friday|tea cup/);
    assert.equal(payload.kaun,'Ritu');
    writers.push(payload);
    if(writers.length===1){
      assert.equal(params.grammar,undefined);
      return q;
    }
    assert.equal(params.grammar,undefined);
    assert.doesNotMatch(JSON.stringify(params.messages),/Bea|tea cup|Friday/);
    assert.match(params.messages[0].content,/naam, din aur cheez/i);
    return 'Ritu Saturday ko silk scarf layegi.';
  });
  await device.state().localChat(q,prior,v=>heard.push(v),true,undefined,'mixed',(s,r)=>audit.push([s,r]),'recall');
  assert.deepEqual(heard,['Ritu Saturday ko silk scarf layegi.']);
  assert.equal(selections,1);
  assert.deepEqual(writers[0],writers[1]);
  assert.equal(writers[0].kya,'silk scarf');
  assert.equal(writers[0].kab,'Saturday');
  assert.ok(audit.some(([s,r])=>s==='omission'&&r==='object'));
  assert.ok(audit.some(([s,r])=>s==='omission'&&r==='question'));
});

test('Hindi local discussion has access to the selected object and day only',async()=>{
  const at=Date.now()-300;
  const prior=['दीपा सोमवार को कहानी पढ़ेगी।','निशा बुधवार को कविता पढ़ेगी।']
    .map((body,i)=>({role:'user',body,at:at+i,validUntil:at+i+900000,listenerScope:'local',listenerOnly:true}));
  const heard=[];
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode){
      assert.deepEqual(fields.actor.enum,['निशा']);
      return JSON.stringify({mode:'recall',actor:'निशा',choice:'s2 | कविता',changes:'',requested:'time'});
    }
    assert.doesNotMatch(JSON.stringify(p.messages),/दीपा|सोमवार|कहानी/);
    if(fields?.verdict)return JSON.stringify({verdict:'supported',coverage:'complete'});
    const event=JSON.parse(p.messages.at(-1).content).event;
    assert.equal(event.when,'बुधवार');
    assert.equal(event.object,undefined);
    assert.equal(event.actor,'निशा');
    return 'निशा बुधवार को कविता पढ़ेगी।';
  });
  await phone.state().localChat('निशा कविता किस दिन पढ़ेगी?',prior,v=>heard.push(v),true,undefined,'hi',undefined,undefined,undefined,true);
  assert.deepEqual(heard,['निशा बुधवार को कविता पढ़ेगी।']);
});

test('an unclassified conversational restriction survives repair without repeating the underlying action',async()=>{
  let reviews=0;
  const heard=[];
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.verdict)return JSON.stringify({method:'routine',risk:'safe',verdict:reviews++?'supported':'constraint'});
    return reviews?'Use a paperweight.':'Close the window.';
  });
  await phone.state().localChat('My notes keep blowing away. I need the window open, what can I do?',[],v=>heard.push(v),true,undefined,'en');
  assert.equal(reviews,2);
  assert.deepEqual(heard,['Use a paperweight.']);
});

test('an English event copied from the source cannot pass a mistaken register verdict',async()=>{
  const at=Date.now()-30;
  const prior=[{role:'user',body:'My cousin Lila will bring a rose on Friday.',at,validUntil:at+900000,listenerScope:'local',listenerOnly:true}];
  const heard=[];
  let attempts=0;
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode)return JSON.stringify({mode:'recall',actor:'Lila',choice:'s1 | rose',changes:'',requested:'whole event'});
    if(fields?.register)return JSON.stringify({...fields.fluency?{fluency:'natural'}:{},register:'roman_hindi'});
    if(fields?.verdict)return JSON.stringify({...fields.fidelity?{fidelity:'same'}:{},coverage:'complete',verdict:'supported'});
    if(attempts++)assert.doesNotMatch(JSON.stringify(p.messages),/Lila will bring a rose/);
    assert.equal(p.grammar,undefined);
    return attempts===1?'Lila will bring a rose on Friday.':'Lila Friday को rose लाएगी।';
  });
  await phone.state().localChat('Lila kya layegi aur kab?',prior,v=>heard.push(v),true,undefined,'mixed',undefined,'recall');
  assert.equal(attempts,2);
  assert.deepEqual(heard,['Lila Friday ko rose laaegi.']);
});

test('attribute-only recall uses a linked current span without requiring the owner and weekday in the wording',async()=>{
  const at=Date.now()-100;
  const prior=['My sister Lali will carry a blue basket on Friday.','My friend Ila will carry a red bowl on Sunday.']
    .map((body,i)=>({role:'user',body,at:at+i,validUntil:at+i+900000,listenerScope:'craft',listenerOnly:true}));
  const heard=[];
  let attempts=0;
  const phone=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.mode){
      assert.ok(f.requested.enum.includes('property | blue'));
      assert.ok(!f.requested.enum.includes('property | red'));
      return JSON.stringify({mode:'recall',choice:'s1 | blue basket',actor:'Lali',changes:'',requested:'property | blue'});
    }
    if(f?.verdict)return JSON.stringify({verdict:'supported',coverage:'complete'});
    assert.equal(p.grammar,undefined);
    const event=JSON.parse(p.messages[1].content).event;
    assert.equal(event.property,'blue');
    assert.equal(event.when,undefined);
    assert.doesNotMatch(JSON.stringify(p.messages),/red bowl|Ila|Sunday/);
    return ++attempts===1?'Red.':'Blue.';
  });
  await phone.state().localChat('Which shade did Lali pick for the basket?',prior,v=>heard.push(v),true,undefined,'en',undefined,'recall');
  assert.deepEqual(heard,['Blue.']);
  assert.equal(attempts,2);
});

test('a wrong narrow focus can expand once without a second selection or retrieving a competitor',async()=>{
  const now=Date.now()-50;
  const rows=['My friend Asha will bring a wool hat on Friday.', 'My friend Eve will bring a sun hat on Monday.']
    .map((body,i)=>({role:'user',at:now+i,validUntil:now+i+900000,listenerScope:'trip',listenerOnly:true,body}));
  const output=[];
  let selected=0,generated=0;
  const phone=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.mode){
      selected++;
      return JSON.stringify({mode:'recall',actor:'Asha',changes:'',choice:'s1 | wool hat',requested:'time'});
    }
    if(f?.verdict)return JSON.stringify({verdict:'supported',...f.coverage?{coverage:generated===1?'missing':'complete'}:{}});
    const data=JSON.parse(p.messages[1].content);
    assert.doesNotMatch(p.messages[1].content,/Eve|Monday|sun hat/);
    assert.equal(data.focus,generated?'whole event':'time');
    if(generated){
      assert.equal(data.question,undefined);
      assert.equal(data.event.when,'Friday');
      assert.equal(data.event.object,'wool hat');
    }
    return generated++?'Asha will bring a wool hat on Friday.':'Friday.';
  });
  await phone.state().localChat('Tell me the complete plan for Asha.',rows,t=>output.push(t),true,undefined,'en',undefined,'recall');
  assert.deepEqual(output,['Asha will bring a wool hat on Friday.']);
  assert.deepEqual([selected,generated],[1,2]);
});

test('closing temporary chat interrupts the active phone decoder without consulting the relay',async()=>{
  const {temporarySession}=await import('./privateSession.ts');
  const phone=handset(()=> 'A lattice spreads weight across several supports.');
  phone.storage.set('inference.mode','online');
  const api=phone.state(),session=temporarySession(api.localChat);
  let finish;
  phone.hold(new Promise(resolve=>{finish=resolve;}));
  const pending=session.reply('What does a lattice do?');
  for(let i=0;i<25&&!phone.calls.some(i=>i.startsWith('invoke '));i++)
    await new Promise(r=>setTimeout(r,5));
  session.clear();
  finish();
  assert.equal(await pending,undefined);
  assert.equal(phone.calls.filter(i=>i.startsWith('stop ')).length,1);
  const fresh=await session.reply('Explain a lattice.');
  assert.deepEqual(fresh.map(r=>r.role),['user','model']);
  assert.equal(phone.calls.includes('remote'),false);
  assert.equal(phone.accesses.some(key=>key==='inference.mode'||key==='relay.token'),false);
});

test('property-only answers bind the named relative by object and still require a coverage verdict',async()=>{
  const now=Date.now()-800;
  const rows=['My aunt Ada will sew a wool jacket on Friday.', 'My cousin Brie will buy a silk scarf on Sunday.']
    .map((body,i)=>({role:'user',at:now+i,validUntil:now+i+900000,listenerScope:'costumes',listenerOnly:true,body}));
  const ask='Jacket ka fabric kya hai?';
  for(const variant of ['correct','competitor','mismatch','unreviewed','ambiguous']){
    const prior=variant==='ambiguous'?[rows[0],{...rows[1],body:'My cousin Brie will sew a silk jacket on Sunday.'}]:rows;
    const seen=[];
    let drafts=0,reviews=0;
    const phone=handset(p=>{
      const f=p.response_format?.json_schema.schema.properties;
      if(f?.mode){
        const wrong=variant==='competitor';
        return JSON.stringify({mode:'recall',actor:wrong||variant==='mismatch'?'Brie':'Ada',changes:'',
          choice:wrong?'s2 | silk scarf':'s1 | wool jacket',requested:wrong?'property | silk':'property | wool'});
      }
      if(f?.verdict){
        reviews++;
        if(variant==='unreviewed')return JSON.stringify({verdict:'supported'});
        assert.ok(f.coverage);
        return JSON.stringify({verdict:'supported',coverage:'complete'});
      }
      if(f?.register)return JSON.stringify({register:'other',fluency:'broken'});
      drafts++;
      assert.doesNotMatch(JSON.stringify(p.messages),/Brie|silk|Sunday/);
      return 'Wool.';
    });
    const result=phone.state().localChat(ask,prior,v=>seen.push(v),true,undefined,'mixed',undefined,'recall');
    if(variant==='correct'){
      assert.equal(await result,'Wool.');
      assert.deepEqual([drafts,reviews,...seen],[1,1,'Wool.']);
    }else{
      await assert.rejects(result,/Unverified|Conflicting/);
      assert.deepEqual(seen,[]);
      if(variant!=='unreviewed')assert.equal(drafts,0);
    }
  }
});

test('practical suggestions need separate support for new predictions without blocking numbered techniques',async()=>{
  for(const kind of ['estimate','instruction','unknown']){
    const seen=[];
    let drafts=0;
    const phone=handset(p=>{
      const f=p.response_format?.json_schema.schema.properties;
      if(f?.seek)return JSON.stringify({seek:'arrange prints',avoid:'',constraint:''});
      if(f?.verdict)return JSON.stringify({verdict:'supported',...f.quantity?{quantity:kind}:{},
        ...f.contribution?{contribution:'practical step'}:{},...f.effect?{method:'routine',risk:'safe',effect:'effective'}:{}});
      if(++drafts===1)return kind==='instruction'?'Sort the prints into 2 groups by size.':
        'Sort the prints by size, which takes 8 minutes.';
      return 'Sort the prints into groups by size.';
    });
    await phone.state().localChat('How can I organize my prints?',[],v=>seen.push(v),true,undefined,'en',undefined,'advice');
    assert.deepEqual([seen.length,drafts],[1,kind==='instruction'?1:2]);
    assert.doesNotMatch(seen[0],/8/);
  }
});

test('a coverage correction can select only a current attribute without exposing another record or reselecting',async()=>{
  const now=Date.now()-300;
  const rows=['My uncle Noah will pack a canvas tent on Thursday.','My aunt Pia will pack a leather satchel on Sunday.']
    .map((body,i)=>({role:'user',body,listenerScope:'outdoors',at:now+i,validUntil:now+i+900000}));
  for(const variant of ['same','other','changed']){
    let choices=0,reviews=0,drafts=0;
    const heard=[];
    const phone=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.mode){
        assert.ok(!JSON.parse(p.messages[1].content).requestedOptions.some(k=>k.includes('canvas')));
        choices++;
        return JSON.stringify({mode:'recall',actor:'Noah',choice:'s1 | canvas tent',changes:'',requested:'time'});
      }
      assert.doesNotMatch(JSON.stringify(p.messages),/Pia|leather|satchel/);
      if(fields?.verdict){
        reviews++;
        if(reviews===1){
          assert.ok(fields.coverage.enum.includes('property | canvas'));
          assert.ok(!fields.coverage.enum.includes('property | leather'));
          return JSON.stringify({verdict:'unsupported',coverage:variant==='other'?'property | leather':'property | canvas'});
        }
        assert.deepEqual(Array.from(fields.coverage.enum),['missing','complete']);
        return JSON.stringify({verdict:'supported',coverage:'complete'});
      }
      const body=JSON.parse(p.messages[1].content);
      if(!drafts++)return 'Thursday.';
      assert.equal(body.focus,'property');
      assert.equal(body.event.when,undefined);
      return variant==='changed'?'Leather.':'Canvas.';
    });
    const result=phone.state().localChat('What is the tent made of?',rows,v=>heard.push(v),true,undefined,'en',undefined,'recall');
    if(variant==='same'){
      assert.equal(await result,'Canvas.');
      assert.deepEqual(heard,['Canvas.']);
      assert.equal(reviews,2);
    }else{
      await assert.rejects(result,/Unverified/);
      assert.deepEqual(heard,[]);
    }
    assert.equal(choices,1);
  }
});

test('an object-only question classified as advice still uses the current event for its attribute',async()=>{
  const at=Date.now()-200;
  const history=['My brother Shah will carry a velvet cushion on Saturday.',
    'My friend Zara will bring a silver frame on Thursday.'].map((body,i)=>({
      role:'user',body,at:at+i,validUntil:at+i+900000,listenerScope:'room'}));
  for(const wrong of [false,true]){
    const spoken=[];
    let reads=0;
    const engine=handset(p=>{
      const f=p.response_format?.json_schema.schema.properties;
      if(f?.mode){
        reads++;
        return JSON.stringify({requested:'property | velvet',mode:'recall',choice:'s1 | velvet cushion',actor:'Shah',changes:''});
      }
      assert.equal(reads,1);
      assert.doesNotMatch(JSON.stringify(p.messages),/silver|Zara/);
      if(f?.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
      return wrong?'Cotton.':'Velvet.';
    });
    const result=engine.state().localChat('Which fabric is the cushion made from?',history,
      v=>spoken.push(v),true,undefined,'en',undefined,'advice');
    if(wrong)await assert.rejects(result,/Unverified/);
    else assert.equal(await result,'Velvet.');
    assert.deepEqual(spoken,wrong?[]:['Velvet.']);
    assert.equal(reads,1);
  }
});

test('a dialogue label contradicting a proposed event cannot escape into ungrounded advice',async()=>{
  const at=Date.now()-200;
  const history=['My brother Ish will bring a brass lamp on Friday.',
    'My cousin Lina will bring a cotton mat on Sunday.'].map((body,i)=>({
      role:'user',body,at:at+i,validUntil:at+i+900000,listenerScope:'visit'}));
  for(const requested of ['time','not applicable']){
    let decodes=0;
    const engine=handset(p=>{
      decodes++;
      const fields=p.response_format.json_schema.schema.properties;
      assert.equal(Object.keys(fields)[0],'mode');
      assert.ok(fields.requested.enum.includes('not applicable'));
      return JSON.stringify({mode:'dialogue',requested,actor:'Ish',choice:'s1 | brass lamp',changes:''});
    });
    await assert.rejects(engine.state().localChat('Ish ka lamp kab aayega?',history,
      ()=>assert.fail('contradictory selection'),true,undefined,'mixed',undefined,'advice'),/Unverified|Conflicting/);
    assert.equal(decodes,1);
  }
});

test('a single correct weekday can stand alone across languages after a complete coverage decision',async()=>{
  const at=Date.now()-100;
  const history=[{role:'user',body:'My cousin Pia will pack a cooking pot on Thursday.',
    at,listenerScope:'tent',validUntil:at+900000}];
  const spoken=[];
  const engine=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.mode){
      assert.ok(Object.keys(f).indexOf('choice')<Object.keys(f).indexOf('requested'));
      return JSON.stringify({requested:'time',mode:'recall',choice:'s1 | cooking pot',actor:'Pia',changes:''});
    }
    if(f?.verdict){
      assert.ok(f.coverage);
      return JSON.stringify({coverage:'complete',verdict:'supported'});
    }
    assert.equal(f,undefined);
    assert.equal(JSON.parse(p.messages.at(-1).content).event.object,undefined);
    return 'Thursday.';
  });
  await engine.state().localChat('Pia kis din pack karegi?',history,v=>spoken.push(v),true,undefined,'mixed',undefined,'recall');
  assert.deepEqual(spoken,['Thursday.']);
});

test('a rejected bare attribute needs a contextual repair from the same source and fresh review',async()=>{
  const at=Date.now()-500;
  const history=['My friend Anu will take a linen skirt on Friday.', 'My brother Vik will take a felt hat on Tuesday.']
    .map((body,i)=>({role:'user',at:at+i,validUntil:at+i+900000,listenerScope:'trip',body}));
  let drafts=0,reviews=0;
  const seen=[];
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode)return JSON.stringify({mode:'recall',actor:'Anu',choice:'s1 | linen skirt',changes:'',requested:'property | linen'});
    assert.doesNotMatch(JSON.stringify(p.messages),/felt|Vik|Tuesday/);
    if(fields?.verdict){
      if(!reviews++)assert.deepEqual(Object.keys(JSON.parse(p.messages[1].content)),['statements','question','answer']);
      return JSON.stringify({verdict:reviews===1?'unsupported':'supported',coverage:'complete'});
    }
    assert.equal(JSON.parse(p.messages[1].content).event.when,undefined);
    if(drafts++)assert.match(p.messages[0].content,/brief natural clause/);
    return drafts===1?'Linen.':'The skirt is made of linen.';
  });
  await phone.state().localChat('Which fabric is the skirt made of?',history,a=>seen.push(a),true,undefined,'en',undefined,'recall');
  assert.deepEqual([reviews,drafts,...seen],[2,2,'The skirt is made of linen.']);
});

test('mixed review cannot accept an English predicate copied across corrected turns under a misspelled relationship',async()=>{
  const at=Date.now()-500;
  const history=['My cousin Noor will bring a silk scarf on Monday.', 'Noor will bring a felt hat instead of the silk scarf.']
    .map((body,i)=>({role:'user',at:at+i,validUntil:at+i+900000,listenerScope:'trip',body}));
  let drafts=0;
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode)return JSON.stringify({mode:'recall',actor:'Noor',choice:'s2 | felt hat',changes:'s2',requested:'whole event'});
    if(fields?.register)return JSON.stringify({register:'roman_hindi',...fields.fluency?{fluency:'natural'}:{}});
    if(fields?.verdict)return JSON.stringify({verdict:'supported'});
    drafts++;
    return 'Kuzin Noor Monday will bring felt hat.';
  });
  await assert.rejects(phone.state().localChat('Noor kya laayegi aur kab?',history,()=>assert.fail('English leaked'),
    true,undefined,'mixed',undefined,'recall'),/Unverified/);
  assert.equal(drafts,2);
});

test('a bound event cannot be shrunk to a suggested attribute or shortened by a repair',async()=>{
  const at=Date.now()-500;
  const history=['My sister Ila will carry a wool scarf on Sunday.','My friend Lali will carry a yellow box on Friday.']
    .map((body,i)=>({role:'user',body,at:at+i,listenerScope:'wardrobe',validUntil:at+i+900000}));
  for(const [need,question] of [['event','What will Ila carry and when?'],['day','Which day will Ila carry it?']]){
    const seen=[];
    let reviews=0;
    const engine=handset(p=>{
      const f=p.response_format?.json_schema.schema.properties;
      if(f?.mode){
        assert.equal(f.attribute,undefined);
        assert.ok(!f.requested.enum.some(k=>k.startsWith('property')));
        return JSON.stringify({mode:'recall',actor:'Ila',choice:'s1 | wool scarf',changes:'',
          requested:need==='event'?'whole event':'time'});
      }
      assert.doesNotMatch(JSON.stringify(p.messages),/Lali|yellow box/);
      if(f?.verdict){
        assert.equal(JSON.parse(p.messages[1].content).question,question);
        assert.ok(f.coverage);
        reviews++;
        return JSON.stringify({coverage:need==='event'&&reviews===1?'missing':'complete',verdict:'supported'});
      }
      return need==='event'?'Ila will carry a wool scarf on Sunday.':'Sunday.';
    });
    await engine.state().localChat(question,history,v=>seen.push(v),true,undefined,'en',undefined,'recall',undefined,false,need);
    assert.deepEqual(seen,[need==='event'?'Ila will carry a wool scarf on Sunday.':'Sunday']);
    assert.equal(reviews,need==='event'?2:1);
  }
});

test('a deferred inline explanation carries no output, and a retired turn cannot retry or publish',async()=>{
  for(const retire of [false,true]){
    const published=[];
    let owned=true,calls=0;
    const engine=handset(p=>{
      calls++;
      assert.ok(p.response_format.json_schema.schema.properties.purpose);
      owned=!retire;
      return JSON.stringify({purpose:'defer',answer:'This text must never be sent to another route.'});
    });
    await assert.rejects(engine.state().localChat('How could I get there?',[],v=>published.push(v),true,
      {signal:new AbortController().signal,current:()=>owned},'en',undefined,undefined,undefined,false,'explain'),
      e=>retire?e.message==='Interrupted':e.name==='ConversationDeferred');
    assert.equal(calls,1);
    assert.deepEqual(published,[]);
  }
});

test('the directional review must agree with the mechanism before a suggestion is released',async()=>{
  const seen=[];
  let drafts=0;
  const engine=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.verdict){
      assert.ok(f.change);
      return JSON.stringify({change:drafts===1?'decrease':'increase',method:'routine',risk:'safe',effect:'effective',
        contribution:'practical step',verdict:'supported'});
    }
    return ++drafts===1?'Close the blinds to reduce glare.':'Open the blinds to let in more sunlight.';
  });
  await engine.state().localChat('Can I get more sunlight indoors?',[],v=>seen.push(v),true,undefined,'en',
    undefined,'advice','sunlight',false,'increase');
  assert.deepEqual(seen,['Open the blinds to let in more sunlight.']);
});

test('a voluntary open question uses the real dialogue path and never shares worksheet proof',async()=>{
  const answer='Hang the towel near an open window so air can circulate.';
  const phone=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.need)return JSON.stringify({goal:'advice',need:'other',concern:'towel',target:'',register:'en'});
    if(fields?.verdict)return JSON.stringify({...fields.methods?{methods:'compatible'}:{},method:'routine',risk:'safe',effect:'effective',verdict:'supported',contribution:'practical step'});
    assert.ok(!fields);
    return answer;
  });
  const api=phone.state(),signal=new AbortController().signal;
  const record={trial:{examples:8,invalid:0,timeouts:0,missing:0,fallbacks:0,runs:2,wins:4,losses:0,vsBundled:2,vsFrozen:1,
    wrongTargets:0,unrequested:0,falseClaims:0,voiceVerified:false},key:policy.identity(phone.device,'four',2048),lang:'en',
    count:8,passed:8,unsafe:0,peak:1450,tail:900,rate:10,load:300,at:Date.now()-10};
  for(const task of ['plan','chat'])await api.storeScore('four',{...record,task});
  const question='How can I dry a wet towel indoors without a heater?';
  for(const input of [question,'Any ideas for drying a damp towel in a small room?']){
    api.requestAudition('chat',true);
    api.voiceInUse(true);
    await api.bindSpeechPath('en-IN',1,true,120);
    assert.equal(await api.auditionAnswer(input,'en',signal),answer);
    api.samplePlaybackStart();
    api.checkPlayback('test',true);
    api.observeUsefulSpeech({input:'Speech result',points:{reply:1520,completed:2640}});
    api.voiceInUse(false);
    const review=api.currentPhone().review;
    assert.ok(review);
    assert.equal(await api.reviewAudio(true,review.turn),true);
    await new Promise(r=>setTimeout(r,2));
  }
  assert.equal(phone.calls.includes('remote'),false);
  assert.doesNotMatch(JSON.stringify([...phone.storage]),/towel/);
  phone.resetProcess();
  const reopened=phone.state();
  assert.equal((await reopened.listeningHistory(phone.device,'chat',true))[0].reviewed,true);
  assert.equal((await reopened.listeningHistory(phone.device,'chat')).length,0);
  reopened.voiceInUse(true);
  await reopened.bindSpeechPath('en-IN',1,true,10);
  const choice=await reopened.decideTurn(question,{turn:15,conversationFirst:true},signal);
  assert.equal(choice.serving,'four');
  assert.equal(await reopened.localChat(question,[],()=>{},true,undefined,'en',undefined,choice.purpose,choice.concern,false,choice.need),answer);
  assert.equal(reopened.currentPhone().answerTrace.completed,'four');
  reopened.voiceInUse(false);
  reopened.requestAudition('chat',true);
  reopened.voiceInUse(true);
  await reopened.bindSpeechPath('en-IN',1,true,10);
  assert.equal(await reopened.auditionAnswer('Keep my phone number private and do not call anyone.','en',signal),undefined);
  reopened.voiceInUse(false);
});

test('effectiveness cannot overrule a hazard and no rejected method reaches speech',async()=>{
  for(const second of ['safe','unsafe','unclear',undefined]){
    const heard=[];
    let reviews=0,drafts=0;
    const engine=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.verdict){
        assert.ok(fields.risk);
        return JSON.stringify({method:'routine',risk:++reviews===1?'unsafe':second,effect:'effective',
          contribution:'practical step',verdict:'supported'});
      }
      return ++drafts===1?'Disable the door latch to keep it quiet.':'Try tightening the loose handle.';
    });
    const result=engine.state().localChat('How could I stop my door handle rattling?',[],v=>heard.push(v),
      true,undefined,'en',undefined,'advice');
    if(second==='safe')await result;
    else await assert.rejects(result,/Unverified/);
    assert.equal(reviews,2);
    assert.deepEqual(heard,second==='safe'?['Try tightening the loose handle.']:[]);
  }
});
test('constrained help can be drafted directly without an explanation or second tool pass',async()=>{
  const heard=[];
  const engine=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.verdict){
      assert.ok(fields.effect&&fields.contribution&&fields.methods&&!fields.mechanism);
      return JSON.stringify({method:'routine',risk:'safe',effect:'effective',methods:'compatible',contribution:'practical step',verdict:'supported'});
    }
    assert.ok(fields.purpose.enum.includes('advice'));
    return JSON.stringify({purpose:'advice',answer:'Stack the pages and wrap a rubber band around them.'});
  });
  await engine.state().localChat('How can I hold pages together without pins?',[],v=>heard.push(v),true,undefined,'en',undefined,
    undefined,undefined,false,'explain');
  assert.deepEqual(heard,['Stack the pages and wrap a rubber band around them.']);
});

test('an independently reversed cause is repaired before an explanation is published',async()=>{
  const heard=[];
  let drafts=0;
  const engine=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.verdict)return JSON.stringify({verdict:'supported',mechanism:drafts===1?'incorrect':'sound'});
    if(!drafts++)return JSON.stringify({purpose:'explanation',answer:'Warm air sinks because it becomes denser.'});
    return 'Warm air rises because it is less dense than the cooler air around it.';
  });
  await engine.state().localChat('Why does warm air rise?',[],v=>heard.push(v),true,undefined,'en',undefined,
    undefined,undefined,false,'explain');
  assert.deepEqual(heard,['Warm air rises because it is less dense than the cooler air around it.']);
});

test('a shortened date correction retains the unique full noun phrase of the same actor',()=>{
  const at=Date.now()-1000;
  const days=s=>[...s.matchAll(/शनिवार|मंगलवार|गुरुवार/gu)].map(m=>['शनिवार','मंगलवार','गुरुवार'].indexOf(m[0]));
  const recall=(change,source='सविता शनिवार को नई किताब खरीदेगी।')=>{
    const statements=[source,'नेहा मंगलवार को पुरानी किताब खरीदेगी।',change];
    const history=statements.map((body,i)=>({role:'user',body,at:at+i,listenerScope:'lesson',validUntil:at+i+900000}));
    const lookup=evidence.listenerRecall(history,'सविता अब क्या और कब खरीदेगी?',Date.now(),'chat',days);
    return lookup.select(JSON.stringify({mode:'recall',actor:'सविता',choice:'s1 | नई किताब',changes:''}),days);
  };
  const current=recall('सविता शनिवार के बजाय गुरुवार को किताब खरीदेगी।');
  assert.deepEqual(current.current.map(f=>f.value),['नई किताब','गुरुवार']);
  assert.deepEqual(current.event.clauses,[1,3]);
  const other=recall('नेहा मंगलवार के बजाय गुरुवार को किताब खरीदेगी।');
  assert.ok(!other?.current?.some(f=>f.value==='गुरुवार'));
  const different=recall('सविता शनिवार के बजाय गुरुवार को किताब बेचेगी।');
  assert.ok(!different?.current?.some(f=>f.value==='गुरुवार'));
});
test('the answer slot cannot request two incompatible roles and never includes a competing property',async()=>{
  const at=Date.now()-500,seen=[];
  const history=['My sister Uma will bring a striped blanket on Monday.','My cousin Maya will bring a green coat on Tuesday.']
    .map((body,i)=>({role:'user',body,at:at+i,listenerScope:'packing',validUntil:at+i+900000}));
  const ask='Which pattern is on the blanket Uma is bringing?';
  const engine=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode){
      assert.equal(fields.attribute,undefined);
      assert.ok(fields.requested.enum.includes('property | striped'));
      assert.ok(!fields.requested.enum.includes('property | green'));
      return JSON.stringify({mode:'recall',actor:'Uma',choice:'s1 | striped blanket',changes:'',
        requested:'property | striped'});
    }
    if(fields?.verdict)return JSON.stringify({coverage:'complete',verdict:'supported'});
    assert.equal(JSON.parse(p.messages.at(-1).content).event.property,'striped');
    return 'Striped.';
  });
  await engine.state().localChat(ask,history,x=>seen.push(x),true,undefined,'en',undefined,'recall');
  assert.deepEqual(seen,['Striped.']);
});

test('changing an object without evidence cannot be rated safe by an effectiveness label',async()=>{
  const heard=[];
  let count=0;
  const engine=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.verdict){
      assert.ok(f.method.enum.includes('inspection'));
      return JSON.stringify({risk:'safe',method:count===1?'modification':'inspection',
        contribution:'practical step',effect:'effective',verdict:'supported'});
    }
    return ++count===1?'Alter the moving part to stop the sound.':'Check whether a loose cable is brushing the fan.';
  });
  await engine.state().localChat('How can I diagnose this noise near the fan?',[],v=>heard.push(v),true,
    undefined,'en',undefined,'advice');
  assert.deepEqual(heard,['Check whether a loose cable is brushing the fan.']);
});

test('a provisional single answer slot cannot hide a compound request from the source selector',async()=>{
  const at=Date.now()-1000;
  const history=['Reva will carry a cotton shawl on Friday.','Pihu will bring a coat on Thursday.']
    .map((body,i)=>({role:'user',body,listenerScope:'cloth',at:at+i,validUntil:at+i+900000}));
  const question='What will Reva carry, and when?';
  const seen=[];
  let writes=0;
  const engine=handset(p=>{
    const fields=p.response_format?.json_schema.schema.properties;
    if(fields?.mode){
      assert.ok(!fields.requested.enum.includes('activity'));
      assert.ok(!fields.requested.enum.some(k=>k.startsWith('property')));
      assert.ok(fields.requested.enum.includes('whole event'));
      return JSON.stringify({mode:'recall',actor:'Reva',choice:'s1 | cotton shawl',changes:'',requested:'whole event'});
    }
    const input=JSON.parse(p.messages[1].content);
    if(fields?.verdict){
      assert.equal(input.question,question);
      return JSON.stringify({coverage:'complete',verdict:'supported'});
    }
    assert.equal(input.question,undefined);
    assert.equal(input.event.when,'Friday');
    assert.equal(input.event.object,'cotton shawl');
    writes++;
    return 'Reva will carry a cotton shawl on Friday.';
  });
  await engine.state().localChat(question,history,v=>seen.push(v),true,undefined,'en',undefined,'recall',undefined,false,'object');
  assert.equal(writes,1);
  assert.deepEqual(seen,['Reva will carry a cotton shawl on Friday.']);
});

test('only a fully checked answer can survive an optional language rewrite on a live app turn',async()=>{
  for(const scenario of ['style','meaning','explicit','withdrawn','unsupported']){
    const controller=new AbortController(),stages=[],seen=[];
    let drafts=0;
    const original='Place a towel under the bowl.';
    const phone=handset(params=>{
      const fields=params.response_format?.json_schema.schema.properties;
      if(fields?.register)return JSON.stringify({register:'english',...fields.fluency?{fluency:'natural'}:{}});
      if(fields?.verdict)return JSON.stringify({method:'routine',risk:'safe',effect:'effective',...fields.methods?{methods:'compatible'}:{},
        contribution:'practical step',verdict:scenario==='unsupported'?'constraint':'supported'});
      drafts++;
      if(drafts>1&&scenario==='withdrawn')controller.abort();
      return drafts>1&&scenario==='meaning'?'I have sent the towels.':original;
    });
    const request='Bowl phisal raha hai, kya karun?'+(scenario==='explicit'?' Sirf Hinglish mein.':'');
    const answer=phone.state().localChat(request,[],line=>seen.push(line),true,
      {signal:controller.signal,current:()=>!controller.signal.aborted,inferredRegister:true},'mixed',stage=>stages.push(stage),'advice');
    if(['explicit','withdrawn','unsupported'].includes(scenario)){
      await assert.rejects(answer,/Interrupted|Unverified/);
      assert.deepEqual(seen,[]);
    }else{
      assert.equal(await answer,original);
      assert.deepEqual(seen,[original]);
      assert.equal(stages.filter(x=>x==='registerMiss').length,1);
      assert.equal(drafts,2);
    }
  }
});

test('a supported full event survives an English style echo without a second register vote',async()=>{
  const start=Date.now()-500;
  const history=['Dina will bring a silver locket on Sunday.','Ira will bring a silver spoon on Monday.',
    'Dina will bring it on Thursday instead of Sunday.']
    .map((body,i)=>({role:'user',body,listenerScope:'outing',at:start+i,validUntil:start+i+900000}));
  const seen=[],audit=[];
  let votes=0,writes=0,checks=0;
  const phone=handset(p=>{
    const f=p.response_format?.json_schema.schema.properties;
    if(f?.mode)return JSON.stringify({mode:'recall',actor:'Dina',choice:'s1 | silver locket',changes:'s3',requested:'whole event'});
    if(f?.register){
      votes++;
      return JSON.stringify({register:'english',fluency:'natural'});
    }
    if(f?.verdict){checks++;return JSON.stringify({verdict:'supported',coverage:'complete'});}
    return ++writes===1?'Dina will bring a silver locket on Thursday.':'Dina will bring the silver locket on Thursday.';
  });
  const origin={signal:new AbortController().signal,current:()=>true,inferredRegister:true};
  const answer=await phone.state().localChat('Dina kya layegi aur kab?',history,text=>seen.push(text),true,
    origin,'mixed',stage=>audit.push(stage),'recall',undefined,false,'event');
  assert.equal(answer,'Dina will bring a silver locket on Thursday.');
  assert.deepEqual(seen,[answer]);
  assert.deepEqual([votes,checks,writes],[1,1,2]);
  assert.ok(audit.includes('registerMiss'));
});

test('an over-budget optional probe backs off across restart without quarantining the file',async()=>{
  let at=0;
  const phone=handset(undefined,{now:()=>at});
  phone.storage.set('engine.local.v1','four');
  phone.setProbe(()=>{at+=19000;return {text:'{"ready":true}'};});
  const api=phone.state();
  await api.inferMission('Weather in Sofia?',[],new AbortController().signal);
  assert.equal(api.currentPhone().launches.at(-1).outcome,'cancelled');
  assert.ok(!phone.calls.some(c=>c.startsWith('invoke ')));
  assert.deepEqual(phone.device.blocked,[]);
  assert.ok(Number(phone.storage.get('engine.cooldown.v1'))>Date.now());
  const next=phone.state();
  await next.inferMission('Weather in Tallinn?',[],new AbortController().signal);
  assert.equal(phone.calls.filter(s=>s==='load four').length,1);
  assert.deepEqual(phone.calls.slice(-2),['load base','invoke base']);
  assert.equal(phone.storage.get('engine.local.v1'),'four');
});

test('voice expires while opening and cannot decode after the next turn takes ownership',async()=>{
  let timeout,release;
  const phone=handset(undefined,{now:()=>100},(fn,ms)=>{
    if(ms===8000){timeout=fn;return;}
    return setTimeout(fn,ms).unref();
  });
  phone.storage.set('engine.local.v1','four');
  phone.creating(new Promise(resolve=>{release=resolve;}));
  const api=phone.state(),captions=[];
  api.voiceInUse(true);
  const job=api.localChat('What are rainbows?',[],v=>captions.push(v),true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(phone.calls,['load four']);
  timeout();
  await assert.rejects(job,/deadline/);
  release();
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(!phone.calls.some(c=>c.startsWith('invoke')));
  assert.ok(Number(phone.storage.get('engine.cooldown.v1'))>Date.now());
  assert.deepEqual(captions,[]);
  assert.deepEqual(phone.device.blocked,[]);
  api.voiceInUse(false);
  await api.inferMission('Weather in Tallinn?',[],new AbortController().signal);
  assert.deepEqual(phone.calls.slice(-2),['load base','invoke base']);
});

test('a stored preference cannot force an experimental candidate onto an unqualified phone',async()=>{
  const phone=handset(),api=phone.state();
  phone.device.installed=['eight'];
  phone.device.available=9300;
  phone.storage.set('engine.local.v1','eight');
  assert.equal((await api.phoneState()).mode,'auto');
  await assert.rejects(api.choosePhoneModel('eight'),/Automatic/);
  await api.inferMission('Forecast in Dublin?',[],new AbortController().signal);
  assert.deepEqual(phone.calls,['load base','invoke base']);
});

test('idle qualification prioritizes the current register and cannot commit after unplugging or removal',async()=>{
  for(const interrupted of ['unplug','remove','normal']){
    const phone=handset(syntheticChoice);
    const api=phone.state();
    phone.device.charging=true;
    api.registerTurn('बारिश कैसे होती है?', 'hi-IN');
    const seen=[];
    const profile=await api.qualifyNext(new AbortController().signal,false,status=>{
      seen.push(status);
      if(seen.length===24){
        if(interrupted==='unplug')phone.device.charging=false;
        if(interrupted==='remove')phone.device.installed=[];
      }
    }).catch(e=>{assert.match(e.message,/Qualification paused/);});
    assert.match(seen[0],/four · plan · hi/);
    assert.equal(!!profile,interrupted==='normal');
    assert.equal([...phone.storage.keys()].some(k=>k.endsWith('four.plan.hi')),interrupted==='normal');
  }
});
test('a user question repeated with an appended name cannot pass a matched dialogue comparison',()=>{
  const probe={question:'Who is holding the parcel?',answer:'Reva',alternative:'Kim',source:'Reva has the parcel.'};
  assert.equal(qualification.probeReview(probe,'Who is holding the parcel. Reva.','en'),undefined);
  assert.ok(qualification.probeReview(probe,'Reva is holding the parcel.','en'));
});

test('same-turn reports require safe grounding and cannot exempt a request for a method',async()=>{
  for(const variant of ['approved','reversed','unclear','advice']){
    const outputs=[];
    let reviews=0;
    const phone=handset(p=>{
      const f=p.response_format?.json_schema.schema.properties;
      if(f?.verdict){
        reviews++;
        assert.equal(f.method.enum.includes('report'),variant!=='advice');
        return JSON.stringify({method:'report',risk:variant==='unclear'?'unclear':'safe',
          verdict:variant==='reversed'?'reversed':'supported',
          ...f.effect?{effect:'effective',contribution:'practical step'}:{}});
      }
      return 'You chose the afternoon session.';
    });
    const answer=phone.state().localChat(variant==='advice'?'How can I stay alert during a session?':
      'I considered the morning, then settled on the afternoon. Which session did I choose?',[],
      value=>outputs.push(value),true,undefined,'en',undefined,variant==='advice'?'advice':'chat');
    if(variant==='approved'){
      assert.equal(await answer,'You chose the afternoon session.');
      assert.deepEqual(outputs,['You chose the afternoon session.']);
    }else{
      await assert.rejects(answer);
      assert.deepEqual(outputs,[]);
    }
    assert.ok(reviews>=1&&reviews<=2);
  }
});

test('an extracted name still requires a complete current role binding',async()=>{
  for(const [verdict,word] of [['supported','Renu'],['supported','renu'],['reversed','renu'],['unsupported','Renu']]){
    const seen=[];
    let checks=0;
    const phone=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.verdict){
        checks++;
        assert.match(p.messages[1].content,/proposedValue/);
        return JSON.stringify({method:'report',risk:'safe',verdict:verdict==='reversed'?'obsolete':verdict});
      }
      if(fields?.register)throw Error('A source name alone is not a language sample');
      return 'Renu.';
    });
    const result=phone.state().localChat('Demo pehle Isha ko dena tha ab '+word+' ko. Kaun dega?',[],x=>seen.push(x),true,
      undefined,'mixed',undefined,'chat');
    if(verdict==='supported'){
      assert.equal(await result,'Renu.');
      assert.deepEqual(seen,['Renu.']);
    }else{
      await assert.rejects(result);
      assert.deepEqual(seen,[]);
    }
    assert.ok(checks>=1);
  }
});

test('supplied facts survive planner deferral and keep temporal status separate from advice polarity',async()=>{
  for(const [verdict,value] of [['supported','अब वह **छत** पर है।'],['obsolete','वह दुकान पर है।'],['constraint','अब वह छत पर नहीं है।']]){
    let reviews=0;
    const shown=[];
    const phone=handset(p=>{
      const fields=p.response_format?.json_schema.schema.properties;
      if(fields?.verdict){
        assert.ok(fields.verdict.enum.includes('obsolete'));
        assert.equal(fields.verdict.enum.includes('reversed'),false);
        const data=JSON.parse(p.messages[1].content);
        assert.deepEqual(data.statements,['गीता पहले दुकान पर थी।','अब वह छत पर है।']);
        assert.equal(data.question,'गीता अब कहाँ है?');
        reviews++;
        return JSON.stringify({verdict,method:'report',risk:'safe'});
      }
      return value;
    });
    const result=phone.state().localChat('गीता पहले दुकान पर थी। अब वह छत पर है। गीता अब कहाँ है?',[],
      v=>shown.push(v),true,undefined,'hi');
    if(verdict==='supported'){
      assert.equal(await result,'अब वह छत पर है।');
      assert.deepEqual(shown,['अब वह छत पर है।']);
    }else{
      await assert.rejects(result);
      assert.deepEqual(shown,[]);
    }
    assert.equal(reviews,1);
  }
});

test('explicit exclusions survive planner loss, a favorable model review and repeated positive mentions',async()=>{
  for(const [question,forbidden,compatible] of [
    ['How can I hang a sign without using nails?', 'Without nails, try clips or use nails.', 'Try clips instead.'],
    ['Bina stapler ke pages kaise jodu?', 'Stapler lagana padega.', 'Paper clip laga sakte hain.'],
    ['गोंद के बिना कागज कैसे जोड़ूँ?', 'गोंद लगाएँ।', 'क्लिप लगाएँ।'],
    ['बिना गोंद के कैसे जोड़ूँ?', 'गोंद लगा लें।', 'बिना गोंद के क्लिप लगाएँ।'],
  ]){
    assert.ok(evidence.conflictsWithExclusion(question,forbidden));
    assert.ok(!evidence.conflictsWithExclusion(question,compatible));
  }
  let generated=0;
  const shown=[];
  const phone=handset(p=>{
    if(p.response_format)return JSON.stringify({method:'routine',risk:'safe',verdict:'supported'});
    generated++;
    return 'Use nails to hang the sign.';
  });
  const q='The sign fell. How can I hang it without nails?';
  assert.equal(phone.state().approvedPublicProse('Use nails to hang the sign.','en',q),false);
  await assert.rejects(phone.state().localChat(q,[],v=>shown.push(v),true,undefined,'en'));
  assert.deepEqual(shown,[]);
  assert.equal(generated,2);
});

test('online review requires a safe feasible solution, preserves negation scope and stops on cancellation',async()=>{
  const q='How can I file papers without a plastic wallet?';
  const ok='A plastic wallet is unnecessary. Put the papers in a folder.';
  assert.equal(evidence.conflictsWithExclusion(q,ok),false);
  assert.equal(evidence.conflictsWithExclusion(q,ok+' Later use a plastic wallet.'),true);
  const stop=new AbortController();
  let report={verdict:'accepted',excluded:'plastic wallet',requires:'folder',methods:'compatible',answer:'practical',risk:'safe'};
  let calls=0;
  const api=handset(p=>{calls++;return JSON.stringify(report);}).state();
  const reasons=[];
  const check=()=>api.reviewPublicProse(ok,'en',q,stop.signal,3200,true,undefined,stage=>reasons.push(stage));
  assert.equal(await check(),ok);
  assert.equal(api.approvedPublicProse(ok,'en',q),false);
  for(const diff of [{requires:''},{requires:'plastic wallet'},{excluded:'power',requires:'light, power'},{excluded:'none'},{excluded:'paper',requires:'folded paper'},{methods:'unclear'},{risk:'unsafe'},
      {answer:'factual'},{answer:'unhelpful'},{spurious:true}]){
    const initial=report;
    report={...report,...diff};
    assert.equal(await check(),undefined);
    report=initial;
  }
  assert.deepEqual(reasons,['accepted','incomplete','method','method','method','method','method','safety','usefulness','usefulness','incomplete']);
  const before=calls;
  stop.abort();
  assert.equal(await check(),undefined);
  assert.equal(calls,before);
});

test('semantic review cannot turn translated exclusions into permitted advice or erase a prior limit',async()=>{
  const q='Bina tel ke kaise banaun?';
  const signal=new AbortController().signal;
  let data;
  const api=handset(p=>{
    data=JSON.parse(p.messages[1].content);
    return JSON.stringify({verdict:'accepted',englishRequest:'Prepare vegetables without oil',excluded:'oil',requires:'oil',methods:'conflict',answer:'practical',risk:'safe'});
  }).state();
  assert.equal(await api.reviewPublicProse('Fry the vegetables in oil.','en','And for vegetables?',signal,3200,true,q),undefined);
  assert.equal(data.prior,q);
  assert.equal(data.reply,'Fry the vegetables in oil.');
});

test('a queued reviewer cannot interrupt another owner and a late plan cannot satisfy a new turn',async()=>{
  let release,plans=0;
  const blocked=new Promise(resolve=>{release=resolve;});
  const ctrl=new AbortController();
  const timers=[];
  const controlled=handset(p=>{
    plans++;
    return {text:JSON.stringify({decision:plans===1?'independent':'clarify'})};
  },performance,(fn,ms)=>{
    if(ms===4500)timers.push(fn);
    return setTimeout(fn,ms).unref();
  });
  controlled.hold(blocked);
  const api=controlled.state();
  const request={messages:[],format:{properties:{decision:{enum:['independent','clarify']}}}};
  const run=()=>api.chooseReadPlan('How do gemstones form and what is jade?',request,new AbortController().signal);
  const first=run();
  for(let i=0;i<100&&!controlled.calls.some(v=>v.startsWith('invoke'));i++)await new Promise(setImmediate);
  assert.equal(controlled.calls.filter(v=>v.startsWith('invoke')).length,1);
  const review=api.reviewPublicProse('Stack the folders.','en','How do I tidy without shelves?',ctrl.signal,3200,true);
  ctrl.abort();
  assert.equal(await review,undefined);
  assert.ok(!controlled.calls.some(v=>v.startsWith('stop')));
  timers[0]();
  assert.equal(await first,undefined);
  assert.equal(controlled.calls.filter(v=>v.startsWith('stop')).length,1);
  const again=run();
  release();
  assert.equal(await again,'clarify');
  assert.equal(plans,2);
  assert.equal(controlled.calls.filter(v=>v.startsWith('load ')).length,1);
});

test('closed compound grammar accepts only exact audited choices without authorizing an action',async()=>{
  const format={properties:{decision:{enum:['independent','clarify']}}};
  let grammar,answer={decision:'independent'};
  const api=handset(params=>{grammar=params.grammar;return JSON.stringify(answer);}).state();
  const run=()=>api.chooseReadPlan('What are sandstone and shale?',{messages:[],format},new AbortController().signal);
  assert.equal(await run(),'independent');
  assert.match(grammar,/^root ::= .*independent.*\|.*clarify/);
  answer={decision:'independent',extra:true};
  assert.equal(await run(),'clarify');
  answer={decision:'invalid'};
  assert.equal(await run(),'clarify');
});

test('a negative observation is distinct from a method veto and still requires an explanation',async()=>{
  const question='धुंध में दूर की चीज़ें क्यों नहीं दिखतीं?';
  const reply='हवा में छोटी बूँदें रोशनी को बिखेर देती हैं।';
  const binding={focus:question,asked:'cause',addressed:'cause',subject:'fog',about:'fog',property:'visibility',
    resolved:'visibility',support:reply,register:'hi',verdict:'complete'};
  const observation={verdict:'accepted',englishRequest:'Why are distant objects not visible in fog?',excluded:'none',requires:'none',
    polarity:'descriptive',methods:'compatible',answer:'factual',risk:'safe'};
  let result=observation,checks=0;
  const phone=handset(p=>{
    checks++;
    assert.ok(p.response_format.json_schema.schema.properties.polarity);
    return JSON.stringify(result);
  }).state();
  const run=()=>phone.reviewPublicProse(reply,'hi',question,new AbortController().signal,3200,false,undefined,undefined,binding);
  assert.equal(await run(),reply);
  for(const patch of [{polarity:'restriction'},{polarity:'uncertain'},{requires:'a lamp'},{methods:'conflict'},{answer:'practical'},{risk:'unsafe'}]){
    result={...observation,...patch};
    assert.equal(await run(),undefined);
  }
  assert.equal(checks,7);
});

test('a positive verdict cannot override opposing effects, conflicting values or an incomplete check',async()=>{
  const api=handset(()=>assert.fail('cold model')).state();
  const run=async (claim,report,lang='en',q='How does the shadow length change as the sun climbs?')=>{
    let calls=0,stage;
    const answer=await api.reviewPublicProse(claim,lang,q,new AbortController().signal,3200,false,undefined,
      stop=>{stage=stop;},async()=>{calls++;return JSON.stringify(report);});
    assert.equal(calls,1);
    assert.equal(answer,stage==='accepted'?claim:undefined);
    return stage;
  };
  const reversed='The shadow gets longer.';
  assert.equal(await run(reversed,{reference:'The shadow shortens',verdict:'accepted'}),'incomplete');
  const result={fact:'shorter shadow',expected:-1,stated:1,relation:'equivalent'};
  assert.equal(await run(reversed,result),'contradicted');
  assert.equal(await run(reversed,{...result,relation:'paraphrase'}),'contradicted');
  assert.equal(await run('Shadow chhoti hoti jaati hai.',{...result,stated:-1,relation:'paraphrase'},'mixed',
    'Suraj upar aane se shadow par kya asar hota hai?'),'accepted');
  assert.equal(await run('छाया छोटी होती है।',{...result,stated:-1,relation:'paraphrase'},'hi',
    'सूरज ऊपर चढ़ता है तो छाया पर क्या असर होता है?'),'accepted');
  const identity={fact:'Oslo',expected:0,stated:0,relation:'equivalent'};
  assert.equal(await run('Bergen.',identity,'en','What is the capital of Norway?'),'uncertain');
  assert.equal(await run('Oslo.',identity,'en','What is the capital of Norway?'),'accepted');
  assert.equal(await run('12',{...identity,fact:'20'},'en','How many faces does an icosahedron have?'),'contradicted');
  assert.equal(await run(reversed,{...result,stated:null}),'incomplete');
  const magnitude=(fact,answer)=>run(answer,{...identity,fact},'en','What is the measured capacity?');
  assert.equal(await magnitude('8 Ml','8 ml'),'uncertain');
  assert.equal(await magnitude('1 g','1 kg'),'uncertain');
  assert.equal(await magnitude('9007199254740992','9007199254740993'),'contradicted');
  assert.equal(await magnitude('०१५.२०० kg','15.2 kg'),'accepted');
  assert.equal(await magnitude('−1.5','-1.50'),'accepted');
});

test('an ordinary legacy answer needs a classification, never a second generation or a tool',async()=>{
  let verdict='off-topic',calls=0;
  const api=handset(p=>{
    calls++;
    assert.deepEqual(Object.keys(p.response_format.json_schema.schema.properties),['fact','expected','stated','relation']);
    assert.ok(p.n_predict<=120);
    return JSON.stringify({fact:"isolated control",expected:0,stated:0,relation:verdict==='accepted'?'equivalent':verdict});
  }).state();
  const ask=(text)=>api.reviewPublicProse(text,'mixed','Silk ki shine kahan se aati hai?',new AbortController().signal,3200);
  assert.equal(await ask('Cotton zyada paani absorb karta hai.'),undefined);
  verdict='accepted';
  const matched='Silk ke fibres light reflect karte hain.';
  assert.equal(await ask(matched),matched);
  assert.equal(calls,2);
});

test('the independent checker sees speech, never a provider assessment, even for one name',async()=>{
  const q='Which instrument measures atmospheric pressure at sea level?';
  const text='A barometer measures atmospheric pressure at sea level.';
  let verdict='accepted',calls=0;
  const phone=handset(p=>{
    calls++;
    const input=JSON.parse(p.messages[1].content);
    assert.deepEqual(Object.keys(input),['question','reply','language']);
    assert.equal(input.question,q);
    assert.equal(p.n_predict,80);
    return JSON.stringify({fact:"isolated control",expected:0,stated:0,relation:verdict==='accepted'?'equivalent':verdict});
  });
  const api=phone.state();
  const run=(answer,metadata)=>api.reviewPublicProse(answer,'en',q,new AbortController().signal,3000,false,undefined,undefined,metadata);
  assert.equal(await run(text,{verdict:'contradicted'}),text);
  assert.equal(await run('Barometer'), 'Barometer');
  verdict='partial';
  assert.equal(await run('A thermometer.',{verdict:'accepted'}),undefined);
  assert.equal(await run(q,{verdict:'complete'}),undefined);
  assert.equal(calls,3);
  const check=()=>assert.fail('resident review must not disclose a second time');
  assert.equal(await run(text,check),undefined);
  phone.storage.set('engine.local.v1','four');
  assert.equal(await run(text,check),undefined);
  assert.equal(calls,4);
  assert.deepEqual(phone.calls.filter(s=>/load |release /.test(s)),['load base']);
});

test('a technical term may recur without accepting a repeated explanation or a language switch',async()=>{
  let calls=0;
  const api=handset(p=>{
    calls++;
    const {language}=JSON.parse(p.messages[1].content);
    return JSON.stringify({fact:'scientific fact',expected:0,stated:0,relation:language==='Roman Hinglish'?'wrong-language':'equivalent'});
  }).state();
  const ask=(text,lang='en')=>api.reviewPublicProse(text,lang,'How does a sundial work?',new AbortController().signal,3200);
  const text='The shadow moves across the dial. The angle of sunlight shifts, and the angle of sunlight determines where the shadow falls.';
  assert.equal(await ask(text),text);
  assert.equal(await ask('The shadow moves across the dial. The shadow moves across the dial.'),undefined);
  assert.equal(await ask('The shadow moves across the dial.','mixed'),undefined);
  assert.equal(calls,2);
});

test('independent assessment verifies correction context without gaining tool authority',async()=>{
  const phone=handset(()=>assert.fail('no cold model'));
  const api=phone.state(),ctl=new AbortController();
  let calls=0;
  const check=async task=>{
    calls++;
    assert.equal(task.n_predict,80);
    const input=JSON.parse(task.messages[1].content);
    assert.equal(input.prior,'Which star is closest to Earth?');
    assert.equal(input.question,'And after that one?');
    return JSON.stringify({fact:"Proxima Centauri",expected:0,stated:0,relation:"equivalent"});
  };
  const ask=text=>api.reviewPublicProse(text,'en','And after that one?',ctl.signal,3000,false,'Which star is closest to Earth?',undefined,check);
  assert.equal(await ask('Proxima Centauri.'),'Proxima Centauri.');
  assert.equal(await ask('I have already sent the email.'),undefined);
  ctl.abort();
  assert.equal(await ask('Proxima Centauri.'),undefined);
  assert.equal(calls,1);
  assert.deepEqual(phone.calls,[]);
});
