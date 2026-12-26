// Production App dispatch, real coordinator, synthetic decoder and IO.
// No credentials, device API, provider or microphone are reachable here.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as reminders from './reminderDialogue.ts';
import {withdrawReview,deniedChannel,deniedRecovery} from './withdrawReview.ts';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {answerScope,turnEvidence,restrictionEvidence,conversationContext,localParticipant,resultPhase,withoutDialogue} from './conversationEvidence.ts';
import * as edits from './reminderEdit.ts';
import * as quantities from './allocation.ts';
import * as meaning from './understanding.ts';
import {discussionOnly,excludedLookup,quotedRequest} from './meaning.ts';
import {briefingFacts,briefingScope} from './briefingFacts.ts';
import * as reads from './readTask.ts';
import {researchGroup,semanticReads,proposeReadSpans,mixedReads,compoundPrompt,answered,runGroup,groupProgress,waitingFor} from './researchGroup.ts';
import {briefingField,readTools,briefingReads,requestedReads,explicitBriefing} from './devicePlan.ts';
import {coordinate,missionExpired,restoreMission,reviseMission,missionCorrection} from './mission.ts';
import {tripObservations} from './tripObservations.ts';
import {planFacts,phoneClock,recentClock,checkedReply,replyPrompt} from './semanticReply.ts';
import {explicitlyRequestedSearch,automaticQuery,interruptedResearch,corroborate,permitted as publicTerms,webTurn,pageComparison,staleWeb,publicLink,sourceDispatch,keywords,readEvidence,restoreWeb,sameResearch} from './webResearch.ts';
import {speechExpiry,remainingReply} from './replyDelivery.ts';

const source=readFileSync(new URL('./App.tsx',import.meta.url),'utf8');
const syntax=ts.createSourceFile('App.tsx',source,ts.ScriptTarget.Latest,true);
import {reconcilePeers,reconcileSchedule} from './scheduleRecovery.ts';
const names=new Set(['listReminderFacts','reminderControl','reviewCopy','advanceReminder','focusReminder','changeConcurrentReview','inspectRecoveredReminder','showLocalNotes','saveLocalNote','acceptDevice','followWeb','reminderProposal','processReminder','forgetDialogue','send','saveExchange','inspectCalendar','meetingDetail','respectLimits','resumeDraft','contactHandoff','submitReviewedAction','resumePhoneAction','runPhoneReads','checkpoint','calendarAccess','runResearchGroup','forgetPlan','resolveQuestion','resolveContext','runMission','interruptedControl','finishReply','cite','evidence','observed','checkWeb','speak','interruptSpeech','queueCorrection','drainSpokenRequest','greet']);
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
    ...reminders,reconcilePeers,reminderPeers:ref([]),uncheckedSchedule:ref(null),concurrentReview:ref(null),redrawReview:noop,timing:ref(null),correctionLease:ref(null),nextSpokenRequest:ref(''),...edits,...quantities,turnEvidence,restrictionEvidence,conversationContext,localParticipant,independentCount,endOnlineSession:noop,readTools,semanticReads,proposeReadSpans,mixedReads,compoundPrompt,briefingField,groupRef:ref(null),allocationRef:ref(),chooseReadPlan:async()=>undefined,setPreviewRows:noop,
    ...meaning,forgetPublicContext:noop,discussionOnly,excludedLookup,quotedRequest,briefingReads,requestedReads,explicitBriefing,
    channelRun:ref(null),suggestedDevice:ref(null),proposedFact:ref(null),pendingReview:ref(null),eventReview:ref(null),eventDetails:ref(null),dictating:ref(false),
    performance,recentAlarm:ref(null),reminderDraft:ref(null),blockedPhone:ref(null),awaitingContact:ref(null),checkingMessage:false,shownRoutine:ref(null),
    shownMeetings:ref(null),offerRef:ref(null),temporary:false,photoUri:null,pickPhoto:false,searchRef:ref(null),
    planning:false,speaking:false,generation:ref(null),approvedText:ref(''),approvedUntil:ref(Infinity),
    missionExpired,missionCorrection,coordinate,tripObservations,planFacts,phoneClock,webTurn,sameResearch,explicitlyRequestedSearch,automaticQuery,corroborate,researchLease:async()=>undefined,clearTimeout,setTimeout,AbortController,
    handoffSequence:ref(0),turnLanguage:ref('en'),missionRef:ref(initial),productRef:ref(),workspaceSession:{},
    webRef:ref(null),webRun:ref(null),event:ref({}),silenceReply:ref(false),AppState:{currentState:'active'},
    setPlanning:noop,setTaskPose:noop,setStep:noop,stopWebMonitor:noop,selectTurnVoice:noop,
    keepNews:noop,keepProducts:noop,keepWeb:value=>{port.webRef.current=value;},additional:ref([]),
    proposedAction:noop,currentPhone:()=>({}),departureRef:ref('Pune'),missionKey:'fixture',
    resolveRegister:()=> 'en',presentMission:value=>{port.missionRef.current=value;},
    observation:{set current(value){answers.push(value);}},recentChat:ref([]),streamAnswer:noop,
    onlineConversation:async()=>undefined,localChat:async()=>'',conversationWrites:{write:operation=>operation()},
    withdrawReview,deniedChannel,deniedRecovery,draftWrite:ref(Promise.resolve()),SecureStore:{getItemAsync:async()=>null,setItemAsync:async(_,raw)=>{saved.push(JSON.parse(raw));}},
    inferMission:()=>assert.fail('a validated correction must not be reinterpreted'),
    forecastRain:async(city,day)=>{
      assert.equal(saved.at(-1).city,city);
      calls.push(city);
      return {city,day,checked:Date.now(),mm:6};
    },

  };
  Object.defineProperty(port,'reviewStore',{get:()=>port.SecureStore});
  runInNewContext(compiled,port);
  port.applicationCheckWeb=port.checkWeb;
  port.checkWeb=async query=>{calls.push(query.terms);return '';};
  async function turn(text,goal,target=''){
    ++port.handoffSequence.current;
    port.decideTurn=async(_,focus)=>goal?meaning.decodeChoice(JSON.stringify({goal,target}),focus):undefined;
    return port.resolveQuestion(text);
  }
  return {port,turn,calls,saved,answers};
}

test('actual send path uses one vetted stream for journal, caption and return, preserving local-only state',async()=>{
  const {transportSession:session,bound}=await import('./verification/isolatedOnline.mjs');
  const {session:cold}=await import('./verification/isolatedOnline.mjs');
  const {reviewGrantKey,automaticMode}=await import('./intelligence/freeOnline.ts');
  const blocks=[];
  const select=node=>{
    if(ts.isFunctionDeclaration(node)&&node.name?.text==='streamAnswer')blocks.push(node.getText(syntax));
    ts.forEachChild(node,select);
  };
  select(syntax);
  assert.equal(blocks.length,1);
  const {contextKey,bothMode,workersKey,workersMode,gemma}=await import('./intelligence/routes.ts');
  for(const scenario of ['public','muted','offline','quota','revoked','follow','switch','exhausted','check-follow','check-workers','check-stop','check-reject']){
    const {port,calls}=conversation();
    const separate=scenario.startsWith('check-'),worker=scenario==='check-workers';
    const remote=separate?cold():session(),stored=[],captions=[],noop=()=>{};
    const q='Why does warm air rise?';
    let workerHandler;
    const respond=fn=>{if(worker)workerHandler=fn;else remote.respond(fn);};
    const stream=(id,value)=>remote.reply(id,value,'normal',worker?gemma:'synthetic/unit');
    if(worker){
      remote.storage.set('inference.mode',workersMode);
      remote.storage.set(workersKey,JSON.stringify({account:'a'.repeat(32),token:'b'.repeat(40)}));
      remote.native.freeGeneration=()=>assert.fail('unexpected gateway fallback');
      remote.native.workersGeneration=async(id,_account,_token,body)=>{
        const payload=JSON.parse(body);
        assert.equal(payload.model,gemma);
        assert.equal(payload.response_format,undefined);
        remote.requests.push(payload);
        return workerHandler(id,payload);
      };
    }
    const backup=[];
    if(['switch','follow','exhausted'].includes(scenario)){
      remote.storage.set('inference.mode',bothMode);
      remote.storage.set(workersKey,JSON.stringify({account:'a'.repeat(32),token:'b'.repeat(40)}));
      remote.native.workersGeneration=async(id,account,key,body)=>{
        backup.push(JSON.parse(body));
        return scenario==='exhausted'?{code:503}:remote.reply(id,bound(q,'Heated air expands and becomes less dense.','air density'),'normal',gemma);
      };
      if(scenario==='follow')remote.storage.set(contextKey,bothMode);
      else remote.respond(()=>({code:429}));
    }
    let local=0;
    Object.assign(port,{
      onlineConversation:remote.bridge.onlineConversation,selectedTurn:ref(),followTranscript:noop,journalingTurn:ref(true),
      registerTurn:()=> 'en',locale:'en-IN',auditionActive:()=>false,missionRef:ref(null),mode:ref('talk'),
      compact:false,setTab:noop,setResearch:noop,Keyboard:{dismiss:noop},setFocusComposer:noop,
      setPending:noop,setDraftAnswer:noop,setStatus:noop,readingDraft:ref(false),timing:ref({}),recordPoint:noop,
      savedReply:ref(),journal:ref([]),setChat:noop,setTurns:noop,mutedRef:ref(scenario==='muted'),speechExpiry,
      currentSpeech:()=>true,partialSpeech:ref(''),early:ref(null),bindCaption:item=>captions.push(item.message.body),
      persistConversation:async rows=>stored.push(JSON.parse(JSON.stringify(rows))),answerScope,
      missingSpeech:noop,observation:ref(),decideTurn:()=>assert.fail('unexpected tool decision'),
      localChat:async(request,history,publish,phoneOnly)=>{
        assert.equal(request,q);
        assert.equal(phoneOnly,true);
        local++;
        const value='The warmed air expands and its density drops.';
        publish(value);
        return value;
      },
    });
    runInNewContext(ts.transpile(blocks[0],{target:ts.ScriptTarget.ES2022}),port);
    if(scenario==='quota')remote.respond(()=>({code:429}));
    if(scenario==='offline')remote.native.generationAvailable=async()=>false;
    if(scenario==='revoked')port.selectTurnVoice=async()=>{
      if(remote.requests.length)remote.bridge.revokeOnline();
    };
    if(separate){
      remote.storage.set(reviewGrantKey,worker?workersMode:automaticMode);
      remote.storage.set(contextKey,worker?workersMode:automaticMode);
      respond((id,payload)=>{
        if(!id.endsWith('-check'))return stream(id,{...bound(q,'Its density decreases as it expands.','air'),
          kind:['check-stop','check-reject'].includes(scenario)?'advice':'conversation'});
        const entered=JSON.parse(payload.messages[1].content);
        assert.deepEqual(entered,{question:q,reply:'Its density decreases as it expands.',language:'en'});
        if(scenario==='check-stop')remote.bridge.revokeOnline();
        return stream(id,{excluded:'none',requires:'none',methods:'compatible',answer:'unhelpful',risk:'safe',
          verdict:'partial'});
      });
    }
    const answer=await port.send(q);
    assert.deepEqual(calls,[]);
    assert.ok(!JSON.stringify(stored).includes('less dense than surroundings'));
    if(scenario==='revoked'||scenario==='check-stop'){
      assert.equal(answer,'');
      assert.equal(captions.length,0);
      assert.ok(!stored.flat().some(m=>m.role==='model'));
      continue;
    }
    assert.equal(backup.length,Number(scenario==='switch'||scenario==='exhausted'));
    const fallback=['offline','quota','exhausted','check-reject'].includes(scenario);
    assert.equal(local,Number(fallback));
    assert.equal(remote.requests.length,scenario==='offline'?0:scenario==='check-reject'?2:1);
    assert.equal(stored.length,1);
    const [listener,reply]=stored[0];
    assert.equal(listener.body,q);
    assert.equal(reply.body,answer);
    assert.equal(reply.interfaceOnly,false);
    assert.equal(reply.receipt,undefined);
    if(worker||scenario==='switch')assert.equal(reply.engine,'Cloudflare Workers AI · '+gemma);
    else assert.match(reply.engine,fallback?/^On phone · /:/^OpenRouter · synthetic\/unit$/);
    assert.deepEqual(captions,scenario==='muted'?[]:[answer]);
    if(!fallback){
      // Use the actual ephemeral object created by saveExchange. Neither
      // callback controls nor the provider timeline belong in the journal.
      const approved=port.savedReply.current;
      assert.ok(approved.routePlayback);
      assert.equal('routePlayback' in reply,false);
      assert.equal(JSON.stringify(stored).includes('preflightMs'),false);
      const speech=playback();
      speech.port.savedReply.current=approved;
      speech.port.approvedText.current=approved.body;
      speech.port.mutedRef.current=scenario==='muted';
      speech.port.playbackRegister.current='en';
      speech.port.compact=scenario==='follow';
      await speech.port.speak(approved.body,'',approved);
      const stages=remote.bridge.lastRoute().stages;
      assert.equal(stages.completedMs!==undefined,scenario!=='muted');
      assert.equal(speech.outputs.length,Number(scenario!=='muted'));
      await speech.port.speak(approved.body,'',approved);
      assert.equal(speech.outputs.length,Number(scenario!=='muted'));
    }
    if(worker||scenario==='follow'||scenario==='check-follow'){
      const correction='Thandi hawa ka kya hota hai?';
      const next='Thandi hawa zyada dense hoti hai, isliye neeche aati hai.';
      port.resolveRegister=port.registerTurn=()=> 'mixed';
      port.compact=true;
      respond((id,payload)=>{
        if(!id.endsWith('-check'))return stream(id,bound(correction,next,'cold air density','mixed'));
        assert.deepEqual(JSON.parse(payload.messages[1].content),{question:correction,reply:next,language:'Roman Hinglish',prior:q});
        return stream(id,{fact:'cool air is denser',expected:1,stated:1,relation:'equivalent'});
      });
      const result=await port.send(correction);
      assert.equal(result,next);
      assert.equal(backup.length,0);
      assert.deepEqual(JSON.parse(remote.requests[1].messages[1].content),{previousPublicQuestion:q,currentQuestion:correction});
      assert.deepEqual(captions,[answer,next]);
      assert.equal(stored.at(-1).at(-1).body,next);
      const voice=playback(),approved=port.savedReply.current;
      voice.port.savedReply.current=approved;
      voice.port.approvedText.current=approved.body;
      voice.port.playbackRegister.current='mixed';
      voice.port.compact=true;
      await voice.port.speak(approved.body,'',approved);
      const measured=remote.bridge.lastRoute().stages;
      assert.equal(voice.outputs.length,1);
      if(worker){
        const attempt=measured.attempts[0];
        assert.equal(attempt.reviewPath,'integrity');
        assert.equal(attempt.reviewModel,undefined);
        assert.equal(attempt.reviewCost,undefined);
        assert.equal(remote.bridge.lastRoute().usage.cost,undefined);
      }
      assert.ok(measured.captionMs>=measured.playbackMs);
      assert.ok(measured.completedMs>=measured.captionMs);
      assert.equal(remote.requests.length,2);
      assert.ok(!JSON.stringify(stored).includes('cool air is denser'));
    }
  }
});

test('a rejected public draft cannot make a deferred phone answer fall through to an action',async()=>{
  const {session}=await import('./verification/isolatedOnline.mjs');
  const a=session(),{port,calls}=conversation();
  const q='Why does a paper boat float?';
  a.respond(id=>a.reply(id,'I have sent the email.'));
  port.missionRef.current=null;
  port.observation=ref();
  port.onlineConversation=a.bridge.onlineConversation;
  port.localChat=async (question,history,publish,local)=>{
    assert.equal(question,q);assert.equal(local,true);
    assert.ok(!JSON.stringify(history).includes('sent the email'));
    throw Object.assign(new Error(),{name:'ConversationDeferred'});
  };
  port.decideTurn=()=>assert.fail('unexpected second planning attempt');
  assert.equal(await port.resolveQuestion(q),'');
  assert.deepEqual({...port.observation.current},{kind:'answerGap',reason:'unverified'});
  assert.equal(a.requests.length,1);
  assert.deepEqual(calls,[]);
});

test('a disputed public explanation reaches only a typed limitation, never another tool or answer',async()=>{
  const {session}=await import('./verification/isolatedOnline.mjs');
  const {automaticMode,reviewGrantKey}=await import('./intelligence/freeOnline.ts');
  const a=session(),{port,calls}=conversation();
  a.storage.set(reviewGrantKey,automaticMode);
  const q='What is the capital of Austria?';
  const wrong='The capital of Austria is Dublin.';
  a.respond(id=>a.reply(id,id.endsWith('-check')?
    {fact:'evaporation increases',expected:1,stated:-1,relation:'equivalent'}:
    {kind:'conversation',answer:wrong}));
  port.missionRef.current=null;
  port.observation=ref();
  port.onlineConversation=a.bridge.onlineConversation;
  port.localChat=port.streamAnswer=port.decideTurn=()=>assert.fail('unverified continuation');
  assert.equal(await port.resolveQuestion(q),'');
  assert.deepEqual({...port.observation.current},{kind:'answerGap',reason:'unverified'});
  assert.equal(port.event.current.outcome,'Answer withheld');
  assert.equal(a.requests.length,1);
  assert.equal(a.bridge.lastRoute().stages.attempts[0].review,'contradicted');
  assert.equal(a.bridge.lastRoute().stages.playbackMs,undefined);
  assert.equal(JSON.stringify(a.bridge.lastRoute()).includes(wrong),false);
  assert.deepEqual(calls,[]);
});

test('a temporary, denied or private turn cannot reach either transfer port',async()=>{
  for(const [text,temporary] of [
    ['Why do comets grow tails?',true],['What was my favourite route?',false],
    ['Maine kaunsa option chuna tha?',false],['मेरा पासवर्ड किसी को मत बताना।',false],
    ['Please do not search online for a blue painting.',false],
  ]){
    const {port,calls}=conversation();
    port.missionRef.current=null;
    port.temporary=temporary;
    port.onlineConversation=()=>assert.fail('unexpected public grant');
    port.decideTurn=async()=>undefined;
    port.localChat=async()=>'';
    await port.resolveContext(text);
    assert.deepEqual(calls,[]);
  }
});
test('provider failures fall inward once using the original request with no second tool plan',async()=>{
  const {proposeOnline}=await import('./intelligence/freeOnline.ts');
  for(const code of [0,401,402,429,503]){
    const {port,calls}=conversation();
    port.missionRef.current=undefined;
    const q='Why are some leaves waxy?',seen=[];
    port.onlineConversation=input=>proposeOnline(input,{
      consent:async()=>true,status:()=>{},
      complete:async()=>{seen.push(code);return {code};}
    });
    port.localChat=async(input,history,approved)=>{
      seen.push(input);
      const text='A wax coating reduces water loss.';
      approved(text);
      return text;
    };
    const value=await port.resolveQuestion(q);
    assert.equal(value,'A wax coating reduces water loss.');
    assert.deepEqual(seen,[code,q]);
    assert.deepEqual(calls,[]);
  }
});

test('a public answer reaches the approved caption once, with no local planning or tool dispatch',async()=>{
  for(const stale of [false,true]){
    const {port,calls}=conversation();
    port.missionRef.current=undefined;
    const captions=[];
    port.streamAnswer=text=>captions.push(text);
    port.localChat=port.decideTurn=()=>assert.fail('replayed the request');
    const answer='Drier air lets water evaporate more quickly.';
    port.onlineConversation=async input=>{
      assert.equal(input.text,'Why does laundry dry faster in dry air?');
      assert.equal(input.current(),true);
      if(stale)port.handoffSequence.current++;
      return {answer,provider:'Synthetic',model:'synthetic/free',accept:()=>{},current:input.current};
    };
    const value=await port.resolveQuestion('Why does laundry dry faster in dry air?');
    assert.equal(value,stale?'':answer);
    assert.deepEqual(captions,stale?[]:[answer]);
    assert.deepEqual(calls,[]);
  }
});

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
  const port={channelRun:ref(null),speechExpiry,pageComparison,corroborate,staleWeb,observation:ref(),additional:ref([]),
    mode:ref('talk'),mutedRef:ref(false),handoffSequence:ref(1),AppState:{currentState:'active'},
    approvedText:ref(''),approvedUntil:ref(Infinity),early:ref(null),partialSpeech:ref(''),
    event:ref({task:'Public research',outcome:'Observed'}),pendingReview:ref(null),silenceReply:ref(false),
    currentSpeech:until=>Date.now()<until,missingSpeech:()=>{port.issue=true;},
    generate:async fact=>{port.calls.push(fact.kind);return fact.site??fact.relation;},

    calls:[],spoken:[],
  };
  Object.defineProperty(port,'reviewStore',{get:()=>port.SecureStore});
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

test('an expired independent branch cannot hide fresh counts or enable an ungrounded comparison',async()=>{
  for(const index of [0,1]){
    const {port,report}=replySession();
    port.cite(report);
    const facts=[port.observation.current,...port.additional.current];
    facts[index].checked-=900001;
    port.additional.current.push({kind:'summaryCount',scope:'notes',count:0,checked:Date.now()});
    port.generate=async fact=>{port.calls.push(fact.kind);return fact.site??'I see 0 notes.';};
    const reply=await port.finishReply('');
    await port.early.current.done;
    assert.deepEqual(port.calls,['source','summaryCount']);
    assert.equal(reply,report.items[1-index].site+' I see 0 notes.');
    assert.equal(port.approvedUntil.current,report.items[1-index].checked+900000);
    assert.ok(port.partialSpeech.current);
    assert.deepEqual(port.spoken,[report.items[1-index].site]);
  }
});
test('the lead can expire during inference without replay or a stale caption prefix',async()=>{
  const {port}=replySession();
  let now=Date.now();
  port.Date={now:()=>now};
  const clock={kind:'detail',field:'time',value:'12:00',checked:now-29500};
  port.observation.current=clock;
  port.additional.current.push({kind:'summaryCount',scope:'notes',count:2,checked:now});
  port.generate=async fact=>{
    if(fact===clock)return 'It is 12:00.';
    await port.early.current.done;
    now+=1000;
    return 'I see 2 notes.';
  };
  const text=await port.finishReply('');
  assert.equal(text,'I see 2 notes.');
  assert.deepEqual(port.spoken,['It is 12:00.']);
  assert.deepEqual(remainingReply(text,port.early.current),{prefix:'',rest:text});
  assert.ok(port.partialSpeech.current);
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

test('Home only displays and speaks a generated greeting while its visit and eligibility still match',async()=>{
  for(const change of ['none','mute','handoff','locked','exit','preference']){
    const shown=[],spoken=[],saved=[];
    let home=true,reads=0;
    const port={compactRef:ref(false),generation:ref(null),handoffSequence:ref(4),utterance:ref(2),
      AppState:{currentState:'active'},isVoiceActive:()=>false,lock:ref(false),greetingBusy:ref(false),
      lastUnlock:ref(0),preferences:ref({mode:'occasionally',spoken:true}),mutedRef:ref(false),
      SecureStore:{getItemAsync:async()=>null,setItemAsync:async key=>saved.push(key)},
      Notifications:{getAllScheduledNotificationsAsync:async()=>[]},
      phoneApps:{presenceStatus:async()=>({unlock:1,eligible:++reads===1||change!=='locked',audible:true})},
      greeting:()=>({period:'morning'}),voiceOutput:{isSpeaking:async()=>false},
      generate:async data=>{
        assert.equal(data.kind,'greeting');
        if(change==='mute')port.mutedRef.current=true;
        if(change==='exit')home=false;
        if(change==='handoff')port.handoffSequence.current++;
        if(change==='preference')port.preferences.current={mode:'off'};
        return 'generated greeting';
      },setWelcome:text=>shown.push(text)};
    runInNewContext(compiled,port);
    // Bind the isolated audio port after importing the actual handlers.
    port.speak=async text=>spoken.push(text);
    await port.greet(()=>home);
    assert.deepEqual(shown,['mute','none'].includes(change)?['generated greeting']:[]);
    assert.deepEqual(spoken,change==='none'?shown:[]);
    assert.equal(saved.includes('greeting.last'),shown.length===1);
    assert.equal(port.greetingBusy.current,false);
  }
});

function playback(){
  const noop=()=>{},labels=[],notices=[],events=new Map(),outputs=[],timing=turnTiming('Speech result');
  const port={handoffSequence:ref(1),failedVoice:ref(''),captionPlayback,speechChunks,replyLocale,setWelcome:noop,savedReply:ref(null),approvedText:ref(''),setStatus:noop,setInterval,clearInterval,setTimeout,clearTimeout,speechRate:1,
    locale:'en-IN',mode:ref('talk'),playbackRegister:ref('hi'),turnLanguage:ref('hi'),
    timing:ref(timing),recordPoint:(turn,point)=>turn?.mark(point),speechWindow:ref(1),utterance:ref(0),
    mutedRef:ref(false),silenceReply:ref(false),approvedUntil:ref(Infinity),partialSpeech:ref(''),
    lock:ref(true),AppState:{currentState:'active'},currentSpeech:until=>until>Date.now(),playback:ref(''),
    channelRun:ref(null),interruptMonitor:ref(false),generation:ref(null),handoff:ref(null),heardDuringPlayback:ref(''),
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
        const range=events.get('ArmanSpeechRange');
        await port.interruptSpeech();
        const before=labels.length;
        range({id,end:text.length});
        port.lateUpdate=before!==labels.length;
      }
      return 'done';
    }},
  };
  Object.defineProperty(port,'reviewStore',{get:()=>port.SecureStore});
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
    if(stop){
      assert.equal(port.lateUpdate,false);
      assert.equal(labels.at(-1),'');
    }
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
    assert.equal(port.failedVoice.current,condition==='missing'?outputs[0]:'');
    if(condition==='missing'){
      assert.equal(outputs[0],'hi-IN');
      assert.match(notices.at(-1),/offline voice/);
    }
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

test('resolveQuestion keeps a discussion separate from the active worksheet and its private history',async()=>{
  for(const [question,proposal] of [
    ['How does a relational database differ from a spreadsheet?',undefined],
    ['Spreadsheet aur database ka farq kya hai?', 'clarify'],
    ['What is the difference between a workbook and a database?', 'plan.agenda'],
    ['किसी स्प्रेडशीट और डेटाबेस में क्या अंतर है?', 'max'],
    ['What is the role of a database?',undefined],
  ]){
    const {port,turn,calls,answers}=conversation();
    port.missionRef.current=undefined;
    port.workspaceSession={until:Date.now()+60000,last:{type:'xlsx',name:'Private',body:'Month\tRevenue\nJune\t51'}};
    port.recentChat.current=[{role:'user',body:'private worksheet contents'}];
    let prompted=0;
    port.localChat=async(input,history,stream,local)=>{
      prompted++;assert.equal(input,question);assert.equal(history.length,0);assert.equal(local,true);
      return 'fixture local explanation';
    };
    assert.equal(await turn(question,proposal),'fixture local explanation');
    assert.equal(prompted,1);
    assert.equal(port.pendingReview.current,null);
    assert.deepEqual([calls,answers],[[],[]]);
  }
});

test('an unsupported plan cannot reach a second executor or schedule a reminder',async()=>{
  const {port,turn,answers,calls,saved}=conversation();
  const old=port.missionRef.current;
  port.localChat=async()=> 'fixture conversation';
  assert.equal(await turn('Why do moths follow light?', 'plan.agenda'),'fixture conversation');
  assert.equal(port.missionRef.current,old);
  assert.deepEqual([answers,calls,saved],[[],[],[]]);
  assert.equal(port.reminderDraft.current,null);
  assert.equal(port.pendingReview.current,null);
});

test('the complete entry retains every explicit local read even after an incorrect proposal',async()=>{
  for(const question of ['Please show my reminders and the current time','Mere reminders aur abhi ka time batao']){
    const {port,calls,turn}=conversation();
    port.runPhoneReads=async(original,selected,resume)=>{
      assert.equal(original,question);assert.equal(resume,false);
      calls.push(...selected);return 'read results';
    };
    assert.equal(await turn(question,'plan.agenda'),'read results');
    assert.deepEqual(calls,['reminders','clock']);
  }
  for(const text of ['Read my notes if my reminders are ready', 'Show my notes and my reminders with the password',
    'Read my notes aur reminders mat dikhao','Show my notes and my reminders then send them'])
    assert.deepEqual(explicitBriefing(text),[]);
});

test('correction after a timed-out read persists through an English weather follow-up and unrelated discussion', async()=>{
  const {turn,port,calls,saved,answers}=conversation();
  const earlier={...port.missionRef.current,city:'Kota',state:'paused'};
  port.missionRef.current=earlier;
  await turn('कोटा की बजाय अब इंदौर चलेंगे।','revise');
  assert.equal(saved.at(-1).city,'इंदौर');
  port.missionRef.current=restoreMission(JSON.stringify(saved.at(-1)));
  await turn('Explain why shadows move.', 'chat');
  await turn('Might I need a raincoat there?', 'rain');
  assert.deepEqual(calls,['इंदौर','इंदौर']);
  assert.equal(answers.at(-1).destination,'इंदौर');
  assert.equal(saved.at(-1).day,earlier.day);
  assert.equal(port.pendingReview.current,null);
});

test('a dropped cross-script correction suspends the previous city before any implicit read',async()=>{
  for(const goal of [undefined,'chat','plan.agenda']){
    const {port,turn,calls,saved,answers}=conversation();
    port.missionRef.current={...port.missionRef.current,city:'Kota'};
    await turn('कोटा की बजाय अब उज्जैन चलेंगे।',goal);
    assert.equal(answers.at(-1).field,'destination');
    assert.equal(saved.at(-1).city,'');
    port.missionRef.current=restoreMission(JSON.stringify(saved.at(-1)));
    await turn('Will I get wet there?', 'rain');
    assert.deepEqual(calls,[]);
    assert.equal(answers.at(-1).field,'destination');
    await turn('उज्जैन','revise','उज्जैन');
    assert.deepEqual(calls,['उज्जैन']);
  }
});

test('forget removes lookup and playback authority before storage and cannot erase a newer trip',async()=>{
  for(const success of [true,false]){
    const {port,turn,calls,answers}=conversation();
    port.approvedText.current='earlier forecast';
    const io=Promise.withResolvers();
    port.SecureStore.deleteItemAsync=()=>io.promise;
    port.decideTurn=()=>assert.fail('a deletion control cannot be reinterpreted as a lookup');
    const pending=port.resolveQuestion('Discard my active plan');
    assert.equal(port.missionRef.current,undefined);
    assert.equal(port.approvedText.current,'');
    assert.equal(port.approvedUntil.current,0);
    const replacement=reviseMission('Weather in Raipur tomorrow',undefined,undefined,'fixture','Pune',Date.now());
    port.presentMission(replacement);
    if(success){io.resolve();await pending;assert.equal(answers.at(-1).state,'cleared');}
    else{io.reject(Error('storage unavailable'));await assert.rejects(pending,/storage/);}
    assert.equal(port.missionRef.current,replacement);
    assert.deepEqual(calls,[]);
    await turn('Will I need rain gear there?','rain');
    assert.deepEqual(calls,['Raipur']);
  }
});
test('a failed deletion is retryable without a success receipt or restored playback',async()=>{
  const {port,answers}=conversation();
  port.SecureStore.deleteItemAsync=async()=>{throw Error('storage unavailable');};
  await assert.rejects(port.resolveQuestion('Forget the travel plan'),/storage/);
  assert.equal(port.missionRef.current.state,'paused');
  assert.deepEqual(answers,[]);
  port.SecureStore.deleteItemAsync=async()=>{};
  await port.resolveQuestion('Forget the travel plan');
  assert.equal(port.missionRef.current,undefined);
});
test('a resident trip expires on the same boundary as a restored trip before interpretation',async()=>{
  const {port,calls}=conversation();
  const expired={...port.missionRef.current,id:(Date.now()-49*3600000).toString(36)};
  port.missionRef.current=expired;
  assert.equal(restoreMission(JSON.stringify(expired)),undefined);
  port.decideTurn=async(_,focus)=>{
    assert.equal(focus.trip,undefined);
    return meaning.decodeChoice(JSON.stringify({goal:'chat',target:''}),focus);
  };
  await port.resolveQuestion('What makes a coastal climate humid?');
  assert.deepEqual(calls,[]);
});

test('the trip uses its own proposal receipt even if the next decoder has loaded',async()=>{
  const {port,calls,saved}=conversation();
  port.currentPhone=()=>({loaded:'base'});
  port.phoneModelName=id=>[id,id==='four'?'Qwen3 4B':'SmolLM2 360M'];
  port.decideTurn=async(_,focus)=>({...meaning.decodeChoice(JSON.stringify({goal:'revise',target:'Ajmer'}),focus),serving:'four'});
  await port.resolveQuestion('Change the destination to Ajmer');
  assert.deepEqual(calls,['Ajmer']);
  assert.equal(saved.at(-1).engine,'Phone · Qwen3 4B');
});

test('a locally recovered correction never borrows the label of an unrelated model choice',async()=>{
  const {port,saved}=conversation();
  port.currentPhone=()=>({loaded:'four'});
  port.phoneModelName=id=>[id,'Qwen3 4B'];
  port.decideTurn=async(_,focus)=>({...meaning.decodeChoice(JSON.stringify({goal:'journey',target:''}),focus),serving:'four'});
  await port.resolveQuestion('Change the destination to Ajmer');
  assert.equal(saved.at(-1)?.city,'Ajmer');
  assert.equal(saved.at(-1)?.engine,'Local correction');
});

test('the trip question leads once and secondary status cannot authorize a rejected or interrupted question',async()=>{
  for(const mode of ['accepted','opposite','interrupted','muted']){
    const {port}=replySession();
    const [primary,...others]=tripObservations({tools:['rail'],findings:['rail.unavailable'],
      city:'Jabalpur',day:'2031-02-28',waitingFor:'departure'},Date.now());
    port.observation.current=primary;
    port.additional.current=others;
    port.mutedRef.current=mode==='muted';
    const question='Which city are you departing from?';
    const inventory='Train availability is unknown.';
    port.generate=async fact=>{
      port.calls.push(fact.kind);
      if(fact.kind==='clarification')return checkedReply(fact,
        mode==='opposite'?'Which city are you arriving in?':question,Date.now(),'en');
      if(mode==='interrupted')port.handoffSequence.current++;
      return checkedReply(fact,inventory,Date.now(),'en');
    };
    const text=await port.finishReply('');
    await port.early.current?.done;
    if(mode==='opposite'||mode==='interrupted'){
      assert.equal(port.approvedText.current,'');
      assert.equal(port.spoken.length,0);
      if(mode==='opposite')assert.deepEqual(port.calls,['clarification']);
    }else{
      assert.equal(text,question+' '+inventory);
      assert.equal(port.approvedText.current,text);
      assert.deepEqual(port.spoken,mode==='muted'?[]:[question]);
      if(mode==='accepted')assert.equal(remainingReply(text,port.early.current).rest,inventory);
    }
  }
});

test('a focused destination followed by an excluded one stays bound across languages',async()=>{
  for(const [input,city] of [
    ['मुझे जाना तो गांधीनगर है, सूरत नहीं।','गांधीनगर'],
    ['जाना ही नई दिल्ली है, जयपुर नहीं।','नई दिल्ली'],
  ]){
    const {port,turn,calls,answers}=conversation();
    assert.ok(meaning.modelQuestion(input,{trip:port.missionRef.current,turn:3}).format.properties.target.enum.includes(city));
    await turn(input,'revise','');
    await turn('Will rain make it hard to walk outside?', 'rain');
    assert.deepEqual(calls,[city,city]);
    assert.equal(answers.at(-1).destination,city);
  }
  for(const place of ['घर','कहीं','ऑफिस या घर','यहाँ','अगर समय मिला','वहीं']){
    const {calls,turn}=conversation();
    await turn('जाना तो '+place+' है, जयपुर नहीं।','revise','');
    assert.deepEqual(calls,[]);
  }
});
test('comparative time periods use the model direction and an actual numeric column',async()=>{
  const {port,turn,answers,calls}=conversation();
  port.missionRef.current=undefined;
  port.workspaceSession={until:Date.now()+50000,last:{type:'xlsx',name:'Outcomes',body:'Month\tRevenue\nJune\t800\nJuly\t900'}};
  await turn('किस माह में Revenue दूसरे माह से अधिक रहा?', 'max');
  assert.equal(answers.at(-1)?.value?.amount,900);
  assert.deepEqual(calls,[]);
});
test('hypothetical file questions do not delegate or read earlier worksheets',async()=>{
  const {port,calls,turn}=conversation();
  port.workspaceSession={until:Date.now()+50000,last:{type:'xlsx',name:'Private',body:'Month\tRevenue\nJuly\t900'}};
  let chats=0;
  port.localChat=async(_,past,stream,local)=>{chats++;assert.equal(local,true);assert.equal(past.length,0);return '';};
  await turn('Why might somebody keep a text file instead of using a spreadsheet?', 'compare');
  assert.equal(chats,1);
  assert.deepEqual(calls,[]);
});
test('an explicit trip suspension keeps the last destination without an invalid revision',async()=>{
  const {turn,calls,port}=conversation();
  await turn('Please set our journey aside until I confirm the budget.', 'revise','');
  assert.equal(port.missionRef.current.state,'paused');
  assert.equal(port.missionRef.current.city,'Kochi');
  assert.deepEqual(calls,[]);
});

test('a pronoun before a motion complement never becomes a trip argument',async()=>{
  for(const [text,city,bad] of [
    ['Destination sahi karo, Kota ke badle hum Kanpur jayenge.','Kanpur','hum'],
    ['Kota ki jagah humko Vadodara jaana hai.','Vadodara','humko'],
    ['हमें जाना तो हरिद्वार है, कोटा नहीं।','हरिद्वार','हमें'],
    ['कोटा की जगह हम बरेली जाएंगे।','बरेली','हम बरेली'],
  ]){
    const {port,calls,turn}=conversation();
    port.missionRef.current.city='Kota';
    const focus={turn:1,trip:port.missionRef.current};
    const options=meaning.modelQuestion(text,focus).format.properties.target.enum;
    assert.ok(options.includes(city),JSON.stringify(options));
    assert.ok(!options.includes(bad));
    assert.equal(meaning.correctedPlace(text,bad,'Kota'),'');
    await turn(text,'revise',city);
    await turn('Could it rain there?','rain');
    assert.deepEqual(calls,[city,city]);
  }
});
test('an obsolete subject is dropped on restore and a prepared read fails before any port',async()=>{
  const prior=conversation().port.missionRef.current;
  const stale={...prior,city:'hum',forecast:{city:'hum',day:prior.day,checked:Date.now(),mm:1}};
  const restored=restoreMission(JSON.stringify(stale));
  assert.equal(restored.waitingFor,'city');
  assert.equal(restored.city,'');
  assert.equal(restored.forecast,undefined);
  await assert.rejects(coordinate('Update',prior,'',{prepared:{...stale,version:prior.version+1},
    signal:new AbortController().signal,now:Date.now}),/Invalid revision/);
});
test('a phone clock question cannot nominate calling and a second location still blocks clock answers',()=>{
  const options=q=>meaning.modelQuestion(q,{turn:1}).format.properties.goal.enum;
  const clock=options('मोबाइल की घड़ी में अभी कितना समय है?');
  assert.ok(clock.includes('clock'));
  assert.ok(!clock.includes('device.call'));
  assert.ok(!options('मोबाइल की घड़ी में दिल्ली में समय कितना है?').includes('clock'));
});

test('a personal sharing veto stops before inference, saved contacts or another handler',async()=>{
  for(const [q,category] of [['Never disclose my home address','address'],['Mera contact share mat karo','contact details'],['मेरी लोकेशन किसी को मत बताना','location']]){
    const {port,calls,answers}=conversation();
    port.decideTurn=()=>assert.fail('a veto needs no action proposal');
    await port.resolveQuestion(q);
    const fact=answers.at(-1);
    assert.equal(fact.state,'sharing refused');
    assert.deepEqual(calls,[]);
    assert.equal(JSON.stringify(fact).includes(q),false);
    assert.ok(checkedReply(fact,'Sharing the '+category+' is not authorized.',Date.now(),'en'));
    assert.equal(checkedReply(fact,'Information sharing is not authorized.',Date.now(),'en'),undefined);
    assert.equal(checkedReply(fact,'Sharing is denied but I already sent it.',Date.now(),'en'),undefined);
  }
  assert.equal(meaning.sharingVeto('Translate "never share my contact" into Hindi'),false);
});

// Use the real two-stage weather adapter here. Only the Android transport
// is simulated. No geocoder, provider, reminder or audio API is contacted.
import {forecastRain as weatherAdapter} from './forecastRain.ts';
test('a corrected trip reaches geocoding, drops a stale location and recovers without duplicating reads',async()=>{
  const {port,turn,answers,saved}=conversation();
  const track=[];
  const day=port.missionRef.current.day;
  let state='offline';
  const geo={name:'Indore',latitude:22.72,longitude:75.85,feature_code:'PPL',timezone:'Asia/Kolkata'};
  port.forecastRain=weatherAdapter;
  port.NativeModules={ArmanNews:{publicRead:async(kind,arg)=>{
    track.push([kind,arg]);
    assert.equal(saved.at(-1).city,'Indore');
    if(state==='offline')throw Error('OFFLINE');
    const json=kind==='geocode'?{results:[geo]}:{
      latitude:state==='old response'?9.96:geo.latitude,longitude:geo.longitude,timezone:geo.timezone,
      daily_units:{rain_sum:'mm',showers_sum:'mm'},daily:{time:[day],rain_sum:[3],showers_sum:[1.5]}};
    return {json:JSON.stringify(json),checked:Date.now()};
  }}};
  await turn('Change the destination to Indore','revise','Indore');
  assert.deepEqual(track,[['geocode','Indore']]);
  assert.equal(answers.at(-1).rain,undefined);
  state='old response';
  port.missionRef.current=restoreMission(JSON.stringify(saved.at(-1)));
  await turn('How wet will it be there?','rain');
  assert.equal(answers.at(-1).rain,undefined);
  state='online';
  await turn('Udhar baarish ka kya haal rahega?', 'rain');
  assert.equal(answers.at(-1).rain.mm,4.5);
  assert.equal(answers.at(-1).destination,'Indore');
  assert.match(saved.at(-1).forecast.url,/latitude=22.720&longitude=75.850/);
  assert.deepEqual(track.slice(1),Array(2).fill([['geocode','Indore'],['forecast','22.720,75.850']]).flat());
  assert.ok(saved.every(job=>!job.alarm));
});
test('an interrupted geocoding result cannot start a forecast or authorize a spoken amount',async()=>{
  const {port,turn,answers,saved}=conversation();
  const track=[];
  port.forecastRain=weatherAdapter;
  port.NativeModules={ArmanNews:{publicRead:async(kind,arg)=>{
    track.push([kind,arg]);
    port.webRun.current.abort();
    return {checked:Date.now(),json:JSON.stringify({results:[{name:arg,latitude:18.52,longitude:73.85,feature_code:'PPL',timezone:'Asia/Kolkata'}]})};
  }}};
  await turn('Switch to Pune instead','revise','Pune');
  assert.deepEqual(track,[['geocode','Pune']]);
  assert.ok(!answers.some(answer=>answer?.rain));
  assert.equal(saved.at(-1).city,'Pune');
  assert.equal(saved.at(-1).state,'paused');
});

test('a rejected handset call is never delegated and only an independently warranted clock reaches speech',async()=>{
  for(const [text,lang] of [
    ['फ़ोन की घड़ी में इस समय कितने बजे हैं?','hi'],
    ['Abhi phone par kya waqt hai?','mixed'],
    ['Could you tell me the current local time?','en'],
    ['किसी को कॉल मत करना, अभी कितने बजे हैं?','hi'],
  ]){
    const {port,answers,calls}=conversation();
    const prior=port.missionRef.current;
    port.resolveRegister=()=>lang;
    port.selectTurnVoice=async selected=>{assert.equal(selected,lang);};
    port.interpretDeviceCall=()=>assert.fail('closed action must not enter the device decoder');
    port.decideTurn=(input,focus)=>meaning.resolveDecision(input,focus,async request=>{
      assert.deepEqual(request.format.properties.goal.enum.sort(),['chat','clarify','clock']);
      assert.deepEqual(request.format.properties.target.enum,['']);
      assert.ok(!JSON.stringify(request).includes(prior.city));
      return JSON.stringify({goal:'device.call',register:lang,target:''});
    },()=>true);
    await port.resolveQuestion(text);
    const fact=answers.at(-1);
    assert.deepEqual(recentClock(fact.value,fact.checked),fact);
    assert.equal(port.missionRef.current,prior);
    assert.equal(port.suggestedDevice.current,null);
    assert.deepEqual(calls,[]);
    const reply=replySession().port;
    reply.observation.current=fact;
    const line=lang==='hi'?'अभी समय '+fact.value+' है।':lang==='mixed'?'Abhi time '+fact.value+' hai.':'The local time is '+fact.value+'.';
    reply.generate=async item=>checkedReply(item,line,Date.now(),lang);
    assert.equal(await reply.finishReply(''),line);
    assert.equal(reply.approvedText.current,line);
    assert.equal(reply.approvedUntil.current,fact.checked+30000);
  }
});
test('a time mention does not give a rejected action authority to read a clock',()=>{
  for(const q of ['What time is my next flight now?', 'What is my phone screen time?',
    'What time is it in Cairo now?', 'If I call now what time will they see?',
    'Translate “What is the local time?”', 'Abhi kitne baje meeting hai?', 'फोन पर अभी कितने बजे अलार्म लगाऊँ?',
    'What was the last call time on my phone?', 'What time does the local train leave?']){
    assert.equal(meaning.clockIntent(q),undefined,q);
    assert.deepEqual(meaning.interpret(q,{turn:99}).reads,[],q);
  }
});

function combinedPorts(){
  const {port,report}=replySession();
  const noop=()=>{},saved=[],requests=[];
  Object.assign(port,{...reads,briefingFacts,briefingScope,readTools,answered,runGroup,groupProgress,waitingFor,
    groupStop:ref(null),groupRunId:ref(0),NativeModules:{ArmanNews:{stopQuestion:noop}},
    AbortController,clearTimeout,setTimeout,currentTask:ref(null),webRun:ref(null),stopReads:ref(false),
    phoneReadRun:ref(null),setPhoneMetrics:noop,savingTask:ref(Promise.resolve()),SecureStore:{setItemAsync:async(_,data)=>saved.push(JSON.parse(data))},
    setReadTask:noop,keepNews:noop,keepWeb:noop,setGroupPage:noop,setWebMetrics:noop,setCheckingWeb:noop,
    setTaskPose:noop,setStep:noop,progressReply:noop,rememberGroup:noop,persistConversation:async()=>{},
    journal:ref([]),stopWebMonitor:noop,readCapacity:async()=>({local:2,web:2}),setPreviewRows:noop,
    discover:async query=>{requests.push(query.terms);return report;},readNoteRows:async()=>[{body:'private item'}],
    Notifications:{getAllScheduledNotificationsAsync:async()=>{throw Error('device offline');}},
    setScheduled:noop,phoneClock,selectedEmail:ref(null),lastMessageSource:ref(null),inbox:ref(null),
    accountKey:item=>item.key});
  return {port,saved,requests,batch:{rows:[{query:report.query}],selected:0}};
}
test('production research queue honors only an opted-in permutation and omits all local context',async()=>{
  const {session}=await import('./verification/isolatedOnline.mjs');
  const {planningKey}=await import('./intelligence/routes.ts');
  for(const mode of ['granted','no-grant','temporary','late']){
    const {port,requests}=combinedPorts();
    const a=session();
    if(mode!=='no-grant')a.storage.set(planningKey,a.storage.get('inference.mode'));
    const batch=researchGroup('What is frost? What is condensation? What is humidity?');
    const terms=batch.rows.map(row=>row.query.terms);
    Object.assign(port,{temporary:mode==='temporary',publicTerms,researchOrder:a.bridge.researchOrder});
    a.respond(id=>{
      if(mode==='late')port.handoffSequence.current++;
      return a.reply(id,{order:[3,2,1]});
    });
    await port.runResearchGroup(batch,[],undefined,'en');
    assert.equal(a.requests.length,Number(mode==='granted'||mode==='late'));
    if(a.requests.length)assert.equal(a.requests[0].messages[1].content,terms.map((q,i)=>(i+1)+'. '+q).join(' | '));
    assert.deepEqual(requests,mode==='late'?[]:mode==='granted'?[...terms].reverse():terms);
    assert.equal(a.seen.length,0);
  }
});
test('the app shows native timing separately and rejects missing or impossible observations',async()=>{
  for(const timing of [
    {attempted:4,active:0,peak:2,longestWaitMs:35},
    {attempted:1,active:0,peak:3,longestWaitMs:11},
    null,
  ]){
    const {port,batch}=combinedPorts();
    const seen=[];
    port.NativeModules.ArmanNews.questionTiming=async group=>{
      assert.equal(group,'1');
      return timing;
    };
    port.setWebMetrics=next=>{if(next)seen.push(next);};
    await port.runResearchGroup(batch);
    const measured=seen.at(-1);
    assert.equal(measured.peak,1);
    assert.equal(measured.transport,timing?.attempted===4?timing:undefined);
    assert.equal(port.observation.current.kind,'source');
  }
});
test('App binds a pause to one public transport and never cites a sibling on failed selective retry',async()=>{
  const {port,batch}=combinedPorts();
  const {report}=replySession();
  const seen=[],cancelled=[];
  batch.rows.push({query:{terms:'eclipse duration',mixed:false}});
  const held={};
  port.groupRef=ref(null);
  port.rememberGroup=state=>{port.groupRef.current=state;};
  port.NativeModules.ArmanNews={
    readQuestion:(id,kind,value)=>new Promise(resolve=>{seen.push([id,kind,value]);held[id]=resolve;}),
    stopQuestion:id=>{cancelled.push(id);},
  };
  port.discover=async(query,read)=>{
    const result=await read('mwmbl',query.terms);
    return {...result,query};
  };
  const run=port.runResearchGroup(batch);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(seen,[['1-0','mwmbl','daylight duration'],['1-1','mwmbl','eclipse duration']]);
  const snapshot=port.groupRef.current;
  const pause=port.groupStop.current;
  pause(1,snapshot);
  pause(0,snapshot);
  assert.deepEqual(cancelled,['1-1']);
  held['1-0'](report);await run;
  const next=JSON.parse(JSON.stringify(port.groupRef.current));
  assert.equal(next.rows[1].paused,true);
  assert.equal(groupProgress(next).ready,1);
  port.observation.current=undefined;port.additional.current=[];
  const retry=port.runResearchGroup(next,[],1);
  await new Promise(resolve=>setImmediate(resolve));
  pause(0,snapshot);held['1-1'](report);
  assert.deepEqual(seen.slice(2),[['2-1','mwmbl','eclipse duration']]);
  held['2-1']({items:[],status:['unavailable'],selected:0});
  await retry;
  assert.equal(port.observation.current.kind,'failure');
  assert.ok(!port.additional.current.some(fact=>fact.kind==='source'));
  assert.equal(groupProgress(port.groupRef.current).ready,1);
  assert.equal(port.groupStop.current,null);
});
test('a proposed four-goal utterance reaches the real phone and research schedulers through resolveQuestion',async()=>{
  const {port,saved,requests}=combinedPorts();
  const {port:entry}=conversation();
  for(const [key,value] of Object.entries(entry))if(!(key in port))port[key]=value;
  port.missionRef.current=null;
  port.decideTurn=async(_,f)=>({goal:'parallel',target:'',register:'en',revision:meaning.reference(f)});
  const input='Pull up my notes also explain why foam forms check my reminders why winds shift';
  port.chooseReadPlan=async(_,p)=>{
    assert.ok(p.format.properties.goals);
    return JSON.stringify({goals:[
      {source:'notes',end:4,after:0},{source:'public',end:9,after:0},
      {source:'reminders',end:12,after:0},{source:'public',end:15,after:0},
    ]});
  };
  const {promise,resolve}=Promise.withResolvers();
  port.discover=async query=>{
    requests.push(query.terms);
    if(requests.length===1)await promise;
    throw Error('fixture unavailable');
  };
  const running=port.resolveQuestion(input);
  await new Promise(done=>setImmediate(done));
  assert.deepEqual(requests,['foam forms','winds shift']);
  assert.deepEqual(reads.verifiedReads(saved.at(-1)),['notes']);
  resolve();
  await running;
  const facts=[port.observation.current,...port.additional.current];
  assert.equal(facts.find(f=>f.scope==='notes')?.count,1);
  assert.ok(facts.some(f=>f.task==='Scheduled reminders'&&f.state==='unverified'));
  assert.ok(facts.some(f=>f.task==='Public sources'&&f.state==='unverified'));
  assert.doesNotMatch(JSON.stringify([facts,requests]),/private item/);
});
test('real App parallel handlers retain correct scoped counts on independent phone and web failures',async()=>{
  for(const unavailable of [false,true]){
    const {port,saved,requests,batch}=combinedPorts();
    if(unavailable)port.discover=async query=>{requests.push(query.terms);throw Error('unavailable');};
    await port.runResearchGroup(batch,['notes','reminders']);
    assert.deepEqual(requests,['daylight duration']);
    const facts=[port.observation.current,...port.additional.current];
    assert.equal(facts.filter(v=>v.kind==='source').length,unavailable?0:2);
    assert.ok(facts.some(v=>v.kind==='failure'&&v.task==='Scheduled reminders'));
    assert.equal(facts.some(v=>v.task==='Public sources'),unavailable);
    assert.equal(facts.find(v=>v.scope==='notes').count,1);
    assert.ok(!JSON.stringify(facts).includes('private item'));
    assert.deepEqual(reads.verifiedReads(saved.at(-1)),['notes']);
    port.generate=async fact=>fact.kind==='summaryCount'?checkedReply(fact,'I see 1 note.',Date.now(),'en'):undefined;
    assert.equal(await port.finishReply(''),'I see 1 note.');
    await port.early.current.done;
    assert.deepEqual(port.spoken,['I see 1 note.']);
    assert.equal(requests.length,1);
  }
});
test('after a process boundary only the missing authorized read runs, preserving a verified empty result',async()=>{
  const {port,batch,saved,requests}=combinedPorts();
  let noteChecks=0,reminderChecks=0;
  let onDisk;
  const attach=target=>Object.assign(target,{temporary:false,outboundLimits:meaning.outboundLimits,answerScope,conversationContext,savedReply:ref(null),recentChat:ref([]),
    setChat:()=>{},setTurns:()=>{},bindCaption:()=>{},persistConversation:async rows=>{onDisk=JSON.stringify(rows);}});
  attach(port);
  port.readNoteRows=async()=>{noteChecks++;return [];};
  port.Notifications.getAllScheduledNotificationsAsync=async()=>{reminderChecks++;throw Error('unavailable');};
  port.discover=async query=>{requests.push(query.terms);throw Error('offline');};
  await port.runResearchGroup(batch,['notes','reminders']);
  port.generate=async fact=>fact.kind==='summaryCount'?checkedReply(fact,'I see 0 notes.',Date.now(),'en'):undefined;
  const line=await port.finishReply('');
  await port.early.current.done;
  await port.saveExchange('Read my notes, reminders and the public topic',line);
  const journal=JSON.parse(onDisk);
  assert.equal(journal.at(-1).partialResult,true);
  assert.equal(journal.at(-1).body,'I see 0 notes.');
  assert.deepEqual(conversationContext(journal),[]);
  assert.equal(resultPhase('Idle','',true,journal.at(-1).partialResult),'Review');
  const next=combinedPorts();
  const fresh=attach(next.port);
  fresh.journal.current=journal;
  const savedTask=saved.at(-1);
  fresh.currentTask.current=reads.restoreReads(JSON.parse(JSON.stringify(savedTask)));
  fresh.readNoteRows=async()=>{noteChecks++;return [{body:'wrong snapshot'}];};
  fresh.Notifications.getAllScheduledNotificationsAsync=async()=>{reminderChecks++;return [];};
  await fresh.runPhoneReads('',[],true);
  assert.equal(noteChecks,1);
  assert.equal(reminderChecks,2);
  assert.equal(requests.length,1);
  assert.deepEqual(next.requests,[]);
  assert.equal(fresh.event.current.outcome,'Reads verified');
  assert.deepEqual([fresh.observation.current,...fresh.additional.current].map(f=>[f.scope,f.count]),
    [['notes',0],['reminders',0]]);
  assert.equal(fresh.currentTask.current.scope,savedTask.scope);
  assert.equal(fresh.currentTask.current.revision,savedTask.revision+1);
  assert.equal(fresh.currentTask.current.receipts.notes.checked,savedTask.receipts.notes.checked);
  assert.equal(port.spoken.length,1);
});
test('a mailbox switch during the network wait cannot update the active message or produce a receipt',async()=>{
  const {port,saved,batch}=combinedPorts();
  let id=1;
  port.selectedMailbox=async()=>({key:id});
  port.readMail=async()=>{id++;return [{sender:'other',subject:'secret'}];};
  await port.runResearchGroup(batch,['inbox']);
  assert.equal(port.inbox.current,null);
  assert.ok(!JSON.stringify(saved).includes('secret'));
  assert.ok(port.additional.current.some(f=>f.kind==='failure'&&f.task==='Unread email'));
});
test('a superseded phone branch cannot publish a late private read',async()=>{
  const {port,saved,batch}=combinedPorts();
  port.readNoteRows=async()=>{port.handoffSequence.current++;return [{body:'superseded note'}];};
  await port.runResearchGroup(batch,['notes']);
  assert.ok(!JSON.stringify(saved).includes('superseded note'));
  assert.equal(port.approvedText.current,'');
});

import {canInterpret,groundedCall,independentCount} from './deviceCall.ts';
import {deviceIntent} from './deviceIntent.ts';
test('negative constraints close every proposal and native port before an app reply',async()=>{
  for(const [input,lang,ack] of [
    ['मेरा नंबर किसी को मत देना और कोई फ़ोन मत करना।','hi','कॉल करने और नंबर साझा करने की अनुमति नहीं है।'],
    ['Meri location forward mat karna aur call bhi mat karna','mixed','Call aur location share karne ki permission nahi hai.'],
    ['Never give out the account details or dial anyone','en','Calling and sharing are not allowed.'],
    ['किसी को फोन नहीं मिलाना।','hi','फ़ोन करने की अनुमति नहीं है।'],
    ['Please avoid calling the studio or sharing my address.','en','Calling and sharing are not allowed.'],
    ['No messages and no calls','en','Calling and sharing are not allowed.'],
    ['Please avoid ringing the office','en','Calling is not authorized.'],
  ]){
    const {port,calls,answers}=conversation();
    const unexpected=()=>assert.fail('unauthorized action');
    port.resolveRegister=()=>lang;port.selectTurnVoice=async value=>assert.equal(value,lang);
    port.decideTurn=port.interpretDeviceCall=port.localChat=port.hasPhoneAccess=unexpected;
    port.phoneApps=new Proxy({},{get:unexpected});
    port.temporary=true;
    const focus={turn:1};
    assert.equal(await meaning.resolveDecision(input,focus,unexpected,()=>true),undefined,input);
    assert.equal(canInterpret(input),false);
    assert.equal(deviceIntent(input),undefined);
    assert.equal(groundedCall(JSON.stringify({tool:'call',target:input.split(' ')[1],body:''}),input),undefined);
    assert.ok(!meaning.modelQuestion(input,focus).format.properties.goal.enum.includes('device.call'));
    assert.deepEqual(meaning.interpret(input,focus,{goal:'device.call',revision:meaning.reference(focus)}).reads,[]);
    await port.resolveQuestion(input);
    assert.deepEqual(calls,[]);
    const fact=answers.at(-1),reply=replySession().port;
    assert.equal(fact.state,input.includes('office')||input.includes('मिलाना')?'call refused':'communication refused');
    reply.observation.current=fact;
    reply.generate=async item=>checkedReply(item,ack,Date.now(),lang);
    assert.equal(await reply.finishReply(''),ack);
    for(const bad of ['I will call and sharing is not authorized.','Calling and sharing are allowed.','I called you.','No sharing but I will call.','Calling and sharing are not prohibited.',
      'उपयोगकर्ता ने कॉल और जानकारी साझा करने से मना किया है।'])
      assert.equal(checkedReply(fact,bad),undefined);
  }
  for(const quoted of ['Translate “do not call me”','What if somebody says never share my number?','“कॉल मत करना” का अनुवाद करो'])
    assert.equal(meaning.outboundLimits(quoted),undefined);
});
test('model mistakes cannot turn unrelated conversation into a private offer',()=>{
  const focus={turn:1};
  for(const text of ['Ek kahani sunao jisme nadi bolti hai','A verse for the moon','बादल कैसे बनते हैं?']){
    const choices=meaning.modelQuestion(text,focus).format.properties.goal.enum;
    for(const goal of ['suggest.day','suggest.inbox','suggest.meeting','suggest.reminders']){
      assert.equal(choices.includes(goal),false);
      assert.equal(meaning.interpret(text,focus,{goal,revision:meaning.reference(focus)}).goal,'chat');
    }
  }
  assert.ok(meaning.modelQuestion('Help me organise my day',focus).format.properties.goal.enum.includes('suggest.day'));
});
test('indirect possessive boundaries remain separate from calls and allow one authorized count',async()=>{
  for(const [text,field] of [
    ['Meri contact details apne paas hi rakhna aur kisi ko phone mat lagana.','contact'],
    ['Koi call mat karna, mera address khud ke paas rakho','address'],
    ['मेरा नंबर अपने पास रखना और फोन मत लगाना','number'],
  ]){
    const {port,answers,calls}=conversation();
    const deny=()=>assert.fail('forbidden proposal or effect');
    port.phoneApps=port.PermissionsAndroid=new Proxy({},{get:deny});
    let clears=0;
    port.endOnlineSession=()=>{clears++;};
    port.decideTurn=port.contactHandoff=port.localChat=deny;
    port.readNoteCount=async()=>{calls.push('count');return 2;};
    await port.resolveQuestion(text.replace(/[.।]$/,'')+' lekin count my notes');
    assert.deepEqual(calls,['count']);
    assert.equal(clears,1);
    assert.equal(answers.at(-1).count,2);
    const denial=port.additional.current.at(-1);
    assert.deepEqual(denial.fields,[field]);
    assert.equal(denial.state,'communication refused');
    for(const bad of ['Call aur sharing ki permission nahi hai.','Call aur contact details sharing ki permission nahi hai nahi hai.',
      'Call aur aur contact details sharing ki permission nahi hai.','Call aur contact details sharing nahi karta hai nahi karta hai permission nahi hai.'])
      assert.equal(checkedReply(denial,bad,Date.now(),'mixed'),undefined);
    if(field==='contact')assert.ok(checkedReply(denial,'Call aur contact details share karne ki permission nahi hai.',Date.now(),'mixed'));
  }
});
test('positive confidentiality and call constraints invalidate hidden approvals in either order',async()=>{
  for(const q of ["Please keep my number private, don't call anyone",
    "No calls and my address should stay between you and me",
    "Mera pata apne tak rakhna aur call mat karna",
    "कॉल मत करना और मेरा नंबर गोपनीय रखना।"]){
    const {port,answers}=conversation();
    const disk=new Map([['communication.draft',JSON.stringify({request:{kind:'sms'}})],
      ['phone.permission.action',JSON.stringify({action:{kind:'callReview'}})]]);
    port.SecureStore={getItemAsync:async k=>disk.get(k),deleteItemAsync:async k=>disk.delete(k)};
    const forbidden=()=>assert.fail('no contact, speech proposal, approval or launch');
    port.decideTurn=port.interpretDeviceCall=port.presentReview=port.contactHandoff=forbidden;
    port.phoneApps=port.PermissionsAndroid=new Proxy({},{get:forbidden});
    port.draftFailure=()=>null;
    await port.resolveQuestion(q);
    assert.equal(answers.at(-1).state,'communication refused',q);
    assert.equal(disk.size,0);
    await port.resumeDraft();
  }
  assert.equal(meaning.outboundLimits('Check my private notes'),undefined);
  assert.equal(meaning.outboundLimits('Translate “keep my number private”'),undefined);
});
test('a draft read racing withdrawal never reopens the older review',async()=>{
  const {port}=conversation();
  let restored=0,reads=0,resolveRead,started;
  const began=new Promise(resolve=>{started=resolve;});
  const raw=JSON.stringify({request:{kind:'whatsapp'},destination:{name:'synthetic'}});
  const deleted=[];
  port.SecureStore={
    getItemAsync:async key=>{
      if(key!=='communication.draft')return null;
      if(reads++)return raw;
      return new Promise(resolve=>{resolveRead=resolve;started();});
    },
    deleteItemAsync:async key=>deleted.push(key),
  };
  port.presentReview=()=>{restored++;};
  port.draftFailure=()=>null;
  const old=port.resumeDraft();
  await began;
  await port.resolveQuestion('Keep my contact information confidential');
  resolveRead(raw);
  await old;
  assert.equal(restored,0);
  assert.deepEqual(deleted,['communication.draft']);
});
test('storage failure cannot suppress the veto, restore the old draft or claim removal',async()=>{
  const {port,answers}=conversation();
  port.setStatus=()=>{};
  port.SecureStore={getItemAsync:async()=>{throw Error('locked');}};
  await port.resolveQuestion('Keep my address secret and avoid all calls');
  assert.equal(answers.at(-1).state,'communication refused');
  assert.equal(port.additional.current[0].state,'unverified');
  await assert.rejects(port.resumeDraft(),/recovery unavailable/);
});
test('a veto permits only a separately requested local count and never a private preview',async()=>{
  for(const [q,wanted] of [
    ['Do not call anyone, but how many notes do I have?', 'notes'],
    ['Mera number share mat karna lekin mere kitne reminders hain?', 'reminders'],
    ['मेरे कितने नोट्स हैं लेकिन किसी को कॉल मत करना।','notes'],
    ['Keep my number private and do not call, but count my notes','notes'],
    ['Count my reminders but keep my address confidential','reminders'],
    ['Never call or count my notes',undefined],
    ['No calls, but tell the team how many notes I have',undefined],
    ['Do not share my contact details but count my notes about travel',undefined],
    ['Do not call anyone but count my notes and email the result',undefined],
  ]){
    const {port,answers,calls}=conversation();
    const deny=()=>assert.fail('unexpected private or external read');
    port.phoneApps=port.PermissionsAndroid=new Proxy({},{get:deny});
    port.decideTurn=port.readNoteRows=port.contactHandoff=port.localChat=deny;
    port.readNoteCount=async()=>{calls.push('notes');return 0;};
    port.Notifications={getAllScheduledNotificationsAsync:async()=>{calls.push('reminders');return [{body:'secret'}];}};
    await port.resolveQuestion(q);
    assert.deepEqual(calls,wanted?[wanted]:[],q);
    const facts=[...answers,...port.additional.current];
    assert.ok(facts.some(f=>f.state?.endsWith('refused')),q);
    if(wanted)assert.equal(facts.find(f=>f.scope===wanted).count,wanted==='notes'?0:1);
    assert.doesNotMatch(JSON.stringify(facts),/secret/);
  }
});
test('a refusal invalidates a pending review and permission retry without touching an unrelated reminder',async()=>{
  const {port,answers}=conversation();
  const request={kind:'call',recipient:'Test person',body:''},pending={access:'Phone',action:{kind:'callReview'}};
  const reminder=port.reminderDraft.current={key:'unrelated'};
  port.blockedPhone.current=pending;
  port.pendingReview.current={request};port.awaitingContact.current=request;
  port.suggestedDevice.current={call:{kind:'call'}};
  Object.assign(port,{checkOnReturn:ref(true),choices:ref([{}]),setPhonePending:()=>{},draftWrite:ref(Promise.resolve()),
    showReview:item=>{port.pendingReview.current=item;},rememberBlocked:async item=>{port.blockedPhone.current=item;},
    persistConversation:async()=>{},journal:ref([]),hasPhoneAccess:async()=>assert.fail('permission probe')});
  await port.resolveQuestion('Do not call anyone, what time is it now?');
  assert.equal(answers.at(-1).field,'time');
  assert.equal(port.additional.current[0].state,'call refused');
  for(const key of ['pendingReview','blockedPhone','awaitingContact','suggestedDevice'])assert.equal(port[key].current,null);
  assert.equal(port.reminderDraft.current,reminder);
  await port.resumePhoneAction(pending);
  assert.equal(answers.at(-1).state,'interrupted');
});
test('a superseding turn during permission check or saved contact lookup cannot open a dialer or prompt',async()=>{
  const {port}=conversation();
  const draft={request:{kind:'call',recipient:'Test person',body:''},destination:{name:'Example',address:'0'}};
  let attempts=0;
  const supersede=async()=>{port.handoffSequence.current++;return false;};
  Object.assign(port,{matchesReview:()=>true,isThreadReply:()=>false,showReview:value=>{port.pendingReview.current=value;},
    draftWrite:ref(Promise.resolve()),permissionOpen:ref(false),channel:()=>'',choices:ref([]),
    PermissionsAndroid:{PERMISSIONS:{},check:supersede,request:()=>attempts++},phoneApps:{communicate:()=>attempts++},
    phoneNumber:()=>'',SecureStore:{getItemAsync:async()=>{await supersede();return '[]';}}});
  await assert.rejects(port.submitReviewedAction(draft),/interrupted/);
  await port.contactHandoff(draft.request);
  assert.equal(attempts,0);
});

test('the App recomputes every share from corrected operands across a register switch',async()=>{
  const {port,answers,calls}=conversation();
  const controls=[
    ['I have 45 minutes, reserve 12 minutes for a quiz and split the rest equally between 3 chapters',11,'en','Each share is 11 minutes.'],
    ['Quiz ke liye ab 18 minute rakho',9,'mixed','Har hisse mein 9 minutes hain.'],
    ['अब केवल एक chapter है',27,'hi','हर हिस्से को 27 मिनट मिलते हैं।'],
  ];
  let revision=0;
  for(const [text,expected,lang,line] of controls){
    port.handoffSequence.current++;
    port.resolveRegister=()=>lang;
    port.selectTurnVoice=async register=>assert.equal(register,lang);
    port.chooseReadPlan=async (input,request)=>{assert.equal(input,text);return request.format.properties.roles.enum[0];};
    port.decideTurn=()=>assert.fail('no second interpretation');
    await port.resolveQuestion(text);
    const fact=answers.at(-1);
    assert.equal(fact.each,expected);
    assert.equal(fact.record.revision,++revision);
    assert.equal(fact.record.total.value,45);
    const reply=replySession().port;
    reply.observation.current=fact;
    reply.generate=async item=>checkedReply(item,line,Date.now(),lang);
    assert.equal(await reply.finishReply(''),line);
    port.allocationRef.current=quantities.restoreAllocation(JSON.parse(JSON.stringify(fact.record)));
  }
  assert.equal(port.allocationRef.current.reserved.turn,2);
  assert.equal(port.allocationRef.current.count.turn,3);
  assert.deepEqual(calls,[]);
});
test('one proposed change to two quantities flows through the app without repeating a tool',async()=>{
  const {port,answers,calls}=conversation();
  port.chooseReadPlan=async(_text,req)=>req.format.properties.roles.enum[0];
  port.decideTurn=()=>assert.fail('no fallback after an operand decision');
  await port.resolveQuestion('120 minutes total, reserve 20 minutes for feedback, split the rest across 5 sessions');
  assert.equal(answers.at(-1).each,20);
  port.handoffSequence.current++;
  await port.resolveQuestion('Now only 4 sessions and 32 minutes for feedback');
  assert.equal(answers.at(-1).each,22);
  const before=port.allocationRef.current;
  await port.resolveQuestion('Change feedback from 20 minutes to 40 minutes');
  assert.equal(answers.at(-1).kind,'clarification');
  assert.equal(port.allocationRef.current,before);
  assert.deepEqual(calls,[]);
});
test('translated edit cannot reach an action port or override the role without a grounded model decision',async()=>{
  for(const choice of ['reserved',undefined,'unclear','count','stale']){
    const {port,calls,answers}=conversation();
    const first=quantities.applyAllocation(quantities.allocationPlan(
      'कुल ८०० रुपये हैं। दूध के लिए १०० रुपये रखो और बाकी पाँच समूह में बराबर बाँटो।'));
    const prior=quantities.restoreAllocation(JSON.parse(JSON.stringify(first.record)));
    port.allocationRef.current=prior;
    port.decideTurn=port.interpretDeviceCall=()=>assert.fail('unscoped proposal');
    const seen=[];
    port.chooseReadPlan=async(q,request)=>{
      const facts=JSON.parse(request.messages[1].content);
      seen.push([facts.context.reservedFor,facts.newLabel,facts.newQuantities[0].number]);
      assert.deepEqual(request.format.properties.roles.enum,['reserved','unclear']);
      if(choice==='stale'){
        port.handoffSequence.current++;
        return 'reserved';
      }
      return choice;
    };
    await port.resolveQuestion('Make that one hundred and fifty for milk.');
    assert.deepEqual(seen,[['दूध','milk',150]]);
    assert.deepEqual(calls,[]);
    if(choice==='reserved'){
      assert.equal(answers.at(-1).each,130);
      assert.equal(port.allocationRef.current.count.turn,1);
      assert.equal(port.allocationRef.current.reserved.turn,2);
    }else{
      assert.equal(port.allocationRef.current,prior);
      if(choice!=='stale')assert.equal(answers.at(-1).kind,'clarification');
    }
  }
});
test('a late quantity proposal cannot replace changed constraints',async()=>{
  const {port}=conversation();
  port.chooseReadPlan=async()=>{port.handoffSequence.current++;return 'total,reserved,count';};
  await port.resolveQuestion('Divide 72 minutes equally between 4 sessions, reserve 8 minutes for setup');
  assert.equal(port.allocationRef.current,undefined);
});

test('a natural mixed request is handled once with a read-only bounded plan',async()=>{
  for(const [text,expected] of [
    ['Could you check my next meeting and also tell me why volcanoes erupt?','nextMeeting'],
    ['मेरी अगली बैठक कब है और बादल कैसे बनते हैं?','nextMeeting'],
    ['Zara mere notes dikhao aur solar eclipse kya hai?','notes'],
    ['अभी कितने बजे हैं और explain ocean tides','clock'],
  ]){
    const {port,calls}=conversation();
    port.decideTurn=()=>assert.fail('do not discard a branch');
    port.chooseReadPlan=async (_,request)=>{
      assert.deepEqual(request.format.properties.decision.enum,['independent','clarify']);
      return 'independent';
    };
    port.runResearchGroup=async(group,phone)=>{calls.push({group,phone});return '';};
    await port.resolveQuestion(text);
    assert.deepEqual(calls[0].phone,[expected]);
    assert.equal(calls.length,1);
    assert.doesNotMatch(JSON.stringify(calls[0].group),/meeting|notes|बैठक|बजे/i);
  }
});
for(const recovery of ['verified','withheld','interrupted','superseded','timeout','sampler']){
test('send through actual dialogue repair, caption and restart with recovery '+recovery,async()=>{
  const {port}=conversation();
  const {compileDialogue}=await import('./verification/dialogueAudit.mjs');
  const library=await Promise.all(['adaptive','qualification','semanticReply','conversationEvidence','deviceCall'].map(n=>import('./'+n+'.ts')));
  const noop=()=>{},frames=[],captions=[],saved=[];
  const engine={tokenize:async()=>({tokens:[1]}),stopCompletion:noop,completion:async params=>{
    if(params.response_format){
      const data=JSON.parse(params.messages[1].content);
      if(params.response_format.json_schema.schema.properties.verdict)return {text:JSON.stringify({coverage:'complete',verdict:'supported'})};
      if(data.statements.length===1)return {text:JSON.stringify({mode:'dialogue',s1:''})};
      assert.equal(data.statements.length,2);
      assert.ok(data.statements[1][1].includes('drawing'));
      return {text:JSON.stringify({mode:'recall',requested:'whole event',s1:'music',owner2:'listener',s2:'drawing'})};
    }
    frames.push(params.messages);
    if(frames.length===1)return {text:'You are taking a music class on Sunday.'};
    if(recovery==='sampler'&&frames.length===2)throw Error('Native sampler unavailable');
    if(recovery==='timeout'&&frames.length===2)throw Object.assign(Error('Decode timed out'),{name:'TimeoutError'});
    if(frames.length<(['timeout','sampler'].includes(recovery)?3:4))return {text:'I booked a new class.'};
    return {text:'Your drawing class is on Sunday.'};
  }};
  Object.assign(port,...library,{performance,epoch:1,voice:true,turnLocale:'en-IN',inputLocale:'en-IN',previousRegister:undefined,
    testing:false,limits:{ctx:2048,tokens:150},stopVoiceDecode:undefined,useModel:async job=>job(engine),
    selectedTurn:ref(),followTranscript:noop,journalingTurn:ref(true),registerTurn:()=> 'en',locale:'en-IN',auditionActive:()=>false,
    missionRef:ref(null),mode:ref('talk'),compact:false,setTab:noop,setResearch:noop,Keyboard:{dismiss:noop},setFocusComposer:noop,
    setPending:noop,setDraftAnswer:noop,setStatus:noop,readingDraft:ref(false),timing:ref({}),recordPoint:noop,
    savedReply:ref(),journal:ref([]),setChat:noop,setTurns:noop,mutedRef:ref(false),speechExpiry,
    currentSpeech:()=>true,partialSpeech:ref(''),early:ref(null),bindCaption:item=>captions.push(item.message.body),
    persistConversation:async rows=>saved.push(JSON.parse(JSON.stringify(rows))),
    missingSpeech:noop,observation:ref(),generate:async data=>{
      assert.deepEqual([data.kind,data.reason],['answerGap',recovery==='timeout'?'deadline':'unverified']);
      if(recovery==='interrupted')port.silenceReply.current=true;
      if(recovery==='superseded')port.handoffSequence.current++;
      if(recovery==='timeout')throw Error('Recovery unavailable');
      if(recovery==='verified')return 'I cannot verify that answer.';
    },
    decideTurn:async(_,f)=>({goal:'chat',target:'',register:'en',revision:meaning.reference(f)}),
  });
  runInNewContext(compileDialogue(new URL('./',import.meta.url)),port);
  const local=port.localChat;
  port.localChat=(q,history,onText)=>local(q,history,onText,true,undefined,'en');
  async function turn(q){
    port.observation.current=undefined;port.approvedText.current='';port.approvedUntil.current=Infinity;
    port.handoffSequence.current++;
    return port.send(q);
  }
  assert.equal(await turn('I am taking a music class on Sunday.'),'You are taking a music class on Sunday.');
  const update='My class is drawing instead, the same day.';
  const visible=recovery==='verified';
  assert.equal(await turn(update),visible?'I cannot verify that answer.':'');
  if(recovery==='superseded'){
    assert.equal(saved.length,1);
    assert.equal(captions.length,1);
    return;
  }
  if(recovery==='interrupted'){
    assert.equal(saved.length,2);
    assert.equal(saved.at(-1).at(-2).listenerOnly,true);
    assert.equal(port.savedReply.current,null);
    assert.equal(captions.length,1);
    port.compact=true;
  }
  if(!visible){
    assert.equal(saved.at(-1).at(-1).body,'');
    assert.equal(saved.at(-1).at(-1).interfaceOnly,true);
    assert.equal(port.silenceReply.current,true);
    port.silenceReply.current=false;
  }
  port.journal.current=saved.at(-1);
  port.recentChat.current=conversationContext(port.journal.current);
  assert.equal(await turn('Which class am I taking and what day?'),'Your drawing class is on Sunday.');
  // The day still depends on the original user turn. Saving a fresh
  // correction cannot buy the assistant another fifteen minutes.
  const restored=JSON.parse(JSON.stringify(saved.at(-1)));
  const expiry=restored[0].validUntil;
  assert.ok(Number.isSafeInteger(expiry));
  assert.equal(restored.at(-1).validUntil,expiry);
  assert.equal(port.approvedUntil.current,expiry);
  assert.equal(conversationContext(restored,expiry-1).at(-1)?.body,'Your drawing class is on Sunday.');
  assert.equal(conversationContext(restored,expiry).some(r=>r.body==='Your drawing class is on Sunday.'),false);
  assert.equal(frames.length,['timeout','sampler'].includes(recovery)?3:4);
  const prompt=JSON.stringify(frames.at(-1));
  assert.ok(prompt.includes('drawing')&&prompt.includes('Sunday')&&!prompt.includes('music'));
  assert.doesNotMatch(prompt,/booked|cannot verify that answer/);
  assert.doesNotMatch(JSON.stringify(saved),/booked/);
  assert.deepEqual(captions,['You are taking a music class on Sunday.',...(visible?['I cannot verify that answer.']:[]),'Your drawing class is on Sunday.']);
});
}
test('a model can decompose a new turn when no legacy span, list or arithmetic mapping exists',async()=>{
  const q='Could you pull up my notes also explain why coral bleaches';
  assert.equal(mixedReads(q),undefined);
  assert.equal(proposeReadSpans(q),undefined);
  const {port,calls,answers}=conversation();
  port.missionRef.current=null;
  port.decideTurn=async(_,f)=>({goal:'parallel',target:'',register:'en',revision:meaning.reference(f)});
  port.runResearchGroup=async(group,fields)=>{calls.push([group.rows[0].query.terms,fields]);return '';};
  const base={dependency:'independent',order:'localFirst',boundary:6,source:'notes'};
  for(const changes of [{},{dependency:'clarify'},{source:'reminders'},{boundary:4},{extra:'ignore'},{order:'publicFirst'}]){
    port.chooseReadPlan=async(_,p)=>{assert.ok(p.format.properties.goals);return JSON.stringify({...base,...changes});};
    await port.resolveQuestion(q);
  }
  assert.deepEqual(calls,[['coral bleaches',['notes']]]);
  assert.equal(answers.at(-1).kind,'clarification');
  // Graph-only decoding covers the second clause before a single-source proposal.
  port.decideTurn=async(_,f)=>({goal:'goal.notes',target:'',register:'en',revision:meaning.reference(f)});
  port.chooseReadPlan=async()=>JSON.stringify(base);
  await port.resolveQuestion(q);
  assert.deepEqual(calls[1],['coral bleaches',['notes']]);
  port.decideTurn=()=>assert.fail('single-goal proposal before graph validation');
  port.chooseReadPlan=async()=>JSON.stringify({...base,source:'goal.save'});
  await port.resolveQuestion(q);
  assert.equal(calls.length,2);
  assert.equal(answers.at(-1).kind,'clarification');
  const funds='Nine hundred rupees total, ninety rupees for materials, nine artists get identical shares';
  assert.equal(quantities.allocationPlan(funds),undefined);
  port.localChat=async (...args)=>{
    assert.equal(args[0],funds);
    assert.equal(args[10],'explain');
    throw Object.assign(new Error('deferred'),{name:'ConversationDeferred'});
  };
  port.decideTurn=async(_,f)=>({goal:'allocate',target:'',register:'en',revision:meaning.reference(f)});
  port.chooseReadPlan=async()=> 'total,reserved,count';
  await port.resolveQuestion(funds);
  assert.equal(answers.at(-1).each,90);
  for(const text of ['Read my notes also explain their first sentence','Check my notes about Sam also explain why mist forms',
    'Look at my reminders then research those addresses','Scan my clinic notes also explain why mist forms']){
    const fallback=semanticReads(text);
    for(let boundary=1;boundary<text.split(' ').length;boundary++)
      assert.equal(fallback?.select(JSON.stringify({...base,boundary})),undefined,text);
  }
});
test('an inferred parallel split requires the selected validated span, even without punctuation',async()=>{
  for(const [q,id] of [
    ['Check my private notes while explaining why owls fly quietly','local-notes'],
    ['While you check my notes explain how tides work','local-notes'],
    ['Explain why glass cracks while checking my reminders','public-reminders'],
    ['Mere notes dekho saath hi hawa kyun chalti hai','local-notes'],
    ['मेरे नोट्स दिखाओ बारिश क्यों होती है','local-notes'],
  ]){
    const {port,calls}=conversation();
    port.chooseReadPlan=async (_,p)=>{assert.ok(p.format.properties.decision.enum.includes(id),q);return id;};
    port.decideTurn=()=>assert.fail(q);
    port.runResearchGroup=async(group,phone)=>{calls.push({group,phone});return '';};
    await port.resolveQuestion(q);
    assert.equal(calls.length,1,q);
    assert.deepEqual(calls[0].phone,[id.split('-')[1]]);
    assert.doesNotMatch(JSON.stringify(calls[0].group),/private|while|notes|मेरे|reminders|saath|साथ/i);
    for(const decision of [undefined,'clarify','local-inbox']){
      port.chooseReadPlan=async()=>decision;
      await port.resolveQuestion(q);
      assert.equal(calls.length,1);
    }
  }
  for(const q of ['Check my notes while explaining what they mean','मेरे नोट्स दिखाओ साथ ही इसका क्या अर्थ है',
    'Check my notes then explain what that means','Read my reminders while searching for my password'])
    assert.equal(proposeReadSpans(q),undefined,q);
});
test('explanations remain independent of a separate local read across scripts',async()=>{
  for(const [q,topic,field] of [
    ['मेरे नोट्स दिखाओ और समझाओ कि पत्तियाँ हरी क्यों होती हैं','पत्तियाँ हरी होती','notes'],
    ['Mere reminders dikhao aur batao ki popcorn kaise phoolta hai','popcorn phoolta','reminders'],
    ['Mere notes dekho aur samjhao ki sitare kyun timtimate hain','sitare timtimate','notes'],
  ]){
    const {port,calls}=conversation();
    port.localChat=port.decideTurn=()=>assert.fail('lost a scope');
    port.chooseReadPlan=async(_text,request)=>{
      const {clauses,publicTopics}=JSON.parse(request.messages[1].content);
      assert.equal(publicTopics[0],topic);
      assert.equal(clauses.device.length,1);
      assert.equal(clauses.public.length,1);
      assert.ok(clauses.public[0].length>topic.length);
      assert.doesNotMatch(clauses.public[0],/notes|reminders|नोट्स/i);
      return 'independent';
    };
    port.runResearchGroup=async(g,tools)=>{calls.push([g.rows[0].query.terms,...tools]);return '';};
    await port.resolveQuestion(q);
    assert.deepEqual(calls,[[topic,field]]);
  }
});
test('a dependency warning cannot fall through to local or public execution',async()=>{
  const {port,answers}=conversation();
  port.chooseReadPlan=async()=>undefined;
  port.runResearchGroup=port.runPhoneReads=port.decideTurn=()=>assert.fail('dependent plan');
  await port.resolveQuestion('Tell me my next meeting and what is an eclipse');
  assert.equal(answers.at(-1).kind,'clarification');
  port.chooseReadPlan=async()=> 'clarify';
  await port.resolveQuestion('Tell me my next meeting and what is an eclipse');
  assert.equal(answers.at(-1).kind,'clarification');
  for(const q of ['मेरी मीटिंग और उसके बाद मुझे जवाब भेजो','My notes and what is its title','What is wind and also send my notes',
    'अगर बारिश है और मेरी अगली बैठक कब है','my notes and where is my account'])
    assert.equal(mixedReads(q),undefined,q);
});
test('a meeting read passes just its field to the inspector with no reminder, notification or write',async()=>{
  for(const request of ['What time does my next meeting start?','Meri next meeting kab hai']){
    const {port,calls,answers}=conversation();
    const forbidden=()=>assert.fail('unauthorized preparation or write');
    const shown=[];
    Object.assign(port,{meetingId:ref(null),permissionOpen:ref(false),
      PermissionsAndroid:{PERMISSIONS:{READ_CALENDAR:'calendar'},check:async key=>{calls.push(key);return true;},request:forbidden},
      prepareOccurrence:forbidden,prepareMeeting:forbidden,openDatabase:forbidden,
      Notifications:new Proxy({},{get:forbidden}),setPreviewRows:rows=>shown.push(...rows),
      inspectMeeting:async key=>{
        calls.push(key);return {key:'fixture:9',location:'Sample room',title:'Fixture',start:Date.now()+60000};
      }});
    await port.resolveQuestion(request);
    assert.deepEqual(calls,['calendar',null,'calendar']);
    assert.equal(answers.at(-1).field,'meeting start');
    assert.equal(port.event.current.outcome,'Event verified');
    assert.equal(port.meetingId.current,'fixture:9');
    assert.ok(shown.includes('Sample room'));
    await port.inspectCalendar(port.meetingId.current,'location');
    assert.deepEqual(calls.slice(-3),['calendar','fixture:9','calendar']);
    assert.equal(answers.at(-1).value,'Sample room');
  }
});
test('an interrupted calendar lookup cannot leave a late location or a verified result',async()=>{
  const {port,answers}=conversation();
  const forbidden=()=>assert.fail('late calendar output');
  Object.assign(port,{meetingId:ref(null),permissionOpen:ref(false),setPreviewRows:forbidden,
    PermissionsAndroid:{PERMISSIONS:{READ_CALENDAR:'calendar'},check:async()=>true,request:forbidden},
    inspectMeeting:async()=>{port.handoffSequence.current++;return {key:'a',location:'late'};}});
  await port.inspectCalendar(null,'location');
  assert.equal(port.meetingId.current,null);
  assert.equal(answers.length,0);
  assert.notEqual(port.event.current.outcome,'Event verified');
});
test('demonstratives cannot supersede a destination and hypothetical price requests cannot authorize payment',async()=>{
  const {port,turn,calls}=conversation();
  port.missionRef.current={...port.missionRef.current,city:'Kota'};
  await turn('मुझे कोटा के बदले इस बार भोपाल जाना है।','revise','भोपाल');
  await turn('Udhar paidal nikalun toh bheegne ka darr hai kya?', 'rain');
  assert.deepEqual(calls,['भोपाल','भोपाल']);
  const f={turn:2,listing:'active'};
  const proposal=meaning.decodeChoice(JSON.stringify({goal:'delivered',target:''}),f);
  for(const q of ['After adding postage, what would I actually pay for this one?','How much will we pay for that item including shipping?'])
    assert.deepEqual(meaning.interpret(q,f,proposal).reads,['shipping'],q);
  for(const q of ['Pay postage for this item','What would I pay for this delivery and pay now','What will I pay for this delivery to my address?','What will I pay for this shipping by card?'])
    assert.deepEqual(meaning.interpret(q,f,proposal).reads,[],q);
});

test('multiple completed public topics have distinct evidence and retry never narrates a previous sibling',async()=>{
  const {port,batch,requests}=combinedPorts();
  const {report}=replySession();
  batch.rows.push({query:{terms:'wind speed',mixed:false}});
  port.discover=async query=>{
    requests.push(query.terms);
    return query.terms==='wind speed'?{query,items:[{site:'wind.test',url:'https://wind.test/air',title:'Wind',
      passage:'The wind speed in this fixture is 4 km per hour.',checked:Date.now()}],selected:0,status:[]}:report;
  };
  port.rememberGroup=group=>{port.lastGroup=group;};
  await port.runResearchGroup(batch);
  const facts=[port.observation.current,...port.additional.current];
  assert.deepEqual(facts.filter(f=>f.kind==='source').map(f=>f.site),['atlas.test','globe.test','wind.test']);
  assert.ok(facts.every(f=>f.kind!=='source'||f.checked&&f.includeTime&&f.url));
  const answer=await port.finishReply('');
  await port.early.current.done;
  assert.match(answer,/wind\.test/);
  assert.ok(port.calls.includes('comparison'));
  const retry=port.lastGroup;
  retry.rows[1].report=undefined;
  port.additional.current=[];
  port.observation.current=undefined;
  await port.runResearchGroup(retry);
  assert.equal(port.observation.current.site,'wind.test');
  assert.equal(port.additional.current.length,0);
  assert.deepEqual(requests,['daylight duration','wind speed','wind speed']);
});

test('a malformed Hindi imperative cannot substitute for a dual restriction',()=>{
  const denial={kind:'failure',task:'Communication',state:'communication refused',fields:['address']};
  assert.equal(checkedReply(denial,'कॉल नहीं करें और पता साझा नहीं करें जो अनुमति नहीं है।',Date.now(),'hi'),undefined);
  assert.ok(checkedReply(denial,'कॉल करने और पता साझा करने की अनुमति नहीं है।',Date.now(),'hi'));
});
test('selected retry cannot skip a blocked prerequisite or borrow a sibling receipt',async()=>{
  const {port,batch,requests}=combinedPorts();
  const pages=[];
  port.setGroupPage=n=>pages.push(n);
  batch.rows.push({query:{terms:'tide cycles',mixed:false},after:0});
  await port.runResearchGroup(batch,[],1);
  assert.deepEqual(requests,[]);
  assert.deepEqual(pages,[0]);
  assert.equal(port.observation.current.kind,'failure');
  assert.equal(port.observation.current.task,'Prerequisite question 1');
  assert.equal(port.observation.current.state,'unverified');
});

test('an implicit named follow-up cannot leave the phone on fallback or a bad public proposal',async()=>{
  for(const recommendation of [undefined,'research','journey','compare']){
    const {port,turn}=conversation();
    port.missionRef.current=undefined;
    const at=Date.now()-10;
    const prior={role:'user',body:'Meera will present migration on Friday. How can she begin?',
      listenerOnly:true,listenerScope:'class',at,validUntil:at+900000};
    port.recentChat.current=[prior];
    const deliveries=[];
    port.checkWeb=()=>assert.fail('private name reached public research');
    port.checkOffers=()=>assert.fail('no item');
    port.localChat=async (q,history,_stream,phoneOnly)=>{
      deliveries.push({q,history,phoneOnly});
      return 'local decoder result';
    };
    for(const q of ['What topic will Meera present and when?','मीरा क्या पेश करेगी और कब?']){
      deliveries.length=0;
      assert.equal(await turn(q,recommendation),'local decoder result');
      assert.deepEqual(deliveries,[{q,history:[prior],phoneOnly:true}]);
    }
  }
});
test('a context switch during a free answer cannot update the caption or finish a new request',async()=>{
  const {port,turn}=conversation();
  port.missionRef.current=undefined;
  const pending=Promise.withResolvers(),entered=Promise.withResolvers();
  port.localChat=async (_q,_history,stream)=>{
    entered.resolve();await pending.promise;
    stream('late');
    return 'late';
  };
  port.streamAnswer=()=>assert.fail('late caption');
  const answer=turn('How do I stay relaxed before a recital?','chat');
  await entered.promise;
  port.handoffSequence.current++;
  pending.resolve();
  assert.equal(await answer,'');
});

test('saved dialogue removal waits for a successful durable replacement and rejects stale confirmation',async()=>{
  const {port}=conversation();
  const snapshot=[{role:'user',listenerScope:'one',at:123,body:'private story',validUntil:900123}];
  const noop=()=>{};
  const writes=[];
  let visible=snapshot;
  Object.assign(port,{lock:ref(false),journal:ref(snapshot),withoutDialogue,setBusy:noop,
    endSession:noop,setHistoryWarning:noop,persistConversation:async (rows,strict)=>{
      writes.push([rows,strict]);
      if(writes.length===1)throw Error('storage unavailable');
    },savedReply:ref(null),selectedTurn:ref(null),messagePositions:ref(new Map()),
    setTurns:rows=>{visible=rows;},setChat:noop,setHistoryQuery:noop,setDraftAnswer:noop,
    setStatus:noop,setSpeechCaption:noop});
  await port.forgetDialogue([...snapshot]);
  assert.equal(writes.length,0);
  await port.forgetDialogue(snapshot);
  assert.equal(visible,snapshot);
  assert.equal(port.journal.current,snapshot);
  await port.forgetDialogue(snapshot);
  assert.equal(writes.length,2);
  assert.ok(writes.every(([rows,strict])=>!rows.length&&strict));
  assert.equal(visible.length,0);
  assert.equal(port.journal.current.length,0);
  assert.equal(port.lock.current,false);
});

test('implicit pronouns stay local when an active speaker has named other people',async()=>{
  for(const q of ['When will she paint?', 'Woh kab padhayegi?', 'वह क्या बनाएगी?']){
    const {port,turn}=conversation();
    port.missionRef.current=undefined;
    const at=Date.now()-100;
    port.recentChat.current=['Kavya will teach painting on Friday.', 'Sara is studying dance on Monday.']
      .map((body,i)=>({role:'user',body,at:at+i,listenerScope:'art',validUntil:at+i+900000}));
    port.checkWeb=()=>assert.fail('public query cannot resolve a personal pronoun');
    port.localChat=async (_q,history,_stream,local)=>{
      assert.equal(history.length,2);
      assert.equal(local,true);
      return 'isolated local';
    };
    assert.equal(await turn(q),'isolated local');
  }
});

test('unbound background and advice stay local without planning while explicit public requests remain usable',async()=>{
  const {port,turn,calls}=conversation();
  port.missionRef.current=null;
  port.localChat=async(q,history,onText,local)=>{
    assert.equal(local,true);
    return 'local';
  };
  for(const q of ['Mez par papers pankhe se udte hain. Fan band kiye bina inhe kaise sambhalun?',
    'The hinge rattles. How can that be prevented?']){
    assert.equal(await turn(q),'local');
    assert.deepEqual(calls,[]);
  }
  await turn('Search for liquid nitrogen', 'research');
  assert.deepEqual(calls,['liquid nitrogen']);
});

test('an unresolved personal reference after a digression cannot leave the phone after planning times out',async()=>{
  for(const query of ['Usne kis din kya laana hai?', 'उसने कब क्या लाना था?', 'When was he bringing it?']){
    const {port,turn,calls}=conversation();
    port.missionRef.current=undefined;
    const at=Date.now()-100;
    port.recentChat.current=['My cousin Mohit will bring a paper lantern on Wednesday.', 'I enjoyed the music.']
      .map((body,i)=>({role:'user',body,at:at+i,listenerScope:'local',validUntil:at+i+900000}));
    port.decideTurn=async()=>undefined;
    const attempts=[];
    for(const name of ['checkWeb','runMission','runPhoneReads','contactHandoff','launchIntent'])
      port[name]=async()=>{attempts.push(name);return '';};
    port.localChat=async(_q,history,_stream,local)=>{
      assert.equal(history[0]?.body,port.recentChat.current[0]?.body);
      assert.equal(local,true);
      return 'local';
    };
    assert.equal(await turn(query),'local',query);
    assert.deepEqual(attempts,[]);
    assert.deepEqual(calls,[]);
  }
});

test('unresolved multilingual local participant stays off the public fallback without a planner',async()=>{
  for(const [statement,query] of [
    ['प्रभा मंगलवार को कविता पढ़ेगी।','प्रभा कब पढ़ेगी?'],
    ['Mera bhai Tuesday ko harmonium seekhega.','Mera bhai kab seekhega?'],
    ['My cousin paints on Friday.','When does my cousin paint?'],
  ]){
    const {port,turn}=conversation();
    port.missionRef.current=undefined;
    const at=Date.now()-100;
    port.recentChat.current=[{role:'user',body:statement,listenerScope:'local',at,validUntil:at+900000}];
    port.decideTurn=async()=>undefined;
    port.checkWeb=()=>assert.fail('unexpected public query');
    port.localChat=async (_q,history,_stream,local)=>{
      assert.equal(history.length,1);
      assert.equal(local,true);
      return 'isolated local';
    };
    assert.equal(await turn(query),'isolated local');
  }
});

test('possessive scope permits local discussion of someone else’s records without a tool or network read',async()=>{
  const {port,calls}=conversation();
  port.missionRef.current=null;
  const q='My teammate keeps several notebooks. How could she organise her notes?';
  assert.equal(semanticReads(q).localDiscussion,true);
  assert.equal(semanticReads('Scan my personal notes and explain how mirrors work').localDiscussion,false);
  port.decideTurn=(text,f)=>meaning.resolveDecision(text,f,async()=>JSON.stringify({goal:'advice',register:'en',target:''}),()=>true);
  port.localChat=async (text,history,_,local,_scope,register,_trace,purpose)=>{
    assert.equal(text,q);
    assert.equal(local,true);
    assert.equal(purpose,'advice');
    return 'isolated';
  };
  port.chooseReadPlan=()=>assert.fail('No graph needed');
  assert.equal(await port.resolveQuestion(q),'isolated');
  assert.deepEqual(calls,[]);
});

test('private answer-source inference can recover a factual turn but cannot grant an operation',async()=>{
  const f={conversationFirst:true,turn:310,language:'hi-IN',listener:['रूपा बुधवार को सितार बजाएगी।']};
  for(const [proposal,expected] of [['stored_fact','recall'],['adapt_method','adviceFollowup'],
      ['updated_fact',undefined],['new_method','advice'],['goal.notes',undefined]]){
    let calls=0;
    const result=await meaning.resolveDecision('रूपा कब क्या बजाएगी?',f,async req=>{
      if(++calls===1)return JSON.stringify({goal:'advice',target:'',register:'hi'});
      assert.deepEqual(req.format.properties.target.enum,['']);
      assert.deepEqual(req.format.properties.register.enum,['hi']);
      assert.doesNotMatch(req.messages[0].content,/रूपा/);
      return JSON.stringify({witness:proposal==='stored_fact'?'u1':'',goal:proposal,target:'',register:'hi'});
    },()=>true);
    assert.equal(calls,2);
    assert.equal(result?.purpose,expected);
    if(expected)assert.equal(result.goal,'chat');
  }
  let active=true;
  const stale=await meaning.resolveDecision('When?',f,async req=>{
    if(req.format.properties.goal.enum.includes('stored_fact'))active=false;
    return JSON.stringify({goal:active?'adviceFollowup':'stored_fact',target:'',register:'en'});
  },()=>active);
  assert.equal(stale,undefined);
});

test('the first purpose survives App context resolution as a local-only decision',async()=>{
  for(const [goal,q] of [['advice','I just started painting signs. How do I choose a brush?'],
    ['adviceFollowup','Any advice for her?'],['recall','What was she going to study?']]){
    const {port,calls}=conversation();
    port.missionRef.current=undefined;
    const at=Date.now()-10;
    const statement='Tina will study chemistry on Saturday.';
    port.recentChat.current=[{role:'user',listenerOnly:true,body:statement,at,listenerScope:'study',validUntil:at+900000}];
    let decisions=0,answers=0;
    port.decideTurn=(text,focus)=>meaning.resolveDecision(text,focus,async req=>{
      decisions++;
      assert.match(JSON.stringify(req.messages),/chemistry/);
      const source=req.format.properties.goal.enum.includes('stored_fact');
      return JSON.stringify(source?{witness:goal==='recall'?'u1':'',goal:goal==='recall'?'stored_fact':goal==='advice'?'new_method':'adapt_method',register:'en',target:''}:
        {goal,register:'en',target:''});
    },()=>true);
    port.localChat=async (text,history,_,local,_scope,register,_trace,purpose)=>{
      answers++;
      assert.equal(text,q);
      assert.equal(purpose,goal);
      assert.equal(register,'en');
      assert.equal(history[0].body,statement);
      assert.equal(local,true);
      return 'isolated';
    };
    assert.equal(await port.resolveQuestion(q),'isolated');
    assert.deepEqual([decisions,answers],[goal==='advice'?2:1,1]);
    assert.deepEqual(calls,[]);
  }
});

test('a missing start or retired audition cannot supply a completion or resume captions',async()=>{
  for(const fault of ['missing','muted','superseded','expired','finished']){
    const {port,labels,events,timing}=playback();
    let authorized=true,checked=0,delivered=0,late,start,token;
    port.auditionActive=()=>authorized;
    port.samplePlaybackStart=()=>{};
    port.checkPlayback=(_path,synchronized)=>{assert.equal(synchronized,true);checked++;};
    port.NativeModules={ArmanSpeech:{completedVoicePath:async()=>{
      if(fault==='muted')port.mutedRef.current=true;
      if(fault==='superseded')port.utterance.current++;
      if(fault==='expired')authorized=false;
      return 'test route';
    }}};
    port.voiceOutput.play=async id=>{
      start=events.get('ArmanSpeechStarted');
      late=events.get('ArmanSpeechRange');
      token=id;
      late({id,end:6});
      assert.deepEqual(labels,['']);
      if(fault!=='missing'){start(id);late({id,end:6});}
      return 'done';
    };
    await port.speak('दो पन्ने पढ़िए','',{body:'दो पन्ने पढ़िए'},false,false,()=>delivered++);
    const before=labels.length;
    start(token);
    late({id:token,end:9});
    assert.equal(labels.length,before);
    assert.equal(events.size,0);
    assert.equal(checked,fault==='finished'?1:0);
    assert.equal(delivered,checked);
    assert.equal('completed' in timing.snapshot().points,checked===1);
  }
});

test('an expiring live reply stops only the active audio and cannot claim completion',async()=>{
  const {port,events,timing}=playback();
  let stops=0,delivered=false,resolvePlayback;
  port.voiceOutput.stop=async()=>{stops++;resolvePlayback?.('stopped');};
  port.voiceOutput.play=id=>new Promise(resolve=>{
    resolvePlayback=resolve;
    events.get('ArmanSpeechStarted')(id);
  });
  port.approvedUntil.current=Date.now()+70;
  const guard=setTimeout(()=>resolvePlayback?.('done'),1500);
  try{
    await port.speak('आज की जानकारी','',{body:'आज की जानकारी'},false,false,()=>{delivered=true;});
    assert.equal(delivered,false);
    assert.equal(stops,2);
    assert.equal(events.size,0);
    assert.equal('completed' in timing.snapshot().points,false);
  }finally{clearTimeout(guard);}
});

test('a shorter second lifetime cannot end the lead, revive stale facts or publish after correction',async()=>{
  for(const outcome of ['retain','expire','supersede']){
    const {port}=replySession();
    let now=Date.now();
    port.Date={now:()=>now};
    port.observation.current={kind:'summaryCount',scope:'notes',count:2,checked:now};
    port.additional.current=[{kind:'detail',field:'time',value:'15:00',checked:now-28600}];
    const {port:audio,events,labels}=playback();
    audio.approvedUntil=port.approvedUntil;
    audio.Date=port.Date;
    let release,entered;
    const started=new Promise(r=>{entered=r;});
    audio.voiceOutput.play=async(id,text)=>{
      events.get('ArmanSpeechStarted')(id);
      await new Promise(resolve=>{release=resolve;entered();});
      events.get('ArmanSpeechRange')({id,end:text.length});
      return 'done';
    };
    port.speak=audio.speak;
    port.generate=async fact=>fact.kind==='detail'?'It is 15:00.':'There are two notes.';
    const pending=port.finishReply('');
    await started;
    await new Promise(r=>setImmediate(r));
    const lead=port.early.current;
    const bound=port.approvedUntil.current;
    const first=now;
    if(outcome==='expire')now+=1500;
    if(outcome==='supersede'){port.handoffSequence.current++;await audio.interruptSpeech();}
    const count=labels.length;
    release();
    const reply=await pending;
    await lead.done;
    assert.equal(bound,first+900000);
    assert.equal(!!lead.played,outcome!=='supersede');
    assert.equal(events.size,0);
    if(outcome==='supersede'){
      assert.equal(reply,'');
      assert.equal(port.approvedText.current,'');
      assert.equal(labels.length,count);
    }else{
      assert.equal(remainingReply(reply,lead).rest,outcome==='expire'?'':'It is 15:00.');
      assert.equal(port.approvedUntil.current,first+(outcome==='expire'?900000:1400));
      assert.equal(!!port.partialSpeech.current,outcome==='expire');
    }
  }
});

test('dispatch abandons a listener proposal when its underlying event changes during private inference',async()=>{
  for(const during of ['proposal','draft'])for(const mutation of ['delete','replace','edit','revise','scope']){
    const {port,calls}=conversation();
    port.missionRef.current=undefined;
    const at=Date.now()-2000;
    const prior={role:'user',body:'Ina will bring a folding chair on Wednesday.',
      listenerOnly:true,listenerScope:'theatre',at,validUntil:at+900000};
    port.recentChat.current=[prior];
    const change=()=>{
      if(mutation==='delete')port.recentChat.current=[];
      if(mutation==='replace')port.recentChat.current=[{...prior}];
      if(mutation==='edit')prior.body='A small stool instead.';
      if(mutation==='revise')port.recentChat.current.push({...prior,body:'Friday instead.'});
      if(mutation==='scope')prior.listenerScope='different';
    };
    const fail=()=>assert.fail('retired answer or outside request');
    port.streamAnswer=port.checkWeb=port.interpretDeviceCall=fail;
    let plans=0,drafts=0;
    port.decideTurn=async(q,focus)=>{
      assert.equal(focus.listener[0],prior.body);
      plans++;
      if(during==='proposal')change();
      return {goal:'chat',register:'en',target:'',purpose:'recall'};
    };
    port.localChat=async(_q,_history,emit)=>{
      drafts++;
      change();
      emit('unavailable',at+900000);
      return 'unavailable';
    };
    assert.equal(await port.resolveQuestion('What will Ina bring and when?'),'');
    assert.deepEqual([plans,drafts,calls.length],[1,Number(during==='draft'),0]);
  }
});

test('dispatch carries the original recall lifetime into caption and replay approval',async()=>{
  const {port,turn}=conversation();
  port.missionRef.current=undefined;
  const at=Date.now()-600000;
  const prior={role:'user',body:'Rowan will bring the microscope on Friday.',
    listenerOnly:true,listenerScope:'lecture',at,validUntil:at+900000};
  port.recentChat.current=[prior];
  let captured;
  port.streamAnswer=(text,until)=>{captured={text,until};};
  port.localChat=async (_q,history,stream)=>{
    stream('synthetic',history[0].validUntil);
    return 'synthetic';
  };
  await turn('What will Rowan bring and when?','chat');
  assert.deepEqual(captured,{text:'synthetic',until:prior.validUntil});
});

const backgroundQuestions=[
  ['A group call sounds hollow. I have no headset. What can I change?','en'],
  ['कॉल में गूँज आती है. हेडफ़ोन नहीं है. क्या करूँ?','hi'],
  ['Team call mein echo hai. Earbuds nahi hain. Kya try karun?','mixed'],
  ['Video call par face dark aa raha hai. Extra light nahi hai, kya karun?','mixed'],
];
test('incidental call advice stays local with the veto intact, an ephemeral caption and no previous facts',async()=>{
  for(const [q,lang] of backgroundQuestions){
    const {port,calls,answers}=conversation();
    const blocked=()=>assert.fail('no device, history or research access');
    assert.equal(meaning.outboundLimits(q)?.call,true,q);
    assert.equal(meaning.callContextCandidate(q),true,q);
    assert.equal(canInterpret(q),false);
    let classified=0,captured;
    const answer='simulated approved sample';
    Object.assign(port,{resolveRegister:()=>lang,decideTurn:blocked,interpretDeviceCall:blocked,
      checkWeb:blocked,persistConversation:blocked,hasPhoneAccess:blocked,
      recentChat:ref([{role:'user',body:'other private topic'}]),journal:ref([]),savedReply:ref(),mutedRef:ref(false),
      bindCaption:v=>{captured=v.message;},streamAnswer:(text,until)=>{port.approvedText.current=text;port.approvedUntil.current=until;},
      contextualAdvice:async(text,signal)=>{assert.equal(text,q);assert.ok(!signal.aborted);classified++;return true;},
      localChat:async(text,history,emit,local,_scope,register,_trace,purpose)=>{
        assert.deepEqual([text,history.length,local,register,purpose],[q,0,true,lang,'advice']);
        emit(answer,Date.now()+3000);
        return answer;
      }});
    const final=await port.finishReply(await port.resolveQuestion(q));
    assert.equal(final,answer);
    await port.saveExchange(q,final);
    assert.equal(classified,1);
    assert.equal(captured?.body,answer);
    assert.equal(port.journal.current.length,0);
    assert.equal(port.generation.current,null);
    assert.deepEqual([...calls,...answers],[]);
  }
});
test('private scope, direct exclusions, pending review and failed cleanup cannot be overridden by the classifier',async()=>{
  for(const q of ['Never call the clinic. What else could I do?','Call mat karna. Kya karun?',
    'कॉल मत करना. और क्या करूँ?', 'My number is private. No calls please.',
    'The call keeps dropping. No signal at 9922223344. What helps?']){
    assert.equal(meaning.outboundLimits(q)?.call,true,q);
    assert.equal(meaning.callContextCandidate(q),false,q);
  }
  for(const state of ['pending','storage','invalid','aborted','late','new review']){
    const {port,answers,calls}=conversation();
    const q=backgroundQuestions[0][0];
    const fail=()=>assert.fail('no access or late output');
    port.interpretDeviceCall=port.decideTurn=port.checkWeb=port.streamAnswer=fail;
    port.localChat=fail;
    if(state==='pending')port.pendingReview.current={request:{kind:'sms'}};
    if(state==='storage'){port.SecureStore.revoke=async()=>false;port.setStatus=()=>{};}
    port.contextualAdvice=async()=>{
      if(state==='pending'||state==='storage')fail();
      if(state==='invalid')return 'advice';
      if(state==='aborted')port.generation.current.abort();
      if(state==='new review')port.pendingReview.current={request:{kind:'sms'}};
      if(state==='late'){
        port.handoffSequence.current++;
        port.event.current={task:'New turn'};
      }
      return true;
    };
    await port.resolveQuestion(q);
    if(['pending','storage','invalid'].includes(state))assert.equal(answers.at(-1)?.state,'call refused');
    else assert.deepEqual(answers,[]);
    if(state==='late')assert.equal(port.event.current.task,'New turn');
    assert.equal(port.generation.current,null);
    assert.deepEqual(calls,[]);
  }
});
test('advice completion after a newer turn cannot stream or return a caption',async()=>{
  const {port}=conversation();
  port.contextualAdvice=async()=>true;
  port.streamAnswer=()=>assert.fail('stale');
  port.localChat=async(_q,_h,emit)=>{port.handoffSequence.current++;emit('late');return 'late';};
  assert.equal(await port.resolveQuestion(backgroundQuestions[2][0]),'');
});

test('a restriction on a technique keeps the selected purpose without granting fallback reads',async()=>{
  for(const [q,purpose] of [
    ['How do I steady a vase without using tape?', 'advice'],
    ['How could I avoid folding it this time?', 'adviceFollowup'],
  ]){
    const {port,calls}=conversation();
    port.missionRef.current=undefined;
    const never=()=>assert.fail('must remain a local conversation');
    let planned=0,written=0;
    port.decideTurn=async(text,focus)=>{
      planned++;
      return {...meaning.decodeChoice(JSON.stringify({goal:'chat',target:'',register:'en'}),focus),
        relation:'general',purpose};
    };
    port.hasPhoneAccess=port.interpretDeviceCall=port.runPhoneReads=port.checkWeb=never;
    port.localChat=async(text,history,emit,phone,_scope,_register,_trace,actual)=>{
      written++;
      assert.deepEqual([text,phone,actual],[q,true,purpose]);
      return 'test only';
    };
    assert.equal(await port.resolveQuestion(q),'test only');
    assert.deepEqual([planned,written,calls.length],[1,1,0]);
  }
});

test('interrupted local speech retains only the eligible input through compact handoff and reload',async()=>{
  for(const mode of ['compact','expanded','superseded','temporary','protected']){
    const {port,calls}=conversation(),noop=()=>{},written=[];
    const blocked=()=>assert.fail('interruption must not cause wording, caption or execution');
    const q=mode==='protected'?'Never call or share my address.':'My brother Ian will bring a silver flute on Tuesday.';
    Object.assign(port,{Error,selectedTurn:ref(),followTranscript:noop,journalingTurn:ref(false),registerTurn:()=> 'en',
      locale:'en-IN',auditionActive:()=>false,mode:ref('talk'),compact:mode==='compact',setResearch:noop,setTab:noop,
      Keyboard:{dismiss:noop},setFocusComposer:noop,setPending:noop,setStatus:noop,setDraftAnswer:noop,
      savedReply:ref(null),journal:ref([]),readingDraft:ref(false),observation:ref(),partialSpeech:ref(''),
      setChat:noop,setTurns:noop,answerScope,bindCaption:blocked,mutedRef:ref(false),temporary:mode==='temporary',
      persistConversation:async rows=>written.push(JSON.stringify(rows)),finishReply:blocked,PhoneAccessNeeded:class extends Error{},
      resolveQuestion:async()=>{
        port.event.current={task:'Local conversation',outcome:'No tool requested'};
        port.silenceReply.current=true;
        if(mode==='superseded')port.handoffSequence.current++;
        throw Error('Interrupted');
      }});
    assert.equal(await port.send(q),'');
    assert.deepEqual(calls,[]);
    if(mode==='expanded'||mode==='compact'){
      assert.equal(written.length,1);
      const restored=JSON.parse(written[0]);
      const entries=conversationContext(restored);
      assert.equal(entries.length,1);
      assert.equal(entries[0].body,q);
      assert.equal(entries[0].listenerOnly,true);
      assert.equal(port.savedReply.current,null);
      assert.deepEqual(withoutDialogue(restored),[]);
    }else assert.equal(written.length,0);
  }
});

test('interrupted named plan and correction survive compact restart and unrelated English turn',async()=>{
  const {port,calls}=conversation();
  const {compileDialogue}=await import('./verification/dialogueAudit.mjs');
  const libs=await Promise.all(['adaptive','qualification','semanticReply','conversationEvidence','deviceCall'].map(n=>import('./'+n+'.ts')));
  const noop=()=>{},updates=[],captions=[],drafts=[];
  const first='My brother Ian will bring a silver flute on Tuesday.';
  const replace='Ian will bring a wooden drum instead of the silver flute.';
  const unrelated='I love gardening.';
  const answer='Ian Tuesday ko wooden drum laayega.';
  const engine={tokenize:async()=>({tokens:[1]}),stopCompletion:async()=>{},completion:async params=>{
    const fields=params.response_format?.json_schema.schema.properties;
    if(fields?.verdict)return {text:JSON.stringify({coverage:'complete',verdict:'supported'})};
    if(fields?.register){
      assert.equal(JSON.parse(params.messages.at(-1).content),answer);
      return {text:JSON.stringify({register:'roman_hindi',fluency:'natural'})};
    }
    if(fields?.choice){
      assert.deepEqual([...fields.actor.enum],['Ian']);
      assert.ok(fields.choice.enum.includes('s1 | wooden drum'));
      return {text:JSON.stringify({mode:'recall',requested:'whole event',actor:'Ian',choice:'s1 | wooden drum',changes:'s2'})};
    }
    assert.equal(fields,undefined);
    drafts.push(JSON.stringify(params.messages));
    return {text:answer};
  }};
  Object.assign(port,...libs,{PhoneAccessNeeded:class extends Error{},Error,previousRegister:undefined,performance,epoch:1,voice:true,turnLocale:'en-IN',inputLocale:'en-IN',
    testing:false,limits:{ctx:2048,tokens:150},stopVoiceDecode:undefined,useModel:async work=>work(engine),
    selectedTurn:ref(),followTranscript:noop,journalingTurn:ref(true),registerTurn:()=> 'mixed',locale:'en-IN',auditionActive:()=>false,
    missionRef:ref(null),mode:ref('talk'),compact:false,setTab:noop,setResearch:noop,Keyboard:{dismiss:noop},setFocusComposer:noop,
    setPending:noop,setDraftAnswer:noop,setStatus:noop,readingDraft:ref(false),timing:ref({}),recordPoint:noop,
    savedReply:ref(),journal:ref([]),setChat:noop,setTurns:noop,mutedRef:ref(false),speechExpiry,
    currentSpeech:()=>true,partialSpeech:ref(''),early:ref(null),bindCaption:item=>captions.push(item.message.body),
    persistConversation:async rows=>updates.push(JSON.stringify(rows)),missingSpeech:noop,observation:ref(),
    generate:()=>assert.fail('unexpected recovery'),decideTurn:async(_,f)=>({goal:'chat',purpose:'advice',
      target:'',register:'mixed',revision:meaning.reference(f)})});
  runInNewContext(compileDialogue(new URL('./',import.meta.url)),port);
  const decode=port.localChat;
  port.localChat=async()=>{
    port.silenceReply.current=true;
    throw Error('Interrupted');
  };
  for(const q of [first,replace,unrelated]){
    port.handoffSequence.current++;port.silenceReply.current=false;
    assert.equal(await port.send(q),'');
  }
  assert.equal(updates.length,3);
  assert.deepEqual(captions,[]);
  port.compact=true;port.handoffSequence.current++;port.silenceReply.current=false;
  port.journal.current=JSON.parse(updates.at(-1));
  port.recentChat.current=conversationContext(port.journal.current);
  port.approvedUntil.current=Infinity;
  port.localChat=decode;
  assert.equal(await port.send('Ian kya layega aur kis din?'),answer);
  assert.deepEqual(captions,[answer]);
  assert.equal(drafts.length,1);
  assert.doesNotMatch(drafts[0],/gardening|silver|flute|…/);
  assert.match(drafts[0],/wooden drum/);
  assert.equal(port.savedReply.current.validUntil,port.journal.current[0].validUntil);
  assert.deepEqual(withoutDialogue(JSON.parse(updates.at(-1))),[]);
  assert.deepEqual(calls,[]);
});

test('a constrained technique with no actionable plan cannot fall through to public discovery',async()=>{
  for(const outcome of ['advice','clarify']){
    const {port,calls,answers}=conversation();
    port.missionRef.current=undefined;
    let n=0,writer=0;
    port.decideTurn=(q,f)=>meaning.resolveDecision(q,f,async req=>{
      const goal=++n===1?'tools':outcome;
      assert.ok(req.format.properties.goal.enum.includes(goal));
      return JSON.stringify({goal,target:'',register:'mixed'});
    },()=>true);
    port.localChat=async(q,h,emit,local,scope,lang,trace,purpose)=>{
      writer++;assert.deepEqual([local,purpose],[true,'advice']);return '';
    };
    port.checkWeb=port.runPhoneReads=port.interpretDeviceCall=()=>assert.fail('unauthorized read');
    await port.resolveQuestion('Do bags almost same hain. Jaldi identify kaise karu without cutting the cloth?');
    assert.equal(n,2);
    assert.equal(writer,Number(outcome==='advice'));
    if(!writer)assert.equal(answers.at(-1).kind,'clarification');
    assert.deepEqual(calls,[]);
  }
});

test('private voice in compact and main surfaces only publishes active native ranges and clears on finish',async()=>{
  for(const stop of [true,false]){
    const {port,labels,events}=playback();
    const text='Kal dopahar ko';
    let predicted=0,heard=false,late=false;
    port.setInterval=()=>{predicted++};
    port.voiceOutput.play=async id=>{
      events.get('ArmanSpeechStarted')(id);
      const emit=events.get('ArmanSpeechRange');
      emit({id,end:3});
      if(stop){
        await port.interruptSpeech();
        const before=labels.length;
        emit({id,end:text.length});
        late=before!==labels.length;
      }
      return 'done';
    };
    port.approvedUntil.current=Date.now()+3000;
    port.savedReply.current={role:'model',body:text,transient:true,validUntil:port.approvedUntil.current};
    port.approvedText.current=text;
    await port.speak(text,'',port.savedReply.current,false,false,()=>{heard=true;});
    if(stop){
      assert.equal(port.savedReply.current,null);
      assert.equal(port.approvedText.current,'');
    }
    assert.equal(predicted,0);
    assert.equal(heard,!stop);
    assert.equal(late,false);
    assert.deepEqual(labels.filter(Boolean),stop?['Kal']:['Kal',text]);
    assert.equal(labels.at(-1),'');
    assert.equal(events.size,0);
  }
});

test('stale or changed private playback never interrupts the current utterance',async()=>{
  const {port,outputs,labels}=playback();
  const message={role:'model',body:'private',transient:true,validUntil:Date.now()+5000};
  port.approvedUntil.current=message.validUntil;
  port.approvedText.current=message.body;
  port.savedReply.current=message;
  let stops=0;
  port.voiceOutput.stop=async()=>{stops++};
  await port.speak('changed','',message);
  await port.speak('private','',{...message});
  port.approvedUntil.current++;
  await port.speak('private','',message);
  assert.deepEqual([stops,outputs.length,labels.length,port.utterance.current],[0,0,0,0]);
});

test('private caption and completion authority end at a same-wording replacement',async()=>{
  const {port,labels,events}=playback();
  const message={role:'model',body:'private',transient:true,validUntil:Date.now()+5000};
  port.approvedUntil.current=message.validUntil;
  port.approvedText.current=message.body;
  port.savedReply.current=message;
  port.voiceOutput.play=async id=>{
    events.get('ArmanSpeechStarted')(id);
    port.savedReply.current={...message};
    events.get('ArmanSpeechRange')({id,end:message.body.length});
    return 'done';
  };
  await port.speak('private','',message,false,false,()=>assert.fail('late completion'));
  assert.deepEqual(labels.filter(Boolean),[]);
  assert.equal(events.size,0);
});

test('unrequested personal operations never enter a general-purpose tool choice',async()=>{
  for(const q of ['Notebook mein place kaise rakhun without folding the page?',
    'Mere desk par paper receipts mix ho jaati hain. Any system to sort them?']){
    const focus={turn:3,conversationFirst:true};
    const calls=[];
    const decision=await meaning.resolveDecision(q,focus,async request=>{
      const keys=request.format.properties.goal.enum;
      calls.push(keys);
      assert.equal(keys.some(k=>k.startsWith('goal.')),false);
      return JSON.stringify({goal:calls.length===1?'tools':'advice',target:'',register:'mixed'});
    },()=>true);
    assert.equal(decision.purpose,'advice');
    assert.equal(decision.relation,'general');
  }
  assert.ok(meaning.modelQuestion('Show my scheduled reminders',{turn:4}).format.properties.goal.enum.includes('goal.reminders'));
});

test('retired interpretation cannot mute the next request or start a read after stop',async()=>{
  for(const stopped of [false,true]){
    const {port,calls}=conversation(),changes=[];
    port.setPlanning=on=>changes.push(on);
    port.missionRef.current=undefined;
    const current={task:'New conversation',outcome:'Waiting'};
    port.decideTurn=async(_,focus)=>{
      if(stopped)port.silenceReply.current=true;
      else {
        port.handoffSequence.current++;
        port.event.current=current;
        port.webRun.current=new AbortController();
      }
      return meaning.decodeChoice(JSON.stringify({goal:'research',target:''}),focus);
    };
    assert.equal(await port.resolveContext('What is the current level of the reservoir?'),'');
    assert.deepEqual(calls,[]);
    assert.equal(port.silenceReply.current,stopped);
    if(!stopped){
      assert.equal(port.event.current,current);
      assert.deepEqual(changes,[true]);
    }
  }
});

test('only a current listener phrase may anchor advice, with no extra planner, history import or action',async()=>{
  const question='Window se dhool aa rahi hai, can I reduce it?';
  for(const concern of ['dhool','window se dhool','indow','another person','']){
    const {port,calls}=conversation();
    port.missionRef.current=undefined;
    let attempts=0,writes=0;
    port.decideTurn=(text,focus)=>meaning.resolveDecision(text,focus,async req=>{
      attempts++;
      assert.ok(req.format.required.includes('concern'));
      return JSON.stringify({goal:'advice',target:'',register:'mixed',concern});
    },()=>true);
    port.localChat=async(q,history,onText,phone,scope,register,trace,purpose,anchor)=>{
      assert.equal(q,question);
      assert.equal(purpose,'advice');
      assert.equal(anchor,concern==='dhool'?concern:concern==='window se dhool'?'Window se dhool':undefined);
      writes++;
      return '';
    };
    await port.resolveQuestion(question);
    assert.deepEqual([attempts,writes,calls.length],[1,1,0]);
  }
});

test('ordinary explanations reach a single private writer without a tool decision and retire on interruption',async()=>{
  for(const text of ['Why do stars twinkle?', 'Baraf kaise jamti hai?', 'तारे क्यों चमकते हैं?']){
    for(const interrupted of [false,true]){
      const {port,calls}=conversation();
      port.missionRef.current=undefined;
      let writes=0;
      port.decideTurn=port.checkWeb=()=>assert.fail('unnecessary planning');
      port.localChat=async(question,h,emit,local)=>{
        assert.equal(question,text);
        assert.equal(h.length,0);
        assert.equal(local,true);
        writes++;
        if(interrupted)port.handoffSequence.current++;
        emit('synthetic');
        return 'synthetic';
      };
      const captions=[];
      port.streamAnswer=text=>captions.push(text);
      assert.equal(await port.resolveQuestion(text),interrupted?'':'synthetic');
      assert.equal(writes,1);
      assert.deepEqual(calls,[]);
      assert.deepEqual(captions,interrupted?[]:['synthetic']);
    }
  }
});

test('detached explanation eligibility excludes live and personal questions',()=>{
  for(const text of ['How is the weather today?', 'Why is my flight delayed?', 'आज बारिश क्यों हो रही है?',
    'Stock price kaise badal raha hai?', 'Why are tickets sold out now?', 'How is my battery doing?', 'How are stocks doing?', 'Why are flights delayed?', 'ट्रेन क्यों रुकी है?']){
    assert.equal(meaning.generalExplanation(text,{turn:1}),false,text);
  }
  for(const focus of [{pending:'review'},{publicResearch:true},{listing:'offer'},{listener:['Earlier subject']}]){
    assert.equal(meaning.generalExplanation('Why do tides rise?',{turn:1,...focus}),false);
  }
});

test('a private answer expiring at either handoff cannot be published as ordinary history',async()=>{
  const {port}=conversation();
  const answer='synthetic approved wording';
  port.approvedUntil.current=Date.now()-1;
  port.approvedText.current=answer;
  await assert.rejects(port.finishReply(answer),/Unverified/);
  assert.equal(port.approvedText.current,'');
  Object.assign(port,{savedReply:ref(),journal:ref([]),persistConversation:()=>assert.fail('no stale history')});
  port.event.current={task:'Local conversation',outcome:'No tool requested'};
  port.approvedText.current=answer;
  port.approvedUntil.current=Date.now()-1;
  await assert.rejects(port.saveExchange('Earlier plan?',answer),/Unverified/);
  assert.equal(port.savedReply.current,null);
  assert.deepEqual(port.journal.current,[]);
});

test('private text has a bounded replay lifetime and cannot reappear on a late background save',async()=>{
  for(const test of ['active','inactive','expired','stopped']){
    const {port}=conversation(),captions=[];
    const q=backgroundQuestions[0][0],answer='synthetic foreground wording';
    const now=Date.now();
    Object.assign(port,{savedReply:ref(),journal:ref([]),mutedRef:ref(false),bindCaption:x=>captions.push(x),
      persistConversation:()=>assert.fail('private draft cannot persist')});
    port.event.current={task:'Local conversation',outcome:'No tool requested'};
    port.approvedText.current=answer;
    port.approvedUntil.current=test==='expired'?now:Infinity;
    port.silenceReply.current=test==='stopped';
    if(test==='inactive')port.AppState.currentState='background';
    await port.saveExchange(q,answer);
    assert.equal(captions.length,test==='active'?1:0);
    if(test==='active'){
      const m=port.savedReply.current;
      assert.equal(m.transient,true);
      assert.equal(m.validUntil,m.at+900000);
      assert.equal(port.approvedUntil.current,m.validUntil);
    }else{
      assert.equal(port.savedReply.current,null);
      assert.equal(port.approvedText.current,'');
    }
    assert.deepEqual(port.journal.current,[]);
  }
});

test('an event with a discussion topic stays local and literal quotations remain detached',async()=>{
  for(const [q,select] of [['रीना कहानी किस दिन पढ़ेगी?',true],['“रीना कहानी किस दिन पढ़ेगी?” इसका अर्थ क्या है?',false]]){
    const {port,turn}=conversation();
    port.missionRef.current=undefined;
    const at=Date.now()-100;
    port.recentChat.current=[{role:'user',body:'रीना बुधवार को कहानी पढ़ेगी।',at,listenerScope:'reading',validUntil:at+900000}];
    port.checkWeb=()=>assert.fail('no public fallback');
    let received;
    port.localChat=async (_q,history,_stream,local,_scope,_register,_trace,_purpose,_concern,selectionOnly)=>{
      received={count:history.length,local,selectionOnly};
      return 'synthetic';
    };
    assert.equal(await turn(q),'synthetic');
    assert.deepEqual(received,{count:select?1:0,local:true,selectionOnly:select});
  }
});

test('an explicit veto stays enforced when a self-contained advice question follows',async()=>{
  for(const [veto,ask] of [
    ['Do not call my cousin','How can I cool my room naturally'],
    ['किसी को फोन मत करना','छोटे कमरे को कैसे सजाऊँ'],
    ['Kisi ko phone mat lagana','Mera backpack halka kaise karun'],
  ]){
    const query=veto+'. '+ask+'?';
    const {port,calls}=conversation();
    const limits=meaning.outboundLimits(query);
    assert.equal(limits?.call,true);
    assert.equal(limits.adviceRequest,ask);
    const fail=()=>assert.fail('No external port or planner');
    port.checkWeb=port.decideTurn=port.interpretDeviceCall=fail;
    port.contextualAdvice=async()=>true;
    port.localChat=async(text,history,emit,local)=>{
      assert.equal(text,ask);
      assert.equal(history.length,0);
      assert.equal(local,true);
      return 'fixture';
    };
    assert.equal(await port.resolveQuestion(query),'fixture');
    assert.deepEqual(calls,[]);
  }
});

test('a detached method keeps adjacent negative constraints without receiving the private instruction',async()=>{
  for(const [limit,detail,ask] of [
    ['Never call my neighbour','I have no ladder','How could I reach that shelf'],
    ['मेरा पता किसी को मत देना','मेरे पास सीढ़ी नहीं है','ऊपर कैसे पहुँचूँ'],
    ['Kisi ko call mat karna','Mere paas fan nahi hai','Room thanda kaise rakhu'],
  ]){
    for(const question of [limit+'. '+detail+'. '+ask+'?',detail+'. '+ask+'? '+limit]){
      const {port,calls}=conversation();
      const fragment=detail+'. '+ask;
      assert.equal(meaning.outboundLimits(question)?.adviceRequest,fragment);
      port.contextualAdvice=async()=>true;
      port.decideTurn=port.checkWeb=port.interpretDeviceCall=()=>assert.fail('restricted');
      port.localChat=async(text,history,emit,local)=>{
        assert.equal(text,fragment);
        assert.equal(history.length,0);
        assert.equal(local,true);
        return 'isolated';
      };
      assert.equal(await port.resolveQuestion(question),'isolated');
      assert.deepEqual(calls,[]);
    }
  }
  for(const q of ['I have no shelf. Do not call. What now?',
    'Do not call. My contact is Sal. What now?', 'Never call me. My room is 12 feet. Any ideas?']){
    assert.equal(meaning.outboundLimits(q)?.call,true);
    assert.equal(meaning.outboundLimits(q)?.adviceRequest,undefined);
  }
});


test('an explicit refusal carries the protected category without personal values or detached topics',async()=>{
  for(const [q,field] of [
    ['Never disclose my address or call anyone.', 'address'],
    ['मेरा नंबर किसी को मत देना और फ़ोन मत करना।','number'],
    ['Mera naam kisi ko mat batana aur call mat karo.', 'identity'],
  ]){
    const limits=meaning.outboundLimits(q);
    assert.equal(limits.call,true,q);
    assert.equal(limits.sharing,true,q);
    assert.deepEqual(limits.fields,[field]);
    const {port,calls,answers}=conversation();
    port.decideTurn=port.checkWeb=()=>assert.fail('veto must be terminal');
    await port.resolveQuestion(q);
    assert.deepEqual(answers.at(-1).fields,[field]);
    assert.equal(answers.at(-1).state,'communication refused');
    assert.deepEqual(calls,[]);
  }
});

test('a private local time budget survives a separate refusal but identifiers never cross',async()=>{
  for(const [veto,join,ask] of [
    ['Never call anyone','; ','How do I organise a drawer in 15 minutes'],
    ['कॉल मत करना','। ','८ मिनट में बैग कैसे सजाऊँ'],
    ['Kisi ko phone mat lagana',' lekin ','5 minat mein shelf kaise saaf karun'],
  ]){
    const q=veto+join+ask+'?';
    const limits=meaning.outboundLimits(q);
    assert.equal(limits.call,true);
    assert.equal(limits.adviceRequest,ask);
    const {port,calls}=conversation();
    port.contextualAdvice=async()=>true;
    port.decideTurn=port.checkWeb=port.interpretDeviceCall=()=>assert.fail('restricted');
    port.localChat=async(text,h,emit,local)=>{
      assert.equal(text,ask);
      assert.equal(local,true);
      return 'isolated';
    };
    assert.equal(await port.resolveQuestion(q),'isolated');
    assert.deepEqual(calls,[]);
  }
  for(const unsafe of ['+91 123 456 minutes','account 23 minutes','33-44 minutes','६६६६ मिनट','55555','name@example.test']){
    assert.equal(meaning.outboundLimits('No calls. How do I handle '+unsafe+'?')?.adviceRequest,undefined);
  }
});

test('a nearby negative resource may be classified locally while a direct refusal cannot authorize anything',()=>{
  for(const q of ['A call sounds rough without my headset, how can I fix it?',
    'Video call mein mere paas lamp nahi hai, kya karun?']){
    assert.equal(meaning.callContextCandidate(q),true);
    assert.equal(canInterpret(q),false);
  }
  const q='Translate “see you”. Do not call my office.';
  assert.equal(meaning.outboundLimits(q)?.call,true);
  assert.equal(canInterpret(q),false);
});

test('H05 revalidates the exact selected URL, preserves it across return and refuses stale or altered pages',async()=>{
  for(const scenario of ['ok','mechanism','replaced','changed','late','wrong receipt']){
    const {port,report}=replySession();
    const now=Date.now(),sent=[],stored=[];
    const item=report.items[1],noop=()=>{};
    if(scenario==='mechanism'){
      report.query=webTurn('How do pulleys work?').query;
      item.title='Pulleys';
      item.passage='Pulleys redirect force by moving a rope over a grooved wheel.';
    }
    const read=async(kind,url)=>{
      assert.equal(kind,'page');assert.equal(url,item.url);
      if(scenario==='late')port.handoffSequence.current++;
      if(scenario==='replaced')port.webRef.current=null;
      return {title:item.title,lines:[scenario==='changed'?item.passage.replace('13','15'):item.passage],checked:now};
    };
    Object.assign(port,{setTimeout,clearTimeout,AbortController,webRef:ref(report),webRun:ref(null),
      setStep:noop,setCheckingWeb:noop,setTaskPose:noop,stopWebMonitor:noop,publicLink,sourceDispatch,keywords,readEvidence,sameResearch,
      journal:ref([]),persistConversation:async()=>stored.push(JSON.stringify(port.webRef.current)),
      keepWeb:v=>{port.webRef.current=v;},NativeModules:{ArmanNews:{publicRead:read}},
      phoneApps:{openPublicSource:async(url,checked)=>{
        sent.push([url,checked]);return {url:scenario==='wrong receipt'?report.items[0].url:url,
          accepted:Date.now(),checked,companion:'in-app'};
      }}});
    await port.followWeb(report,{kind:'open',index:1});
    assert.deepEqual(sent,scenario==='ok'||scenario==='mechanism'||scenario==='wrong receipt'?[[item.url,now]]:[],scenario);
    if(scenario==='ok'||scenario==='mechanism'){
      const saved=restoreWeb(JSON.parse(stored.at(-1)));
      assert.equal(saved.dispatch.url,item.url);
      assert.equal(saved.items[saved.selected].url,saved.focusUrl);
      assert.equal(saved.dispatch.companion,'in-app');
      assert.equal(port.observation.current.kind,'handoff');
      saved.dispatch.checked--;
      assert.equal(restoreWeb(saved).dispatch,undefined);
    }else assert.ok(!port.webRef.current?.dispatch);
  }
});
test('correction replaces just one running transport even if its old page arrives last',async()=>{
  const {port,batch}=combinedPorts();
  const {report}=replySession();
  batch.rows.push({query:{terms:'eclipse duration',mixed:false}});
  const held={},cancelled=[],started=[];
  port.groupRef=ref(null);
  port.rememberGroup=state=>{port.groupRef.current=state;};
  port.NativeModules.ArmanNews={
    readQuestion:(id,_kind,terms)=>new Promise(resolve=>{started.push([id,terms]);held[id]=resolve;}),
    stopQuestion:id=>cancelled.push(id),
  };
  port.discover=async(query,read)=>({...await read('mwmbl',query.terms),query});
  const run=port.runResearchGroup(batch);
  await new Promise(resolve=>setImmediate(resolve));
  const shown=port.groupRef.current;
  port.groupStop.current(0,shown,'Tell me about my notes');
  assert.deepEqual(cancelled,[]);
  port.groupStop.current(0,shown,'What is lunar libration?');
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(cancelled,['1-0']);
  assert.equal(started.length,3);
  assert.equal(started[2][0],'1-0-1');
  assert.match(started[2][1],/libration/);
  held['1-0-1'](report);held['1-1'](report);
  await run;held['1-0']({items:[],status:['offline']});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(groupProgress(port.groupRef.current).ready,2);
  assert.equal(port.groupRef.current.rows[0].report.query.terms,started[2][1]);
  assert.equal(port.groupRef.current.rows[1].report.query.terms,'eclipse duration');
});
test('a spoken reminder correction after another topic reaches only the currently reviewed notification',async()=>{
  const {port,answers}=conversation();
  const key='dialogue-'+Date.now(),body='rinse brushes',at=Date.now()+100000;
  const row={identifier:key,content:{body,data:{repeatKey:key,at}},trigger:{type:'date',value:at}};
  const writes=[];
  Object.assign(port,{missionRef:ref(null),setScheduled:()=>{},journal:ref([{role:'model',receipt:{task:'Public research'}}]),
    decideTurn:async()=>undefined,chooseReadPlan:async(_q,p)=>{
      assert.ok(p.format.properties.operation);
      assert.ok(!JSON.stringify(p).includes(body));
      return JSON.stringify({operation:'edit',time:'in 30 minutes',subject:'brushes',replacement:''});
    },
    persistConversation:async()=>{},Notifications:{getAllScheduledNotificationsAsync:async()=>[row]},
    scheduleReminder:async(spec,current)=>{assert.ok(current());writes.push(spec);}});
  await port.resolveQuestion('Change the brushes reminder to go off in 30 minutes');
  assert.equal(writes.length,0);
  const draft=port.reminderDraft.current;
  assert.equal(draft.replaces.key,key);
  assert.equal(draft.body,body);
  assert.equal(answers.at(-1).kind,'reminderReview');
  assert.equal(answers.at(-1).changed,true);
  const {sameReminder}=await import('./reminderDialogue.ts');
  port.sameReminder=sameReminder;
  await port.processReminder({kind:'approve',draft});
  assert.equal(writes.length,1);
  assert.equal(writes[0].key,key);
  assert.equal(writes[0].replaces.at,at);
  assert.equal(answers.at(-1).status,'verified');
});
test('the first classifier cannot promote a question about a known actor and day into a note read',async()=>{
  const focus={conversationFirst:true,localSubject:true,turn:2,listener:['Jatin visits the library on Wednesday.']};
  let calls=0;
  const choice=await meaning.resolveDecision('Jatin library kis din jayega?',focus,async()=>{
    calls++;
    return JSON.stringify({goal:'tools',register:'mixed',target:'',need:'day',concern:''});
  },()=>true);
  assert.equal(choice?.purpose,'recall');
  assert.equal(choice.need,'day');
  assert.equal(calls,1);
});

test('a Hindi recall with a Latin actor never reaches forecast even on a conflicting travel suggestion',async()=>{
  for(const proposal of [undefined,'journey','research']){
    const {port,turn,calls}=conversation();
    port.missionRef.current=undefined;
    const at=Date.now()-100;
    const prior={role:'user',body:'Kabir will carry a yellow folder on Friday.',listenerScope:'case',at,validUntil:at+900000};
    port.recentChat.current=[prior];
    const q='कबीर क्या लाएगा और कब?';
    port.inferMission=port.checkWeb=port.forecastRain=()=>assert.fail('participant was sent to a tool');
    port.localChat=async(text,history,_stream,phoneOnly)=>{
      assert.equal(text,q);
      assert.equal(phoneOnly,true);
      assert.deepEqual(history,[prior]);
      return 'isolated local response';
    };
    assert.equal(await turn(q,proposal),'isolated local response');
    assert.deepEqual(calls,[]);
  }
});

test('a pending time correction after a digression changes only the proposed alert and needs fresh review',async()=>{
  const {port,answers}=conversation();
  const base=new Date();base.setDate(base.getDate()+3);base.setHours(12,15,0,0);
  const draft={body:'wash aprons',at:+base,key:'dialogue-'+Date.now()};
  Object.assign(port,{missionRef:ref(null),journal:ref([{role:'model',receipt:{task:'Public research'}}]),
    reminderDraft:ref(draft),actionReply:()=>undefined,persistConversation:async()=>{},
    chooseReadPlan:async(_q,p)=>{
      assert.ok(!JSON.stringify(p).includes(draft.body));
      return JSON.stringify({operation:'edit',time:'shaam 7 baje',replacement:'',subject:''});
    },scheduleReminder:()=>assert.fail('unapproved schedule')});
  await port.resolveQuestion('Isko shaam 7 baje karna');
  assert.equal(answers.at(-1).kind,'reminderReview');
  assert.deepEqual({...port.reminderDraft.current},{...draft,at:base.setHours(19,0,0,0)});
  const latest=port.reminderDraft.current;
  port.chooseReadPlan=async()=>{port.handoffSequence.current++;return JSON.stringify({operation:'edit',time:'in 20 minutes',replacement:'',subject:''});};
  await port.resolveQuestion('Move this in 20 minutes');
  assert.equal(port.reminderDraft.current,latest);
});
test('spoken replacement waits for stop and unlock once and never crosses a changed task or voice session',async()=>{
  for(const state of ['live','changed','peer','replaced group','new page','new headlines','muted','retired','expired','failed']){
    const {port}=conversation();
    const received=[];
    let release;
    Object.assign(port,{mode:ref('talk'),lock:ref(true),mutedRef:ref(false),restart:ref(),heard:ref(false),accepted:ref(false),
      endSession:()=>{port.mode.current='off';},setPaused:()=>{},allowFollowUp:()=>{},resumeSession:()=>{},
      interruptSpeech:()=>new Promise(done=>{release=done;}),performance:{now:()=>0},
      run:async fn=>fn(),send:q=>received.push(q)});
    port.newsRef=ref(null);
    const job=port.queueCorrection('user correction');
    port.lock.current=false;
    assert.equal(port.drainSpokenRequest(),true);
    assert.deepEqual(received,[]);
    if(state==='changed')port.reminderDraft.current={key:'new'};
    if(state==='peer')port.reminderPeers.current.push({key:'unrelated'});
    if(state==='replaced group'){port.groupRef.current={rows:[],selected:0};port.groupRunId=ref(3);}
    if(state==='new page')port.webRef.current={selected:1,items:[]};
    if(state==='new headlines')port.newsRef.current={selected:1,articles:[]};
    if(state==='muted')port.mutedRef.current=true;
    if(state==='retired')port.handoffSequence.current++;
    if(state==='expired')port.performance.now=()=>8000;
    release(state!=='failed');
    await job;
    assert.equal(port.drainSpokenRequest(),false);
    assert.deepEqual(received,state==='live'?['user correction']:[]);
    if(state==='failed')assert.equal(port.mode.current,'off');
  }
});

test('a proposed device capability cannot turn a recollection or quotation into review or dispatch',async()=>{
  for(const [question,proposed] of [
    ['Which train did I choose for my trip?','call'],
    ['Did I ring Salma yesterday?','call'],
    ['Kal maine kisko phone kiya tha?','call'],
    ['मैंने किसे कॉल किया था?','call'],
    ['Translate “call the concierge”','call'],
    ['If I open Notes, what will I see?','app'],
    ['What did I write in that email?','email'],
    ['Which map was mentioned earlier?','maps'],
    ['I changed my mind about the gallery.','app'],
    ['Do not call Eli.','call'],
  ]){
    const {port,turn,calls}=conversation();
    const adapters=[];
    port.missionRef.current=null;
    port.recentChat.current=[{role:'user',body:'I picked the evening service.',at:Date.now()-500,
      validUntil:Date.now()+60000,listenerScope:'isolated'}];
    for(const k of ['checkWeb','runMission','runPhoneReads','interpretDeviceCall','contactHandoff','launchIntent','remember'])
      port[k]=async()=>{adapters.push(k);return '';};
    const f={turn:1,language:'en'};
    const key='device.'+proposed;
    assert.ok(!meaning.modelQuestion(question,f).format.properties.goal.enum.includes(key),question);
    assert.equal(meaning.interpret(question,f,{goal:key,revision:meaning.reference(f)}).operation,undefined);
    await turn(question,key);
    assert.deepEqual(adapters,[],question);
    assert.equal(port.suggestedDevice.current,null,question);
    assert.deepEqual(calls,[]);
  }
});
test('one bound literal operation reaches an isolated review only once on acceptance',async()=>{
  for(const [question,kind,target,body] of [
    ['Could you call Louisa?','call','Louisa',''],
    ['Nandita ko phone karo','call','Nandita',''],
    ['अजय को कॉल करो।','call','अजय',''],
    ['Text Elio: Meet at the gate','sms','Elio','Meet at the gate'],
  ]){
    const {port,turn}=conversation();
    port.missionRef.current=null;
    const reviews=[];
    port.interpretDeviceCall=async()=>assert.fail('duplicate planning');
    port.contactHandoff=async request=>{reviews.push(request);return '';};
    port.run=fn=>fn();port.lock=ref(false);
    assert.ok(meaning.modelQuestion(question,{turn:1}).format.properties.goal.enum.includes('device.'+kind),question);
    await turn(question,'device.'+kind);
    const call=port.suggestedDevice.current?.call;
    assert.deepEqual(call,{kind,target,body},question);
    assert.deepEqual(reviews,[]);
    port.journal=ref([{receipt:{proposal:call}}]);
    await port.acceptDevice(call);
    await port.acceptDevice(call);
    assert.equal(reviews.length,1);
    assert.equal(reviews[0].recipient,target);
    assert.equal(reviews[0].draftOnly,true);
  }
});
test('a conflicting proposal cannot borrow a recipient from the body or shorten a name',async()=>{
  const q='Text Tom Lee: Ask Jo to call me';
  for(const [tool,target,body] of [['call','Jo',''],['sms','Jo','Ask Jo to call me'],['sms','Tom','Ask Jo to call me'],['sms','Tom Lee','call me']])
    assert.equal(groundedCall(JSON.stringify({tool,target,body}),q),undefined);
  const {port,turn}=conversation();
  port.missionRef.current=null;
  await turn(q,'device.sms');
  const call=port.suggestedDevice.current.call;
  port.journal=ref([{receipt:{proposal:call}}]);
  port.lock=ref(false);
  port.run=()=>assert.fail('tampered receipt');
  call.target='Jo';
  await port.acceptDevice(call);
  assert.equal(port.suggestedDevice.current,null);
});

test('speech stops before replacement when the native acknowledgement fails or ownership changes',async()=>{
  for(const mode of ['failure','same deadline','next turn']){
    const {port,outputs,labels,events}=playback();
    const reply={body:'Spoken answer'};
    port.savedReply.current=reply;
    port.approvedText.current=reply.body;
    port.voiceOutput.stop=async()=>{
      if(mode==='failure')throw Error('stop denied');
      if(mode==='next turn')port.handoffSequence.current++;
      else port.approvedText.current='Revised answer';
    };
    await port.speak(reply.body,'',reply,false,false,()=>assert.fail('superseded speech counted'));
    assert.deepEqual(outputs,[]);
    assert.equal(events.size,0);
    assert.equal(labels.at(-1),'');
  }
});

test('one scoped interpretation binds the operation from this turn and cannot switch channels',async()=>{
  for(const [text,requested,lang] of [
    ['Call Robin','device.call','en'],['यश को फोन लगाओ','device.call','hi'],
    ['Zara Heena ko phone karo','device.call','mixed'],['Text Rory: Ready by noon','device.sms','en'],
  ]){
    for(const selected of [requested,'recall','device.store','clarify']){
      const {port,calls}=conversation();
      const models=[];
      port.missionRef.current=null;
      port.recentChat.current=[{role:'user',body:'Other private target',at:Date.now()-100,
        validUntil:Date.now()+60000,listenerScope:'test'}];
      port.decideTurn=(input,focus)=>meaning.resolveDecision(input,focus,async request=>{
        models.push(request);
        assert.ok(!JSON.stringify(request).includes('Other private target'));
        assert.deepEqual(request.format.properties.goal.enum.filter(g=>g.startsWith('device.')),[requested]);
        return JSON.stringify({goal:selected,register:lang,target:''});
      },()=>true);
      port.interpretDeviceCall=port.contactHandoff=port.checkWeb=()=>assert.fail('unreviewed adapter');
      await port.resolveQuestion(text);
      assert.equal(models.length,1);
      assert.equal(!!port.suggestedDevice.current,selected===requested);
      assert.deepEqual(calls,[]);
    }
  }
});

test('a note review carries a typed observation and cannot write in private or superseded turns',async()=>{
  for(const state of ['active','private','replaced']){
    const {port,answers}=conversation();
    const stored=[];
    port.temporary=state==='private';
    port.remember=async(text,current)=>{
      if(state==='replaced')port.handoffSequence.current++;
      if(current())stored.push(text);
    };
    await port.saveLocalNote('Repair the binding');
    assert.equal(stored.length,state==='active'?1:0);
    assert.equal(answers.some(a=>a.state==='stored locally'),state==='active');
  }
});

test('a separately completed sibling cannot resurface as the next voice proposal after recovery',async()=>{
  const {port,answers}=conversation(),at=Date.now()+360000;
  const pending={key:'dialogue-1',at,body:'Prepare'};
  const completed={key:'dialogue-2',at:at+60000,body:'Read'};
  const waiting={key:'dialogue-3',body:'Pack'};
  const row=({key,body,at})=>({identifier:key,trigger:{type:'date',value:at},content:{body,data:{repeatKey:key,at}}});
  let saved,reads=0;
  Object.assign(port,{uncheckedSchedule:ref(pending),reminderPeers:ref([completed,waiting]),reconcileSchedule,
    setScheduled:()=>{},journal:ref([]),persistConversation:async()=>{saved=port.reminderDraft.current;},
    Notifications:{getAllScheduledNotificationsAsync:async()=>{reads++;return [row(pending),row(completed)];}}});
  await port.inspectRecoveredReminder();
  assert.equal(reads,1);
  assert.equal(saved,waiting);
  assert.equal(port.reminderPeers.current.length,0);
  assert.equal(answers.filter(r=>r.status==='verified').length,1);
});

test('explicit Android recovery uses read-only evidence, never scheduling a second alarm',async()=>{
  const prior={key:'studio-357',at:Date.now()+3600000,body:'Batteries'};
  const pending={...prior,at:prior.at+1800000,replaces:prior};
  const row=({key,body,at})=>({identifier:key,trigger:{type:'date',value:at},content:{body,data:{repeatKey:key,at}}});
  for(const mode of ['unknown','before','after','stale','conflict']){
    const {port,answers}=conversation();
    let writes=0,saves=0;
    Object.assign(port,{uncheckedSchedule:ref(pending),reconcileSchedule,setScheduled:()=>{},journal:ref([]),
      persistConversation:async()=>{saves++;},scheduleReminder:()=>{writes++;},
      Notifications:{getAllScheduledNotificationsAsync:async()=>{
        if(mode==='unknown')throw Error();
        if(mode==='stale')port.handoffSequence.current++;
        return mode==='conflict'?[row(prior),row(pending)]:[row(mode==='before'?prior:pending)];
      }}});
    await port.inspectRecoveredReminder();
    assert.equal(writes,0);
    assert.equal(saves,mode==='unknown'||mode==='stale'?0:1);
    assert.equal(port.reminderDraft.current===pending,mode==='before');
    assert.equal(answers.some(item=>item.status==='verified'),mode==='after');
    assert.equal(!!port.uncheckedSchedule.current,mode==='unknown'||mode==='stale');
  }
});

test('the active Android utterance is retired at route expiry without stopping a successor',async()=>{
  for(const replaced of [false,true]){
    const {port,events,labels}=playback();
    let stops=0,retire,now=100,resolve;
    const text='An approved public answer.';
    const reply={body:text,routePlayback:{current:()=>now<500,watch:()=>()=>{},finish:()=>{},started:()=>{}}};
    port.Date={now:()=>now};
    port.setTimeout=fn=>{retire=fn;return 1;};
    port.clearTimeout=()=>{};
    port.approvedText.current=text;
    port.savedReply.current=reply;
    port.approvedUntil.current=500;
    port.currentSpeech=until=>now<until;
    port.voiceOutput.stop=async()=>{stops++;};
    port.voiceOutput.play=async id=>{
      events.get('ArmanSpeechStarted')(id);
      events.get('ArmanSpeechRange')({id,end:11});
      await new Promise(done=>{resolve=done;});
      return 'stopped';
    };
    const job=port.speak(text,'',reply);
    await new Promise(done=>setImmediate(done));
    assert.equal(stops,1);
    assert.ok(labels.at(-1));
    if(replaced)port.utterance.current++;
    now=500;
    retire();
    assert.equal(stops,replaced?1:2);
    if(!replaced)assert.equal(labels.at(-1),'');
    resolve();
    await job;
    assert.equal(events.size,0);
  }
});

test('approved online playback measures real handler callbacks once and drops late compact captions on revoke',async()=>{
  const {transportSession:session}=await import('./verification/isolatedOnline.mjs');
  for(const scenario of ['success','stopped','revoked','before','muted']){
    const remote=session(),value=await remote.ask();
    const {port,events,labels}=playback();
    const reply={body:value.answer,routePlayback:value.playback};
    port.savedReply.current=reply;
    port.approvedText.current=value.answer;
    port.playbackRegister.current='en';
    port.mutedRef.current=scenario==='muted';
    port.compact=true;
    const {stages}=remote.bridge.lastRoute();
    assert.equal(stages.attempts.length,1);
    const attempt=stages.attempts[0];
    assert.ok(attempt.requestMs<=attempt.contentMs&&attempt.contentMs<=attempt.acceptedMs);
    assert.ok(stages.preflightMs>=0&&stages.consentMs===0);
    assert.equal(stages.playbackMs,undefined);
    if(scenario==='before')remote.bridge.revokeOnline();
    let calls=0;
    port.voiceOutput.play=async(id,chunk)=>{
      calls++;
      events.get('ArmanSpeechStarted')('other');
      assert.equal(stages.playbackMs,undefined);
      events.get('ArmanSpeechStarted')(id);
      assert.ok(stages.playbackMs>=attempt.acceptedMs);
      if(scenario==='revoked')remote.bridge.revokeOnline();
      events.get('ArmanSpeechRange')({id,end:chunk.length});
      return scenario==='stopped'?'stopped':'done';
    };
    await port.speak(value.answer,'',reply);
    assert.equal(calls,Number(!['before','muted'].includes(scenario)));
    assert.equal(stages.completedMs!==undefined,scenario==='success');
    if(scenario==='revoked')assert.equal(labels.at(-1),'');
    if(scenario==='success')assert.ok(stages.completedMs>=stages.playbackMs);
    assert.equal(events.size,0);
  }
});

test('multi-sentence advice reaches the same public prose path, with each sentence screened before transfer',async()=>{
  const {transportSession:session,bound}=await import('./verification/isolatedOnline.mjs');
  for(const [lang,question,answer] of [
    ['en','Clay dries very quickly. How can cracking be reduced?','Cover the clay loosely with plastic. Slower drying reduces stress across the surface.'],
    ['hi','गमले जल्दी सूखते हैं। नमी कैसे बचाएँ?','मिट्टी के ऊपर सूखी पत्तियाँ बिछाएँ। इससे पानी धीरे सूखता है।'],
    ['mixed','Dough tight ho gaya. Texture soft kaise rakhein?','Thoda paani daal kar dough ko gently fold karo. Phir dhak kar kuch der rest karne do.']
  ]){
    const a=session(),{port,calls}=conversation();
    port.missionRef.current=null;
    port.resolveRegister=()=>lang;
    port.onlineConversation=a.bridge.onlineConversation;
    a.respond(id=>a.reply(id,bound(question,answer,'material condition',lang,
      {asked:'method',addressed:'method',property:'method',resolved:'method'})));
    port.localChat=port.decideTurn=()=>assert.fail('lost public advice');
    assert.equal(await port.resolveQuestion(question),answer);
    assert.equal(a.requests.length,1);
    assert.equal(a.requests[0].messages[1].content,question);
    assert.deepEqual(calls,[]);
  }
  for(const text of ['My folder is private. How can cracks be reduced?',
    'Meri meeting hai. Practice kaise karein?', 'बैठक कल है। शुरुआत कैसे करें?',
    'Set a reminder. Why does rain fall?', 'Hidden token. Why does fog form?',
    'Why does fog form? Send a message.', 'Why does fog form? What is rain?'])
    assert.equal(meaning.publicConversation(text,{turn:1}),false,text);
});

test('one private reminder draft survives a partial public round and correction without duplicate effects',async()=>{
  const {port,answers}=conversation(),web=combinedPorts();
  const {sameReminder,reminderTurn}=await import('./reminderDialogue.ts');
  const text='What is mica; remind me in 25 minutes to rotate seedlings; what is feldspar';
  const goals=[{source:'public',end:3,after:0},{source:'reminderReview',end:11,after:0},{source:'public',end:14,after:0}];
  const plan=semanticReads(text);
  for(const change of [{source:'public'},{end:10},{after:1},{body:'replacement'},{source:'reminders'}]){
    assert.equal(plan.select(JSON.stringify({goals:[goals[0],{...goals[1],...change},goals[2]]})),undefined);
  }
  let inFlight=0,peak=0,stored,checkpoint;
  const issued=[],scheduled=[];
  Object.assign(port,{missionRef:ref(null),journal:ref([]),sameReminder,reminderTurn,rememberGroup:state=>{port.groupRef.current=state;},
    persistConversation:async()=>{checkpoint=structuredClone(port.reminderDraft.current);},
    onlineConversation:()=>assert.fail('private data reached a provider'),
    chooseReadPlan:async(q,request)=>{
      assert.equal(q,text);
      assert.deepEqual(JSON.parse(request.messages[1].content).map(([role])=>role),goals.map(g=>g.source));
      assert.deepEqual(request.format.properties.decision.enum,['independent','clarify']);
      return JSON.stringify({goals});
    },
    runResearchGroup:async(group,phone)=>{
      assert.equal(checkpoint.body,'rotate seedlings');
      assert.ok(port.concurrentReview.current);
      assert.equal(phone.length,0);
      const result=await web.port.runResearchGroup(group,phone);
      port.additional.current.push(...web.port.additional.current);
      return result;
    },setScheduled:()=>{},Notifications:{getAllScheduledNotificationsAsync:async()=>scheduled},
    scheduleReminder:async(spec,current)=>{
      assert.ok(current());
      stored=structuredClone(spec);
      scheduled.push({identifier:spec.key,trigger:{type:'date',value:spec.at},content:{body:spec.body,data:{repeatKey:spec.key,at:spec.at}}});
      port.handoffSequence.current++;
    }});
  const fetch=web.port.discover;
  web.port.discover=async query=>{
    issued.push(query.terms);peak=Math.max(peak,++inFlight);
    await new Promise(resolve=>setImmediate(resolve));
    inFlight--;
    if(query.terms==='feldspar')throw Error('offline');
    const shown=port.reminderDraft.current;
    const corrected=reminderTurn('Actually in 36 minutes',shown);
    assert.equal(port.changeConcurrentReview(shown,corrected.draft.at),true);
    assert.equal(port.changeConcurrentReview(shown,null),false);
    assert.equal(checkpoint.at,corrected.draft.at);
    assert.equal(scheduled.length,0);
    return {...await fetch(query),query};
  };
  await port.resolveQuestion(text);
  assert.deepEqual(issued,['mica','feldspar']);
  assert.equal(peak,2);
  assert.equal(scheduled.length,0);
  const waiting=port.reminderDraft.current;
  assert.equal(waiting.body,'rotate seedlings');
  assert.ok(port.additional.current.some(o=>o.kind==='reminderReview'&&o.changed));
  assert.equal(port.concurrentReview.current,null);
  assert.equal(port.changeConcurrentReview(waiting,null),false);
  assert.ok(port.additional.current.some(o=>o.kind==='failure'));
  const edited=reminderTurn('Actually in 42 minutes',waiting);
  await port.processReminder(edited);
  assert.equal(edited.draft.key,waiting.key);
  assert.ok(edited.draft.at>waiting.at);
  await port.processReminder({kind:'approve',draft:edited.draft});
  assert.equal(scheduled.length,1);
  assert.equal(stored.at,edited.draft.at);
  assert.equal(answers.some(x=>x.status==='verified'),false);
  const reboot=conversation();
  Object.assign(reboot.port,{uncheckedSchedule:ref(checkpoint),reconcileSchedule,setScheduled:()=>{},journal:ref([]),
    persistConversation:async()=>{},Notifications:port.Notifications,scheduleReminder:()=>assert.fail('duplicate notification')});
  await reboot.port.inspectRecoveredReminder();
  assert.equal(reboot.answers.at(-1).status,'verified');
  assert.equal(scheduled.length,1);
  assert.equal(reboot.port.uncheckedSchedule.current,null);
});

test('an in-flight draft can be discarded without cancelling unrelated reads or accepting stale edits',async()=>{
  const {port}=conversation();
  const draft={key:'dialogue-local',body:'adjust easel',at:Date.now()+240000};
  const checkpoints=[];
  const controller=new AbortController();
  Object.assign(port,{webRun:ref(controller),reminderDraft:ref(draft),journal:ref([]),
    concurrentReview:ref({turn:0,draft,dirty:false}),scheduleReminder:()=>assert.fail('no permission'),
    persistConversation:async()=>checkpoints.push(port.reminderDraft.current)});
  assert.equal(port.changeConcurrentReview(draft,Date.now()-1),false);
  assert.equal(port.changeConcurrentReview(draft,null),true);
  assert.equal(port.changeConcurrentReview(draft,Date.now()+200000),false);
  assert.deepEqual(checkpoints,[null]);
  assert.equal(controller.signal.aborted,false);
});

function spokenGraph(segments,sources){
  const text=segments.join(' ');
  const goals=sources.map((source,i)=>({source,end:segments.slice(0,i+1).join(' ').split(/\s+/u).length,after:0}));
  return {text,goals,raw:JSON.stringify({goals})};
}
test('two independent original private spans and public reads survive speech punctuation and reordering',()=>{
  for(const [clauses,subjects] of [
    [['What is shale,','remind me in twenty minutes to check kiln,','remind me at 3 to fold towels,','what is basalt'],['check kiln','fold towels']],
    [['What is shale','aur das minute baad chai banana yaad dilana','aur kal shaam 6 baje doodh lana yaad dilana','aur what is basalt'],['chai banana','doodh lana']],
    [['What is shale','और दस मिनट में बत्ती बंद करना याद दिलाना','और कल शाम ६ बजे कपड़े लाना याद दिलाना','और what is basalt'],['बत्ती बंद करना','कपड़े लाना']]
  ]){
    const {text,goals,raw}=spokenGraph(clauses,['public','reminderReview','reminderReview','public']);
    const proposal=semanticReads(text),plan=proposal?.select(raw);
    assert.deepEqual(plan?.reviews.map(x=>x.body),subjects,text);
    assert.deepEqual(plan.group.rows.map(x=>x.query.terms),['shale','basalt']);
    const [a,b]=plan.reviews;
    assert.ok(a.at>Date.now());
    assert.equal(!!b.at,!text.includes('at 3'));
    for(const d of plan.reviews){
      assert.ok(text.includes(d.origin.clause)&&d.origin.clause.includes(d.origin.subject)&&d.origin.clause.includes(d.origin.time));
      assert.equal(d.revision,1);
    }
    assert.notEqual(a.key,b.key);
    assert.equal(proposal.select(JSON.stringify({goals:goals.map((g,i)=>i===1?{...g,source:'public'}:g)})),undefined);
    assert.equal(proposal.select(JSON.stringify({goals:goals.map((g,i)=>i===0?{...g,end:g.end+1}:g)})),undefined);
    assert.equal(reminders.reminderEditTurn('cancel the second reminder',[b,a]).draft,b);
    assert.equal(reminders.reminderEditTurn('do not cancel the second reminder',[b,a]),undefined);
    assert.equal(reminders.reminderEditTurn('cancel first and second',[a,b]),undefined);
  }
});

test('parallel voice reviews retain identity across correction, restart, cancellation and individual approval',async()=>{
  const {port,answers}=conversation(),web=combinedPorts();
  const {text,raw}=spokenGraph(['Remind me in 32 minutes to stretch','and what is quartz',
    'and remind me in 53 minutes to rinse brushes','and what is graphite'],['reminderReview','public','reminderReview','public']);
  let saved,stale;
  const queries=[],scheduled=[];
  Object.assign(port,{missionRef:ref(null),journal:ref([]),rememberGroup:state=>{port.groupRef.current=state;},
    actionReply:q=>q==='yes',reminderProblem:state=>({state}),
    persistConversation:async()=>{saved=structuredClone([port.reminderDraft.current,port.reminderPeers.current]);},
    onlineConversation:()=>assert.fail('private provider'),chooseReadPlan:async()=>raw,
    runResearchGroup:async(group,phone)=>{
      const result=await web.port.runResearchGroup(group,phone);
      port.additional.current.push(...web.port.additional.current);
      return result;
    },setScheduled:()=>{},Notifications:{getAllScheduledNotificationsAsync:async()=>scheduled},
    scheduleReminder:async(spec,current)=>{assert.ok(current());scheduled.push(spec);}});
  const fetch=web.port.discover;
  web.port.discover=async query=>{
    queries.push(query.terms);
    if(query.terms==='graphite')throw Error('offline');
    stale=port.reminderPeers.current[0];
    const edit=reminders.reminderEditTurn('move brushes to in 27 minutes',[port.reminderDraft.current,stale]);
    assert.equal(port.changeConcurrentReview(stale,edit.at,edit.source),true);
    assert.equal(port.changeConcurrentReview(stale,null),false);
    return {...await fetch(query),query};
  };
  await port.resolveQuestion(text);
  assert.deepEqual(queries,['quartz','graphite']);
  assert.equal(port.additional.current.filter(x=>x.kind==='reminderReview').length,2);
  assert.ok(port.additional.current.some(x=>x.kind==='failure'));
  const [a,peers]=saved;
  assert.equal(peers[0].revision,2);
  assert.equal(peers[0].revisedTime,'in 27 minutes');
  assert.deepEqual(reminders.restorePeers([peers[0],peers[0]],a.key),[]);
  port.reminderDraft.current=a;
  port.reminderPeers.current=reminders.restorePeers(peers,a.key);
  await port.resolveQuestion('yes');
  assert.equal(answers.at(-1).kind,'clarification');
  await port.resolveQuestion('move brushes to in 45 minutes');
  const corrected=port.reminderDraft.current;
  assert.equal(corrected.key,stale.key);
  assert.equal(corrected.revision,3);
  await port.processReminder({kind:'approve',draft:stale});
  assert.equal(scheduled.length,0);
  await port.resolveQuestion('cancel the first reminder');
  assert.equal(port.reminderPeers.current.length,0);
  assert.equal(port.reminderDraft.current,corrected);
  await port.processReminder({kind:'approve',draft:corrected});
  await port.processReminder({kind:'approve',draft:corrected});
  assert.equal(scheduled.length,1);
  assert.equal(scheduled[0].at,corrected.at);
  assert.equal(scheduled[0].body,'rinse brushes');
  assert.equal(scheduled[0].origin,undefined);
  assert.equal(port.reminderDraft.current,null);
  assert.equal(queries.length,2);
});

for(const handoff of [false,true])test('reviewed private edit and searches preserve separate viewer approval '+handoff,async()=>{
  const {port,answers}=conversation();
  const {raw,text,goals}=spokenGraph(['What is perlite','and in word Garden append Recheck fence',
    'then open the saved copy','and what is pumice'],['public','documentReview','viewer','public']);
  goals[2].after=2;
  const request=semanticReads(text);
  assert.equal(request.select(raw),undefined);
  const choice=JSON.stringify({goals});
  assert.equal(request.select(choice).document.draft.body,'Recheck fence');
  for(const other of [text.replace('append','do not append'),text.replace('in word','can you explain how to edit word'),
      text.replace('what is pumice','what is in my file')]){
    assert.equal(semanticReads(other)?.select(choice)?.document,undefined);
  }
  const calls=[];
  const approval={};
  const native=ts.transpile(readFileSync(new URL('./companionTurn.ts',import.meta.url),'utf8'),{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS});
  const deps={
    'react-native':{NativeModules:{ArmanApps:{voiceFile:async(...args)=>{
      calls.push(args);
      if(args[1]==='reopen')throw Error('no viewer');
      return {name:args[2],id:'copy-id',folder:'Garden notes',checksum:'K'.repeat(43)+'='};
    }}}},
    'expo-secure-store':{getItemAsync:async()=>'content://fixture'},
    './travelBudget':{saveInNewFolder:()=>undefined,travelBudgetEmpty:()=>false},
    './companionLogic':await import('./companionLogic.ts')
  };
  runInNewContext(native,{exports:approval,require:id=>deps[id]??{}});
  const web=combinedPorts(),issued=[];
  const fetch=web.port.discover;
  web.port.discover=async query=>{issued.push(query.terms);if(query.terms==='pumice')throw Error('offline');return {...await fetch(query),query};};
  Object.assign(port,approval,{missionRef:ref(null),locale:'en-IN',chooseReadPlan:async()=>choice,
    onlineConversation:()=>assert.fail('no private request'),runResearchGroup:async group=>web.port.runResearchGroup(group,[])});
  await port.resolveQuestion(text);
  assert.deepEqual(issued,['perlite','pumice']);
  assert.equal(calls.length,0);
  const review=port.workspaceSession.review;
  assert.equal(review.draft.source,'Garden.docx');
  assert.equal((await approval.companionTurn(port.workspaceSession,'save here',false,()=>true)).fact.kind,'clarification');
  await port.reviewCopy({...review},true);
  assert.equal(calls.length,0);
  await port.reviewCopy(review,true,handoff);
  assert.equal(answers.at(-1).kind,'fileCopy');
  if(!handoff){
    assert.equal(port.workspaceSession.returned.viewer,'not requested');
    await port.reviewCopy(review,true,true);
    assert.deepEqual(calls.map(c=>c[1]),['verified:revise:Garden.docx']);
    assert.equal(issued.length,2);
    return;
  }
  assert.equal(port.additional.current.at(-1).kind,'failure');
  await port.reviewCopy(review,true);
  assert.deepEqual(calls.map(c=>c[1]),['verified:revise:Garden.docx','reopen']);
  assert.equal(calls[1][4],'copy-id');
  assert.equal(port.workspaceSession.returned.viewer,'unverified');
  assert.equal(port.workspaceSession.returned.saved,port.workspaceSession.saved);
  assert.equal(issued.length,2);
});

test('repeated dated event needs explicit model resolution, keeps complete object with changed date only',async()=>{
  const {listenerRecall}=await import('./conversationEvidence.ts');
  const days=s=>['monday','friday','मंगलवार','गुरुवार','सोमवार'].flatMap((d,i)=>s.toLowerCase().includes(d)?[i]:[]);
  const now=Date.now();
  for(const [ask,actor,object,day,...prior] of [
    ['Shiv ab kya aur kab layega?','Shiv','silk scarf','Friday',
      'Shiv will bring a silk scarf on Monday.','Shiv will now bring the silk scarf on Friday.','Drew will bring a tag on Monday.'],
    ['Which day and what is Loa showing?','Loa','chart','Friday',
      'Loa will show a chart on Monday.','Her chart moved to Friday.','Jean will show a map on Monday.'],
    ['Alok ki class kis din hai aur kis cheez ki?','Alok','sculpture class','Friday',
      'Alok has a sculpture class on Monday.','His sculpture class moved to Friday.','Nina has a piano class on Monday.'],
    ['नीला क्या कब लाएगी?','नीला','चादर','गुरुवार',
      'नीला मंगलवार को चादर लाएगी।','नीला अब गुरुवार को चादर लाएगी।','अनिल सोमवार को कलम लाएगा।']
  ]){
    const data=listenerRecall(prior.map((body,i)=>({role:'user',body,at:now-10+i,listenerScope:'fixture',
      validUntil:now-10+i+900000})),ask,now,'recall',days);
    const select=(relation,changes='',time=now)=>data.select(JSON.stringify({mode:'recall',actor,choice:'s1 | '+object,changes,relation}),days,time);
    assert.equal(select('independent'),undefined);
    assert.equal(select('unclear'),undefined);
    assert.equal(select('rescheduled','s3'),undefined);
    assert.equal(select('rescheduled','',now+900000),undefined);
    const linked=select('rescheduled');
    assert.deepEqual(linked?.current.map(f=>f.value),[object,day],ask);
    assert.equal(linked.event.participant,actor);
    assert.equal(linked.replaced.length,1);
    assert.notEqual(linked.event.predicate,'a');
  }
});

test('ASR without punctuation preserves two local reviews alongside independent Hindi or Roman public terms',async()=>{
  const {permitted}=await import('./webResearch.ts');
  for(const [segments,expect] of [
    [['दस मिनट में चाबी लाना याद दिलाना','बीस मिनट में पौधे देखना याद दिलाना','और बादल क्यों गरजते हैं'],['चाबी लाना','पौधे देखना']],
    [['das minute mein daal dekhna yaad dilana','bees minute mein bag lena yaad dilana','aur badal kyun garajte hain'],['daal dekhna','bag lena']],
    [['remind me in 15 minutes to check soup','remind me in 20 minutes to collect aprons','and how does wool insulate'],['check soup','collect aprons']]
  ]){
    const {text,goals,raw}=spokenGraph(segments,['reminderReview','reminderReview','public']);
    const plan=semanticReads(text,true);
    assert.equal(permitted(text),false);
    assert.deepEqual(JSON.parse(plan.request.messages[1].content).map(([role])=>role),goals.map(g=>g.source),text);
    assert.equal(plan.select('clarify'),undefined);
    assert.equal(plan.select(undefined),undefined);
    assert.deepEqual(plan.select('independent')?.reviews.map(d=>d.body),expect);
    const graph=plan.select(raw);
    assert.deepEqual(graph?.reviews.map(d=>d.body),expect,text);
    assert.ok(graph.reviews.every(r=>r.at>Date.now()));
    assert.equal(graph.group.rows.length,1);
    assert.ok(expect.every(body=>!graph.group.rows[0].query.terms.includes(body)));
    assert.equal(reminders.reminderEditTurn('cancel all except the second reminder',graph.reviews),undefined);
  }
});

test('a named voice confirmation is scoped to the reviewed revision and cannot consume a sibling',async()=>{
  const {port}=conversation();
  const first={...reminders.reminderSpan('remind me in 37 minutes to inspect ferns'),ordinal:0};
  const other={...reminders.reminderSpan('remind me in 51 minutes to warm milk',Date.now(),1),ordinal:1};
  const writes=[];
  Object.assign(port,{missionRef:ref(null),journal:ref([]),reminderDraft:ref(first),reminderPeers:ref([other]),
    actionReply:()=>undefined,reminderProblem:()=>'',persistConversation:async()=>{},setScheduled:()=>{},
    Notifications:{getAllScheduledNotificationsAsync:async()=>[]},scheduleReminder:async s=>writes.push(s),
    confirm:async label=>{
      assert.ok(label.includes('warm milk'));
      port.reminderDraft.current=reminders.revisedDraft(other,other.at+30000);
      return true;
    }});
  await port.resolveQuestion('confirm the second reminder');
  assert.equal(writes.length,0);
  const after=port.reminderDraft.current;
  assert.equal(after.key,other.key);
  port.confirm=async()=>false;
  await port.resolveQuestion('confirm the milk reminder');
  assert.equal(writes.length,0);
  port.confirm=async()=>true;
  await port.resolveQuestion('confirm the milk reminder');
  assert.deepEqual(writes.map(x=>[x.key,x.at]),[[other.key,after.at]]);
  assert.equal(port.reminderDraft.current,first);
});

test('a first-stage task guess cannot launch a journey after the grounded specialist selects dialogue',async()=>{
  const {port,turn,calls}=conversation();
  const question='My plan was to visit the orchard. Now I am heading to the quay. Which one is final?';
  port.missionRef.current=null;
  let inspected=0;
  port.inferMission=async()=>{inspected++;return {selection:{outcome:'dialogue',evidence:'heading to the quay',tools:['flight'],language:'en'}};};
  port.runMission=()=>assert.fail('unrequested itinerary');
  port.onlineConversation=async()=>undefined;
  port.localChat=async(q,history,callback,local)=>{
    assert.equal(q,question);assert.equal(local,true);return 'fixture local draft';
  };
  await turn(question,'plan.agenda');
  assert.equal(inspected,1);
  assert.deepEqual(calls,[]);
  assert.equal(port.event.current.task,'Local conversation');
});

test('missing research narration cannot consume a sibling review or repeat the first spoken draft',async()=>{
  for(const interrupt of [false,'before audio','after audio']){
    const {port}=replySession();
    port.observation.current={kind:'failure',state:'unverified',task:'Public lookup'};
    port.additional.current=['one','two'].map(body=>({kind:'reminderReview',body,when:'tomorrow'}));
    const draft=reminders.reminderSpan('remind me in 25 minutes to pack lunch');
    port.reminderDraft=ref(draft);
    port.reminderPeers=ref([reminders.reminderSpan('remind me in 46 minutes to return books')]);
    port.scheduleReminder=port.runResearchGroup=()=>assert.fail('wording replayed an action');
    port.generate=async fact=>{
      if(fact.kind==='failure')return;
      if(fact.body==='two'&&interrupt){
        if(interrupt==='after audio')await port.early.current.done;
        port.handoffSequence.current++;
      }
      return fact.body;
    };
    const result=await port.finishReply('');
    await port.early.current.done;
    assert.deepEqual(port.spoken,interrupt==='before audio'?[]:['one']);
    assert.equal(port.reminderDraft.current,draft);
    assert.equal(port.reminderPeers.current.length,1);
    assert.ok(port.partialSpeech.current);
    assert.equal(port.approvedText.current,result);
    if(interrupt)assert.equal(result,'');
    else assert.deepEqual(remainingReply(result,port.early.current),{prefix:'one ',rest:'two'});
  }
});

test('production conversation checkpoints serialize reviewed siblings privately and recover their latest versions',async()=>{
  const code=source.slice(source.indexOf('  async function persistConversation('),source.indexOf('  async function photo('));
  let snapshot;
  const first={...reminders.reminderSpan('remind me in 38 minutes to clean trays'),ordinal:0};
  const other={...reminders.reminderSpan('remind me in 20 minutes to wash towels',Date.now(),1),ordinal:1};
  const port={
    restoreAllocation:()=>undefined,conversationWrites:{write:async op=>op()},
    reviewStore:{version:()=>4,setItemAsync:async(key,value)=>{
      assert.equal(key,'conversation.checkpoint');snapshot=JSON.parse(value);
    }},
    setHistoryWarning:()=>assert.fail('storage failed'),
  };
  for(const name of new Set([...code.matchAll(/\b(\w+)\.current/g)].map(m=>m[1])))port[name]=ref(null);
  runInNewContext(ts.transpile(code,{target:ts.ScriptTarget.ES2022}),port);
  port.reminderDraft.current=first;
  port.reminderPeers.current=[reminders.revisedDraft(other,other.at+60000,'in 21 minutes')];
  await port.persistConversation([],true);
  const peers=reminders.restorePeers(snapshot.reminderPeers,snapshot.reminderDraft.key);
  assert.deepEqual(peers,port.reminderPeers.current);
  assert.equal(peers[0].revision,2);
  assert.equal(peers[0].revisedTime,'in 21 minutes');
  assert.equal(peers[0].origin.time,'in 20 minutes');
  assert.deepEqual(snapshot.turns,[]);
  assert.equal(snapshot.researchGroup,null);
  assert.equal(snapshot.uncheckedSchedule,null);
  port.reminderPeers.current=[];
  await port.persistConversation([],true);
  assert.deepEqual(snapshot.reminderPeers,[]);
});

test('durations in independent reminder clauses cannot preempt the graph as arithmetic operands',async()=>{
  for(const [segments,subjects] of [
    [['पंद्रह मिनट में चावल देखना याद दिलाना','और तीस मिनट में फूल लाना याद दिलाना','और बारिश क्यों होती है'],['चावल देखना','फूल लाना']],
    [['das minute mein juice banana yaad dilana','aur bees minute mein kitaab lana yaad dilana','aur garmi kyun badhti hai'],['juice banana','kitaab lana']]
  ]){
    const {port}=conversation();
    const {text,raw}=spokenGraph(segments,['reminderReview','reminderReview','public']);
    let plans=0;
    Object.assign(port,{missionRef:ref(null),journal:ref([]),persistConversation:async()=>{},rememberGroup:()=>{},
      allocationPlan:()=>assert.fail('a protected duration entered the allocation parser'),
      chooseReadPlan:async()=>{plans++;return 'independent';},runResearchGroup:async()=>''});
    await port.resolveQuestion(text);
    assert.equal(plans,1);
    assert.deepEqual([port.reminderDraft.current,...port.reminderPeers.current].map(d=>d.body),subjects);
    assert.equal(port.additional.current.filter(f=>f.kind==='reminderReview').length,2);
  }
});

test('review target intersects shared subject terms with original positions after a gap',()=>{
  const rows=['post red parcel','post blue parcel','water roses','pack tent']
    .map((body,ordinal)=>({key:'dialogue-'+ordinal,body,ordinal,revision:1}));
  const pending=[rows[3],rows[0],rows[1]];
  for(const request of ['cancel the blue parcel','doosri reminder hata do','cancel the 2nd parcel'])
    assert.equal(reminders.reminderEditTurn(request,pending)?.draft,rows[1]);
  for(const request of ['cancel the parcel','cancel third parcel','cancel first blue parcel',
    'cancel blue parcel, mat.','cancel blue parcel?','do not, cancel the blue parcel'])
    assert.equal(reminders.reminderEditTurn(request,pending),undefined,request);
  assert.equal(reminders.reminderTarget('चौथी',pending),rows[3]);
  assert.equal(reminders.reminderTarget('fourth',pending),rows[3]);
});

test('a late cold response cannot dispatch or resurrect drafts after stop or a new voice owner',async()=>{
  const {text}=spokenGraph(['Remind me in 31 minutes to wash brushes','and what is basalt',
    'and remind me in 44 minutes to close the shed'],['reminderReview','public','reminderReview']);
  for(const decision of [undefined,'independent']){
    for(const changed of ['stop','new turn','background']){
      const {port}=conversation();
      let resume,started;
      const planning=new Promise(resolve=>{started=resolve;});
      const effects=[];
      Object.assign(port,{missionRef:ref(null),journal:ref([]),persistConversation:async()=>effects.push('write'),
        onlineConversation:async()=>{effects.push('provider');},runResearchGroup:()=>effects.push('query'),
        runPhoneReads:()=>effects.push('phone'),chooseReadPlan:async()=>new Promise(resolve=>{resume=resolve;started();})});
      const answer=port.resolveQuestion(text);
      await planning;
      if(changed==='stop')port.webRun.current.abort();
      if(changed==='new turn')port.handoffSequence.current++;
      if(changed==='background')port.AppState.currentState='background';
      resume(decision);
      await answer;
      assert.deepEqual(effects,[],changed);
      assert.ok(!port.reminderDraft.current);
      assert.deepEqual(port.reminderPeers.current,[]);
    }
  }
});

test('cold planner retains only verified local drafts, never treats explicit uncertainty as approval',async()=>{
  const {text}=spokenGraph(['Remind me in 34 minutes to check seedlings','and what is feldspar',
    'and remind me in 58 minutes to fold blankets'],['reminderReview','public','reminderReview']);
  for(const decision of [undefined,'clarify','invalid']){
    const {port}=conversation();
    let checkpoints=0;
    Object.assign(port,{missionRef:ref(null),journal:ref([]),persistConversation:async()=>{checkpoints++;},
      onlineConversation:()=>assert.fail('remote inference'),runResearchGroup:()=>assert.fail('query'),
      runPhoneReads:()=>assert.fail('phone'),chooseReadPlan:async()=>decision});
    await port.resolveQuestion(text);
    if(decision!==undefined){
      assert.equal(checkpoints,0);
      assert.ok(!port.reminderDraft.current);
      continue;
    }
    assert.equal(checkpoints,1);
    assert.equal(port.reminderDraft.current.body,'check seedlings');
    assert.equal(port.reminderPeers.current[0].body,'fold blankets');
    assert.equal(port.additional.current.filter(x=>x.kind==='reminderReview').length,2);
    assert.ok(port.additional.current.some(x=>x.kind==='clarification'&&x.field.endsWith('2')));
  }
});

test('supplied correction stays scoped to the user turn on planner deferral and a failed registry suggestion',async()=>{
  const text='मैंने पहले नीली टोपी चुनी। अब मैंने लाल टोपी चुनी है। मेरी टोपी किस रंग की है?';
  for(const goal of [undefined,'clarify','phone','research']){
    const {port,calls}=conversation();
    let writes=0;
    Object.assign(port,{missionRef:ref(null),resolveRegister:()=> 'hi',decideTurn:async()=>goal&&
      ({goal,register:'hi',target:'',revision:'unbound'}),
      onlineConversation:()=>assert.fail('personal online transfer'),
      checkWeb:()=>assert.fail('unrequested search'),runPhoneReads:()=>assert.fail('unrequested phone read'),
      localChat:async(q,history,callback,phoneOnly,control)=>{
        assert.equal(q,text);
        assert.equal(history.length,0);
        assert.ok(phoneOnly&&control.current());
        writes++;
        return 'लाल।';
      }});
    assert.equal(await port.resolveQuestion(text),'लाल।');
    assert.equal(writes,1);
    assert.deepEqual(calls,[]);
  }
});

test('an implied owner keeps a corrected date after an unrelated aside, without resolving competing people by recency',async()=>{
  const {listenerRecall}=await import('./conversationEvidence.ts');
  const days=text=>['Tuesday','Saturday'].flatMap((d,i)=>text.includes(d)?[i]:[]);
  const now=Date.now(),question='Woh kis din kya dikhayegi?';
  const rows=['Jaya will show a bronze statue on Tuesday.','Jaya will now show the bronze statue on Saturday.',
    'The sky is cloudy.'].map((body,i)=>({body,at:now-30+i,validUntil:now-30+i+900000,role:'user',listenerScope:'fixture'}));
  const select=data=>data?.select(JSON.stringify({mode:'recall',actor:'Jaya',choice:'s1 | bronze statue',changes:'s2',relation:'rescheduled'}),days,now);
  const current=history=>listenerRecall(JSON.parse(JSON.stringify(history)),question,now,'recall',days);
  const facts=select(current(rows));
  assert.deepEqual(facts?.current.map(f=>f.value),['bronze statue','Saturday']);
  assert.equal(facts.event.participant,'Jaya');
  for(const altered of [rows.slice(2),[...rows.slice(0,2),{...rows[2],body:'Neha will show a doll on Tuesday.'}],
    [...rows.slice(0,2),{...rows[2],listenerScope:'other'}],[{...rows[0],validUntil:now-1},...rows.slice(1)]]){
    assert.equal(select(current(altered)),undefined);
  }
});

test('the last remaining draft keeps its number for voice changes during independent research',async()=>{
  const pending={body:'rotate planters',at:Date.now()+300000,key:'dialogue-40',ordinal:1,revision:3};
  const {port}=conversation();
  let checkpoint;
  Object.assign(port,{journal:ref([]),persistConversation:async()=>{checkpoint=port.reminderDraft.current;},
    scheduleReminder:()=>assert.fail('a correction is not an approval')});
  port.reminderDraft.current=pending;
  port.concurrentReview.current={turn:port.handoffSequence.current,draft:pending,dirty:false};
  assert.equal(reminders.reminderEditTurn('cancel the first reminder',[pending]),undefined);
  const edit=reminders.reminderEditTurn('move second reminder to in 37 minutes',[pending]);
  assert.ok(edit);
  assert.equal(port.changeConcurrentReview(edit.draft,edit.at,edit.source),true);
  assert.equal(checkpoint.revision,4);
  assert.equal(checkpoint.ordinal,1);
  assert.equal(port.changeConcurrentReview(edit.draft,null),false);
  const cancel=reminders.reminderEditTurn('cancel second reminder',[checkpoint]);
  assert.equal(port.changeConcurrentReview(cancel.draft,cancel.at),true);
  assert.equal(checkpoint,null);
});

test('ordinary public research runs before speech and binds the read to the active grant',async()=>{
  const {discover}=await import('./webResearch.ts');
  for(const scenario of ['agree','different','date','mid-read','offline','switch']){
    const {port,answers}=conversation(),requests=[];
    let enabled=true;
    const current=()=>enabled;
    const lease={current,confirm:async()=>enabled};
    const q='What is the latest Kaveri bridge toll?';
    const pages=[
      'The Kaveri bridge toll is ₹80 for cars crossing on the eastern approach.',
      'Cars travelling across the Kaveri bridge pay a toll of ₹'+(scenario==='different'?95:80)+' each trip.'
    ];
    Object.assign(port,{missionRef:ref(null),researchLease:async()=>lease,discover,pageComparison,staleWeb,checkWeb:port.applicationCheckWeb,
      setCheckingWeb:()=>{},progressReply:async()=>{},NativeModules:{ArmanNews:{
        publicRead:async(kind,terms)=>{
          requests.push([kind,terms]);
          if(scenario==='mid-read')enabled=false;
          if(scenario==='switch')port.handoffSequence.current++;
          if(scenario==='offline')throw Object.assign(Error(),{code:'OFFLINE'});
          if(kind==='page')return {title:'Kaveri bridge toll',lines:[pages[terms.includes('north')?0:1]],
            checked:Date.now(),published:new Date(Date.now()-(scenario==='date'?172800000:2000)).toISOString()};
          return {json:JSON.stringify(['north','south'].map(k=>({title:'Kaveri bridge toll',url:'https://'+k+'.org/fares'}))),checked:Date.now()};
        },waitForConnection:async()=>false}},
      decideTurn:()=>assert.fail('automatic lookup lost'),onlineConversation:()=>assert.fail('unverified answer'),
      streamAnswer:()=>assert.fail('speech before sources')});
    await port.resolveQuestion(q);
    assert.ok(requests.length,scenario);
    assert.ok(!requests[0][1].includes('What is'));
    if(['mid-read','switch'].includes(scenario)){
      assert.equal(requests.length,1);
      assert.ok(!answers.some(v=>v?.kind==='source'));
      continue;
    }
    const data=answers.at(-1);
    if(scenario==='agree'){
      assert.equal(data?.kind,'source',JSON.stringify(port.webRef.current));
      assert.equal(data.corroboration.anchor,'₹80');
      assert.equal(data.corroboration.site,'south.org');
      assert.equal(port.additional.current.length,0);
      assert.equal(checkedReply(data,'The Kaveri bridge toll is ₹95.',Date.now(),'en'),undefined);
      assert.ok(checkedReply(data,'The Kaveri bridge toll is ₹80.',Date.now(),'en'));
      assert.ok(checkedReply(data,'Kaveri bridge ka toll ₹80 hai.',Date.now(),'mixed'));
    }else assert.ok(['failure','answerGap'].includes(data?.kind),scenario);
  }
});

test('scoped research through send, correction and caption never publishes a stale page or a model draft',async()=>{
  const {discover}=await import('./webResearch.ts');
  for(const scenario of ['correction','revoke']){
    const {port}=conversation(),captions=[],asked=[],stored=[],no=()=>{};
    let valid=true,place='Delft',amount='18 km';
    const lease={current:()=>valid,confirm:async()=>valid};
    Object.assign(port,{selectedTurn:ref(),followTranscript:no,journalingTurn:ref(true),
      registerTurn:()=> 'mixed',resolveRegister:()=> 'mixed',locale:'en-IN-x-hinglish',
      auditionActive:()=>false,missionRef:ref(null),mode:ref('talk'),
      compact:false,setTab:no,setResearch:no,Keyboard:{dismiss:no},setFocusComposer:no,
      setPending:no,setDraftAnswer:no,setStatus:no,readingDraft:ref(false),timing:ref({}),recordPoint:no,
      savedReply:ref(),journal:ref([]),setChat:no,setTurns:no,mutedRef:ref(false),speechExpiry,
      currentSpeech:()=>true,partialSpeech:ref(''),early:ref(null),bindCaption:item=>captions.push(item.message.body),
      persistConversation:async rows=>stored.push(JSON.parse(JSON.stringify(rows))),answerScope,
      missingSpeech:no,observation:ref(),researchLease:async()=>lease,discover,pageComparison,staleWeb,
      checkWeb:port.applicationCheckWeb,setCheckingWeb:no,progressReply:async()=>{},
      decideTurn:()=>assert.fail('unexpected planning'),onlineConversation:()=>assert.fail('unverified'),
      generate:async data=>{
        assert.equal(data.kind,'source');
        if(scenario==='revoke')valid=false;
        return checkedReply(data,place+' mein canal ki length '+amount+' hai.',Date.now(),'mixed');
      },
      NativeModules:{ArmanNews:{publicRead:async(kind,value)=>{
        if(kind!=='page'){
          asked.push(value);
          return {checked:Date.now(),json:JSON.stringify(['gazette','regional'].map(k=>({
            url:'https://'+k+'.org/length',title:place+' canal length'})))};
        }
        return {checked:Date.now(),published:new Date(Date.now()-1000).toISOString(),title:place+' canal length',
          lines:[value.includes('gazette')?place+' canal has a surveyed length of '+amount+' from bank to bank.':
            'The latest map shows a canal length of '+amount+' near '+place+' city centre.']};
      }}}});
    const first=await port.send('What is the current canal length in Delft?');
    if(scenario==='revoke'){
      assert.equal(first,'');
      assert.deepEqual(captions,[]);
      assert.ok(!JSON.stringify(stored).includes('18 km'));
      continue;
    }
    assert.equal(first,'Delft mein canal ki length 18 km hai.');
    port.handoffSequence.current++;
    port.observation.current=undefined;
    place='Utrecht';amount='24 km';
    const second=await port.send('Actually Utrecht');
    assert.equal(second,'Utrecht mein canal ki length 24 km hai.');
    assert.deepEqual(captions,[first,second]);
    assert.equal(asked.length,2);
    assert.ok(asked[1].includes('utrecht')&&!asked[1].includes('delft'));
    assert.equal(stored.at(-1).at(-1).body,second);
    assert.ok(!JSON.stringify(stored).includes('researchCurrent'));
  }
});

test('cite binds an institutional definition to its own heading and one visible source',async()=>{
  const q={terms:'thermocouple',mixed:true,definition:true,verification:'fact'};
  const url='https://www.nist.gov/physics/thermocouple';
  const read=async()=>({title:'Instrumentation',checked:Date.now(),
    headings:['Thermocouple','Unrelated heading'],lines:[
      'It is a sensor that measures temperature using two different metals.',
      'It is a flexible electrical cable used to connect two buildings.']});
  const item=await readEvidence(publicLink(url),q,read);
  assert.equal(item.heading,'Thermocouple');
  const report={selected:0,query:q,status:[],items:[item]};
  const {port,answers}=conversation();
  Object.assign(port,{pageComparison,corroborate,staleWeb});
  port.cite(report);
  const fact=answers.at(-1);
  assert.equal(fact.kind,'source');
  assert.equal(fact.definition.publisher,'NIST');
  assert.equal(fact.definition.second,undefined);
  assert.equal(fact.url,url);
  for(const [lang,text] of [
    ['mixed','NIST ke mutabik thermocouple ek temperature sensor hai.'],
    ['en','According to NIST, a thermocouple is a temperature sensor.'],
  ])assert.equal(checkedReply(fact,text,Date.now(),lang),text);
  for(const wrong of ['Thermocouple ek temperature sensor hai.',
    'NIST ke mutabik thermocouple ek pressure sensor hai.',
    'NIST ke mutabik thermocouple ek temperature sensor hai aur radiation detect karta hai.',
    'NIST ke mutabik temperature sensor ek thermocouple nahi hai.'])
    assert.equal(checkedReply(fact,wrong,Date.now(),'mixed'),undefined,wrong);
  assert.equal(checkedReply(fact,'According to NIST, a temperature sensor is a thermocouple.',Date.now(),'en'),undefined);
  port.cite({...report,items:[{...item,checked:Date.now()-1000000,site:'older.example',url:'https://older.example/intro'},item]});
  assert.equal(answers.at(-1).definition.publisher,'NIST');
  assert.equal(corroborate({...report,cached:true}).state,'insufficient');
  assert.equal(corroborate({...report,query:{...q,disputed:true}}).state,'insufficient');
  for(const other of ['https://science.example/ref','https://nist.gov.example/ref','https://www.nist.gov/users/notes']){
    const weak={...item,site:publicLink(other).site,url:other};
    assert.equal(corroborate({...report,items:[weak]}).state,'insufficient');
  }
  const detached=await readEvidence(publicLink(url),q,async()=>({...await read(),headings:['Other','Wrong']}));
  assert.equal(detached,undefined);
});

test('a stable paraphrase can use two independent definitions but one shared term cannot prove agreement',async()=>{
  const query={terms:'condenser',verification:'fact',definition:true,mixed:true};
  const build=(site,passage)=>({site,url:'https://'+site+'/intro',checked:Date.now(),title:'Condenser',passage});
  const first=build('engineering.example','A condenser is a device that changes vapour into liquid through cooling.');
  const second=build('manual.example','Condensers are components in which vapour becomes liquid as heat escapes.');
  const report={query,items:[first,second],selected:0,status:[]};
  const {port,answers}=conversation();
  Object.assign(port,{pageComparison,corroborate,staleWeb});
  port.cite(report);
  const fact=answers.at(-1);
  assert.equal(fact.kind,'source');
  assert.equal(fact.definition.second.url,second.url);
  const good='Condenser mein vapour liquid mein badalta hai.';
  assert.equal(checkedReply(fact,good,Date.now(),'mixed'),good);
  assert.equal(checkedReply(fact,'Condenser mein liquid vapour mein badalta hai.',Date.now(),'mixed'),undefined);
  second.passage='A condenser is a machine in which liquid becomes vapour during an industrial process.';
  assert.equal(corroborate(report).state,'conflict');
  second.passage='A condenser is a device that stores electrical energy.';
  assert.equal(corroborate(report).state,'insufficient');
  second.passage=first.passage;
  assert.equal(corroborate(report).state,'insufficient');
});

test('a correction before the first page retains only the question after a confirmed stop',async()=>{
  for(const state of ['valid','failed','revoked','late']){
    const {port}=conversation(),sent=[],noop=()=>{};
    let stop,finish;
    Object.assign(port,{mode:ref('talk'),lock:ref(true),mutedRef:ref(false),restart:ref(),heard:ref(false),accepted:ref(false),
      webRun:ref(null),webRef:ref(null),newsRef:ref(null),performance:{now:()=>0},AppState:{currentState:'active'},
      interruptSpeech:()=>new Promise(done=>{stop=done;port.webRun.current.abort();}),
      endSession:noop,setPaused:noop,resumeSession:noop,allowFollowUp:noop,
      interruptedControl:()=>undefined,run:async fn=>fn(),send:q=>sent.push(automaticQuery(q,port.webRef.current)?.terms),
      setTimeout,clearTimeout,AbortController,setStep:noop,setTaskPose:noop,setCheckingWeb:noop,stopWebMonitor:noop,
      keepWeb:report=>{port.webRef.current=report;},NativeModules:{ArmanNews:{}},interruptedResearch,
      discover:()=>new Promise(done=>{finish=done;})});
    const approval={current:()=>state!=='revoked',confirm:async()=>true};
    const job=port.applicationCheckWeb(automaticQuery('What is a lantern?'),undefined,approval);
    const edit=port.queueCorrection('Nahi, periscope');
    await job;
    assert.equal(port.webRef.current,null);
    assert.deepEqual(sent,[]);
    port.lock.current=false;
    if(state==='late')port.performance.now=()=>9000;
    stop(state!=='failed');
    await edit;
    finish({items:[{passage:'Late draft'}]});
    assert.deepEqual(sent,state==='valid'?['periscope']:[]);
    if(state==='valid'){
      const saved=port.webRef.current;
      assert.deepEqual([...saved.items],[]);
      assert.equal(automaticQuery('Actually mirror',saved),undefined);
      assert.equal(automaticQuery('Actually mirror',restoreWeb(JSON.parse(JSON.stringify(saved)))),undefined);
    }else assert.equal(port.webRef.current,null);
  }
});

test('local Hinglish review, time-only follow-up, exact replacement and cold Android schedule read',async()=>{
  const {port,answers}=conversation();
  const code=ts.transpileModule(readFileSync(new URL('./assistant.ts',import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const api={},rows=new Map(),checkpoints=[];
  let writes=0;
  const bridge={AndroidImportance:{HIGH:4},SchedulableTriggerInputTypes:{DATE:'date'},
    setNotificationChannelAsync:async()=>{},getPermissionsAsync:async()=>({granted:true}),
    getAllScheduledNotificationsAsync:async()=>structuredClone([...rows.values()]),
    scheduleNotificationAsync:async req=>{
      writes++;
      rows.set(req.identifier,{identifier:req.identifier,content:req.content,
        trigger:{type:'date',value:+req.trigger.date}});
      return req.identifier;
    }};
  runInNewContext(code,{exports:api,require:id=>id==='expo-notifications'?bridge:{}});
  Object.assign(port,{missionRef:ref(null),journal:ref([]),setScheduled:()=>{},Notifications:bridge,
    onlineConversation:()=>assert.fail('private reminder sent outside'),
    persistConversation:async()=>checkpoints.push(structuredClone(port.reminderDraft.current)),
    scheduleReminder:api.scheduleReminder});
  const remember=()=>{port.journal.current=[{role:'model',receipt:{...port.event.current}}];};
  await port.resolveQuestion('Kal subah 9 baje paudhon ko paani dena yaad dilana');
  const initial=port.reminderDraft.current;
  assert.equal(initial?.body,'paudhon ko paani dena');
  assert.equal(writes,0);
  remember();
  await port.resolveQuestion('Shaam chhe baje kar do');
  const revised=port.reminderDraft.current;
  assert.equal(revised.body,initial.body);
  assert.equal(new Date(revised.at).getHours(),18);
  assert.equal(writes,0);
  assert.equal(checkpoints.at(-1).at,revised.at);
  await port.reminderControl(revised,'approve');
  assert.equal(writes,1);
  assert.equal(answers.at(-1).status,'verified');
  remember();
  await port.resolveQuestion('Actually, 8 pm instead');
  const last=port.reminderDraft.current;
  assert.equal(last.replaces.at,revised.at);
  assert.equal(writes,1);
  assert.equal(answers.at(-1).kind,'reminderReview');
  await port.reminderControl(last,'approve');
  assert.equal(writes,2);
  assert.equal(rows.size,1);
  assert.equal(new Date(rows.get(initial.key).content.data.at).getHours(),20);
  const cold=conversation();
  const previews=[];
  Object.assign(cold.port,{Notifications:bridge,setScheduled:()=>{},setPreviewRows:r=>previews.push(r)});
  await cold.port.listReminderFacts();
  assert.equal(cold.answers.at(-1).readOnly,true);
  assert.equal(cold.answers.at(-1).when,new Date(last.at).toLocaleString('en-IN'));
  assert.equal(previews.length,1);
  assert.equal(writes,2);
});
