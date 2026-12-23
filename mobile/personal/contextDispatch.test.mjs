// Production App dispatch, real coordinator, synthetic decoder and IO.
// No credentials, device API, provider or microphone are reachable here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as meaning from './understanding.ts';
import {coordinate,restoreMission,reviseMission,missionCorrection} from './mission.ts';
import {planFacts,phoneClock,recentClock,checkedReply,replyPrompt} from './semanticReply.ts';
import {webTurn,pageComparison,staleWeb} from './webResearch.ts';
import {speechExpiry,remainingReply} from './replyDelivery.ts';

const source=readFileSync(new URL('./App.tsx',import.meta.url),'utf8');
const syntax=ts.createSourceFile('App.tsx',source,ts.ScriptTarget.Latest,true);
const names=new Set(['resolveContext','runMission','interruptedControl','finishReply','cite','evidence','observed','checkWeb','speak','interruptSpeech']);
const handlers=[];
function collect(node){
  if(ts.isFunctionDeclaration(node)&&names.has(node.name?.text))handlers.push(node.getText(syntax));
  ts.forEachChild(node,collect);
}
collect(syntax);
assert.equal(handlers.length,names.size);
const compiled=ts.transpile(handlers.join('\n'),{target:ts.ScriptTarget.ES2022});
const ref=current=>({current});
function conversation(){
  const calls=[],saved=[],answers=[];
  const noop=()=>{};
  const initial=reviseMission('Weather in Kochi tomorrow',undefined,undefined,'fixture','Pune',Date.now());
  const port={
    ...meaning,missionCorrection,coordinate,planFacts,phoneClock,webTurn,clearTimeout,setTimeout,AbortController,
    handoffSequence:ref(0),turnLanguage:ref('en'),missionRef:ref(initial),productRef:ref(),workspaceSession:{},
    webRef:ref(null),webRun:ref(null),event:ref({}),silenceReply:ref(false),AppState:{currentState:'active'},
    setPlanning:noop,setTaskPose:noop,setStep:noop,stopWebMonitor:noop,selectTurnVoice:noop,
    keepNews:noop,keepProducts:noop,keepWeb:value=>{port.webRef.current=value;},additional:ref([]),
    proposedAction:noop,currentPhone:()=>({}),departureRef:ref('Pune'),missionKey:'fixture',
    resolveRegister:()=> 'en',presentMission:value=>{port.missionRef.current=value;},
    observation:{set current(value){answers.push(value);}},recentChat:ref([]),streamAnswer:noop,
    localChat:async()=>'',conversationWrites:{write:operation=>operation()},
    SecureStore:{setItemAsync:async(_,raw)=>{saved.push(JSON.parse(raw));}},
    inferMission:()=>assert.fail('a validated correction must not be reinterpreted'),
    forecastRain:async(city,day)=>{
      assert.equal(saved.at(-1).city,city);
      calls.push(city);
      return {city,day,checked:Date.now(),mm:6};
    },

  };
  runInNewContext(compiled,port);
  port.checkWeb=async query=>{calls.push(query.terms);return '';};
  async function turn(text,goal,target=''){
    ++port.handoffSequence.current;
    port.decideTurn=async(_,focus)=>goal?meaning.decodeChoice(JSON.stringify({goal,target}),focus):undefined;
    return port.resolveContext(text);
  }
  return {port,turn,calls,saved,answers};
}

test('the app, durable state and forecast argument agree after a correction and a new topic',async()=>{
  const {port,turn,calls,saved,answers}=conversation();
  await turn('Change the destination to Gwalior','revise','Gwalior');
  assert.deepEqual(calls,['Gwalior']);
  assert.equal(answers.at(-1).destination,'Gwalior');
  await turn('Why are leaves green?', 'chat');
  port.missionRef.current=restoreMission(JSON.stringify(saved.at(-1)));
  await turn('Udhar baarish mein bheegunga kya?', 'rain');
  assert.deepEqual(calls,['Gwalior','Gwalior']);
  assert.equal(answers.at(-1).rain.mm,6);
  assert.equal(saved.at(-1).forecast.city,'Gwalior');
});

test('a stopped revision saves only the replacement, and ambiguity invalidates the active target',async()=>{
  const {port,turn,calls,saved,answers}=conversation();
  const write=port.SecureStore.setItemAsync;
  port.SecureStore.setItemAsync=async(...args)=>{
    await write(...args);
    port.webRun.current.abort();
    port.SecureStore.setItemAsync=write;
  };
  await turn('Ab Jaipur jaana hai','revise','Jaipur');
  assert.deepEqual(calls,[]);
  assert.equal(saved.at(-1).city,'Jaipur');
  assert.equal(saved.at(-1).state,'paused');
  port.missionRef.current=restoreMission(JSON.stringify(saved.at(-1)));
  await turn('Switch to Patna or switch to Ranchi','revise','Patna');
  assert.equal(answers.at(-1).field,'destination');
  assert.equal(saved.at(-1).city,'');
  await turn('Will I need a raincoat there?','rain');
  assert.deepEqual(calls,[]);
  await turn('Ranchi');
  assert.deepEqual(calls,['Ranchi']);
});

test('a changed research thread invalidates pending inference before it can read',async()=>{
  const {port,turn,calls}=conversation();
  port.missionRef.current=undefined;
  port.webRef.current={query:{terms:'food chains',mixed:false},items:[],status:[],selected:0};
  await turn('Actually solar eclipses','research');
  assert.deepEqual(calls,['solar eclipses']);
  port.decideTurn=async(_,focus)=>{
    port.webRef.current=null;
    return meaning.decodeChoice(JSON.stringify({goal:'research',target:''}),focus);
  };
  await port.resolveContext('Actually tides');
  assert.deepEqual(calls,['solar eclipses']);
  assert.ok(port.silenceReply.current);
});

function replySession(){
  const port={speechExpiry,pageComparison,staleWeb,observation:ref(),additional:ref([]),
    mode:ref('talk'),mutedRef:ref(false),handoffSequence:ref(1),AppState:{currentState:'active'},
    approvedText:ref(''),approvedUntil:ref(Infinity),early:ref(null),partialSpeech:ref(''),
    event:ref({task:'Public research',outcome:'Observed'}),pendingReview:ref(null),silenceReply:ref(false),
    currentSpeech:until=>Date.now()<until,missingSpeech:()=>{port.issue=true;},
    generate:async fact=>{port.calls.push(fact.kind);return fact.site??fact.relation;},

    calls:[],spoken:[],
  };
  runInNewContext(compiled,port);
  port.speak=async(text,prefix,reply,progress,streaming,done)=>{port.spoken.push(text);done();};
  const report={query:{terms:'daylight duration',mixed:false},selected:0,status:[],
    items:['atlas.test','globe.test'].map((site,i)=>({site,url:'https://'+site+'/topic',checked:Date.now()-200,
      title:'Daylight',passage:'Daylight duration for the fixture is '+(12+i)+' hours.'}))};
  return {port,report};
}

test('one source lead and a single remaining comparison reach delivery without re-reading',async()=>{
  const {port,report}=replySession();
  port.cite(report);
  const result=await port.finishReply('');
  const lead=port.early.current;
  await lead.done;
  assert.deepEqual(port.calls,['source','source','comparison']);
  assert.deepEqual(port.spoken,['atlas.test']);
  assert.deepEqual(remainingReply(result,lead),{prefix:'atlas.test ',rest:'globe.test figures differ'});
  assert.equal(port.approvedText.current,result);
  assert.equal(port.approvedUntil.current,report.items[0].checked+900000);
});

test('a failed second source cannot become a comparison or trigger the first source again',async()=>{
  const {port,report}=replySession();
  port.cite(report);
  port.generate=async fact=>{port.calls.push(fact.kind);return port.calls.length===1?fact.site:undefined;};
  const result=await port.finishReply('');
  await port.early.current.done;
  assert.equal(port.issue,true);
  assert.deepEqual(port.calls,['source','source']);
  assert.deepEqual(port.spoken,['atlas.test']);
  assert.equal(remainingReply(result,port.early.current).rest,'');
});

test('a late generation or an expired page cannot authorize speech',async()=>{
  const {port,report}=replySession();
  port.cite(report);
  port.generate=async fact=>{port.handoffSequence.current++;return fact.site;};
  await port.finishReply('');
  assert.equal(port.approvedText.current,'');
  assert.deepEqual(port.spoken,[]);
  const stale=replySession();
  stale.report.items[1].checked-=900000;
  stale.port.cite(stale.report);
  assert.equal(stale.port.observation.current.kind,'failure');
  assert.equal(stale.port.additional.current.length,0);
});

import {captionPlayback,speechChunks} from './conversational.ts';
import {replyLocale} from './replyDelivery.ts';
import {turnTiming} from './turnTiming.ts';

function playback(){
  const noop=()=>{},labels=[],notices=[],events=new Map(),outputs=[],timing=turnTiming('Speech result');
  const port={captionPlayback,speechChunks,replyLocale,setInterval,clearInterval,speechRate:1,
    locale:'en-IN',mode:ref('talk'),playbackRegister:ref('hi'),turnLanguage:ref('hi'),
    timing:ref(timing),recordPoint:(turn,point)=>turn?.mark(point),speechWindow:ref(1),utterance:ref(0),
    mutedRef:ref(false),silenceReply:ref(false),approvedUntil:ref(Infinity),partialSpeech:ref(''),
    lock:ref(true),AppState:{currentState:'active'},currentSpeech:until=>until>Date.now(),playback:ref(''),
    interruptMonitor:ref(false),generation:ref(null),handoff:ref(null),heardDuringPlayback:ref(''),
    ExpoSpeechRecognitionModule:{abort:noop},wordPulse:noop,cancelNews:noop,voiceInUse:noop,bindCaption:noop,
    startRecognition:noop,auditionActive:()=>false,awaitingWebCorrection:()=>false,stopWebMonitor:noop,
    setSpeaking:noop,setCaptionTarget:noop,setSpeechCaption:s=>labels.push(s),setSpeechIssue:s=>notices.push(s),
    DeviceEventEmitter:{addListener:(name,fn)=>{events.set(name,fn);return {remove:()=>events.delete(name)};}},
    voiceOutput:{stop:async()=>{},play:async(id,text,locale)=>{
      outputs.push(locale);
      events.get('ArmanSpeechStarted')('late');
      events.get('ArmanSpeechRange')({id:'late',end:text.length});
      assert.deepEqual(labels,['']);
      events.get('ArmanSpeechStarted')(id);
      events.get('ArmanSpeechRange')({id,end:5});
      if(port.stop){
        const before=labels.length;
        const range=events.get('ArmanSpeechRange');
        await port.interruptSpeech();
        range({id,end:text.length});
        assert.equal(labels.length,before);
      }
      return 'done';
    }},
  };
  runInNewContext(compiled,port);
  return {port,labels,events,notices,outputs,timing};
}

test('foreground caption callbacks and delivered markers cannot cross an interruption',async()=>{
  const utterance='वापसी की तारीख क्या है?';
  for(const stop of [false,true]){
    const {port,labels,events,outputs,timing}=playback();
    let delivered=false;
    port.stop=stop;
    await port.speak(utterance,'',{body:utterance},false,false,()=>{delivered=true;});
    assert.equal(events.size,0);
    assert.deepEqual(outputs,['hi-IN']);
    assert.equal(delivered,!stop);
    assert.equal(labels.at(-1)===utterance,!stop);
    const {points}=timing.snapshot();
    assert.ok('reply' in points);
    assert.equal('completed' in points,!stop);
    assert.equal('stopReturned' in points,stop);
  }
});
test('mute, expiry and missing offline voice do not trigger fallback speech or fake completion',async()=>{
  for(const condition of ['muted','expired','missing']){
    const {port,notices,outputs,timing}=playback();
    if(condition==='muted')port.mutedRef.current=true;
    if(condition==='expired')port.approvedUntil.current=0;
    port.voiceOutput.play=async(id,text,locale)=>{outputs.push(locale);return 'languageUnavailable';};
    await port.speak('पूछें','',{body:'पूछें'});
    assert.equal(outputs.length,condition==='missing'?1:0);
    assert.equal(timing.snapshot().points.completed,undefined);
    if(condition==='missing')assert.match(notices.at(-1),/offline voice/);
  }
});

test('public recovery checks one corrected topic after reconnect and never commits a stale response',async()=>{
  for(const replace of [false,true]){
    const {port,report}=replySession();
    const previous={...report,query:{terms:'old subject',mixed:false}};
    const calls=[],stored=[];
    const noop=()=>{};
    Object.assign(port,{setTimeout,clearTimeout,AbortController,webRef:ref(previous),webRun:ref(null),
      setStep:noop,setCheckingWeb:noop,setTaskPose:noop,stopWebMonitor:noop,keepWeb:r=>{stored.push(r);port.webRef.current=r;},
      NativeModules:{ArmanNews:{waitForConnection:async()=>{calls.push('online');return true;}}},
      discover:async query=>{
        calls.push(query.terms);
        if(calls.length===1)return {...report,items:[],status:['offline']};
        if(replace)port.handoffSequence.current++;
        return report;
      }});
    await port.checkWeb(report.query);
    assert.deepEqual(calls,['daylight duration','online','daylight duration']);
    assert.equal(stored.length,replace?0:1);
    assert.equal(port.observation.current.kind,replace?'failure':'source');
    if(!replace)assert.equal(port.observation.current.site,report.items[0].site);
  }
});

test('delivered cost reaches the selected listing only and preserves the original question',async()=>{
  for(const question of ['What is the total for this item with transport included?',
    'With carriage included, how much is this one going to set me back?',
    'What is the total cost of this set with the delivery charge?'])for(const replace of [false,true]){
    const {port,calls}=conversation();
    port.missionRef.current=undefined;
    port.productRef.current={rows:[{}],checked:500};
    port.decideTurn=async(text,focus)=>{
      assert.equal(text,question);
      assert.equal(focus.listing,'listing-500');
      if(replace)port.productRef.current={rows:[{}],checked:501};
      return meaning.decodeChoice(JSON.stringify({goal:'delivered',target:''}),focus);
    };
    port.checkOffers=async intent=>{calls.push(intent.kind);return '';};
    await port.resolveContext(question);
    assert.deepEqual(calls,replace?[]:['shipping']);
  }
});

test('the model can read the phone clock without retargeting a trip, calendar or public provider',async()=>{
  const {answers,calls,turn,port}=conversation();
  const trip=port.missionRef.current;
  for(const text of ['Could you tell me the local time?', 'Abhi ghadi par kitne baje hain?', 'अभी कितने बजे हैं?']){
    assert.ok(meaning.modelQuestion(text,{turn:1,trip}).format.properties.goal.enum.includes('clock'));
    await turn(text,'clock');
    const fact=answers.at(-1);
    assert.equal(fact.field,'time');
    assert.deepEqual(recentClock(fact.value,fact.checked),fact);
    assert.equal(port.missionRef.current,trip);
  }
  for(const text of ['What is time?', 'Tell me the time in Surat', 'What time is my meeting?', 'Kal kitne baje hai?',
      'दिल्ली में कितने बजे हैं?', 'How long until departure time?', 'Translate “local time”']){
    const f={turn:1,trip};
    assert.deepEqual(meaning.interpret(text,f,meaning.decodeChoice(JSON.stringify({goal:'clock',target:''}),f)).reads,[]);
  }
  assert.deepEqual(calls,[]);
});

test('device time retains the actual reading but has a short narration lifetime',()=>{
  const fact=phoneClock(+new Date(2033,7,9,13,52,17));
  assert.equal(fact.value,'13:52:17');
  assert.equal(speechExpiry([fact],fact.checked),fact.checked+30000);
  assert.equal(speechExpiry([fact],fact.checked-1),0);
  assert.equal(recentClock(fact.value,undefined),undefined);
  for(const [register,text] of [['en','The local time is 13:52:17.'],['mixed','Abhi 13:52:17 baj rahe hain.'],
    ['hi','अभी 13:52:17 बजे हैं।']]){
    assert.ok(!JSON.stringify(replyPrompt(fact,register)).includes(String(fact.checked)));
    assert.ok(checkedReply(fact,text,fact.checked,register),text);
    assert.ok(!checkedReply(fact,text,fact.checked+30000,register));
    assert.ok(!checkedReply(fact,text.replace('17','27'),fact.checked,register));
    assert.ok(!checkedReply(fact,text+' UTC',fact.checked,register));
  }
});

if(process.env.ARMAN_CONTINUATION_LOG)test('App handler diagnostics with archived local decisions and simulated ports',async()=>{
  const {replayDispatch}=await import('./verification/replay_dispatch.mjs');
  const summary=await replayDispatch(process.env.ARMAN_CONTINUATION_LOG,conversation);
  console.log('Handler diagnostics',JSON.stringify(summary));
  for(const outcomes of Object.values(summary)){
    assert.equal(outcomes.wrongPlace,0);
    assert.equal(outcomes.unexpected,0);
    assert.equal(outcomes.exceptions,0);
  }
});

test('a postposed destination needs a supported motion clause and only the new endpoint survives',async()=>{
  for(const [text,city] of [
    ['अब जाना है पटना, कोटा की जगह।','पटना'],
    ['हम जाएंगे नई दिल्ली, कोच्चि के बदले।','नई दिल्ली'],
    ['Ab jaana hai Surat, Kochi ki jagah.', 'Surat'],
  ]){
    const {turn,port,saved,calls}=conversation();
    const focus={trip:port.missionRef.current,turn:1};
    assert.ok(meaning.modelQuestion(text,focus).format.properties.target.enum.includes(city),text);
    assert.deepEqual(meaning.interpret(text,focus).reads,[]);
    await turn(text,'revise');
    assert.deepEqual(calls,[city]);
    port.missionRef.current=restoreMission(JSON.stringify(saved.at(-1)));
    await turn('Will my clothes get wet there?', 'rain');
    assert.deepEqual(calls,[city,city]);
  }
  for(const text of ['अब जाना है कहाँ, कोच्चि की जगह?', 'अब जाना है पटना या सूरत, कोच्चि की जगह।',
      'Ab jaana hai House or City, Kochi ki jagah.', 'अब जाना है घर, कोच्चि के बजाय।',
      'अब जाना है आगरा, आगरा की जगह।']){
    const {turn,calls}=conversation();
    await turn(text,'revise');
    assert.deepEqual(calls,[],text);
  }
});
