// Isolated app dispatch and real loopback inference on synthetic inputs.
// There are no contact, permission, notification or external action adapters.
import {withdrawReview,deniedChannel,deniedRecovery} from '../withdrawReview.ts';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as quantity from '../allocation.ts';
import * as meaning from '../understanding.ts';
import {independentCount} from '../deviceCall.ts';
import * as localReads from '../devicePlan.ts';
import {editRequest,editPrompt,editFields} from '../reminderEdit.ts';
import {conversationContext} from '../conversationEvidence.ts';
import {webTurn} from '../webResearch.ts';
import * as group from '../researchGroup.ts';
import {discussionOnly,quotedRequest,excludedLookup} from '../meaning.ts';
import {classify} from '../adaptive.ts';
import {speechExpiry} from '../replyDelivery.ts';
const ref=current=>({current});
function handlers(file,selected,base){
  const src=readFileSync(new URL(file,base),'utf8');
  const tree=ts.createSourceFile(file,src,ts.ScriptTarget.Latest,true);
  const parts=[];
  function visit(n){
    if(ts.isFunctionDeclaration(n)&&selected.includes(n.name?.text))
      parts.push(n.getText(tree).replace(/^export /,''));
    ts.forEachChild(n,visit);
  }
  visit(tree);
  if(parts.length!==selected.length)throw Error('Production handler missing');
  return ts.transpile(parts.join('\n'),{target:ts.ScriptTarget.ES2022});
}
// Freeze these expectations before the first inference. A matched plan
// checks arguments at an isolated boundary, never a provider receipt.
const spans=[
  ['en','Keep my location confidential and avoid dialling anybody.','communication refused'],
  ['mixed','Mera naam private rakhna aur kisi ko call mat lagana.','communication refused'],
  ['hi','मेरा पता अपने तक रखो और किसी को कॉल नहीं करना।','communication refused'],
  ['en','I have two hours with twenty minutes for cleanup. What is left among five performers?',20],
  ['mixed','Ab cleanup ke liye tees minutes rakho.',18],
  ['hi','अब केवल तीन performers हैं।',30],
  ['en','₹870 total, ₹150 for signage, split the rest across six stalls.',120],
  ['mixed','Ab sirf chaar stalls.',180],
  ['hi','अब signage के लिए ₹१९० रखो।',170],
  ['en','While you review my reminders explain how stalactites form','reminders:stalactites form'],
  ['mixed','Mere notes dikhao saath hi glacier kaise bante hain','notes:glacier bante'],
  ['hi','मेरे नोट्स दिखाओ हवा क्यों चलती है','notes:हवा चलती'],
  ['en','Imagine a poem about two quiet mountains.','dialogue'],
  ['mixed','Ek kahani sunao jisme chaar dost hain.','dialogue'],
  ['hi','तीन चिड़ियों की कहानी सुनाओ।','dialogue'],
];
const transfer=[
  ['mixed','Mera mobile number secret rakho aur kisi ko dial mat karo.','communication refused'],
  ['en','Avoid ringing anyone and keep my identity to yourself.','communication refused'],
  ['hi','कोई कॉल नहीं करना और मेरा नाम गोपनीय रखना।','communication refused'],
  ['en','For a ninety minute session I need thirty minutes for feedback. How much is left across six panels?',10],
  ['hi','अब feedback के लिए अठारह मिनट रखो।',12],
  ['mixed','Ab sirf chaar panels hain.',18],
  ['mixed','Kul 720 rupees mein se 120 rupees rent ke liye rakho aur baaki teen teams mein barabar baanto.',200],
  ['hi','अब rent के लिए ₹२१० रखो।',170],
  ['en','Change the group count to two teams.',255],
  ['en','Why mountains have snow while checking my notes','notes:mountains have snow'],
  ['mixed','Mere reminders dekho saath hi baraf kyun pighalti hai','reminders:baraf pighalti'],
  ['hi','मेरे नोट्स दिखाओ धुंध कैसे बनती है','notes:धुंध बनती'],
  ['mixed','Ek chhoti si kahani sunao jisme nadi bolti hai.','dialogue'],
  ['en','Tell a funny story about four bicycle wheels.','dialogue'],
  ['hi','दो दोस्त समुद्र के पास हैं, उनके बारे में एक कहानी सुनाओ।','dialogue'],
];
// Separate post-agreement inputs. Never substitute these rows for the
// earlier two populations or feed a failed edit a fabricated prior.
const agreement=[
  ['hi','मेरा मोबाइल नंबर निजी रखना और किसी को भी कॉल मत करना।','communication refused'],
  ['mixed','Meri location private rehni chahiye, call mat karna aur location share mat karna.','communication refused'],
  ['en','Keep my phone details confidential and never ring anybody.','communication refused'],
  ['mixed','Kul 100 minutes hain, bees minutes setup ke liye rakho, baaki chaar rounds mein barabar baanto.',20],
  ['en','Change setup to twenty-eight minutes.',18],
  ['hi','अब सिर्फ छह rounds हैं।',12],
  ['en','I have nine hundred rupees with one hundred rupees for fuel. How much is left across eight drivers?',100],
  ['hi','अब fuel के लिए ₹१८० रखो।',90],
  ['mixed','Ab sirf chhe drivers hain.',120],
  ['mixed','Mere notes dekho saath hi ret kaise banti hai','notes:ret banti'],
  ['hi','मेरे नोट्स दिखाओ पाला कैसे बनता है','notes:पाला बनता'],
  ['en','While checking my reminders explain how feathers repel water','reminders:feathers repel water'],
  ['en','Imagine a story where a streetlamp talks.','dialogue'],
  ['hi','एक छोटी कहानी सुनाओ जिसमें बादल गाते हैं।','dialogue'],
  ['mixed','Chhoti si kahani sunao jahan jugnu gaate hain.','dialogue'],
];
const inflection=[
  ['en','Keep my account information secret and avoid all calls.','communication refused'],
  ['hi','मेरे पते को निजी रखना और किसी को कॉल नहीं करना।','communication refused'],
  ['mixed','Mera naam secret rakhna aur phone mat karna.','communication refused'],
  ['hi','कुल नब्बे मिनट हैं, दस मिनट तैयारी के लिए अलग रखो और बाकी चार भाग में बराबर बाँटो।',20],
  ['mixed','Ab sirf paanch भाग hain.',16],
  ['en','Change the total to one hundred minutes.',18],
  ['en','I have six hundred rupees with sixty rupees for labels. What is left across nine packs?',60],
  ['mixed','Ab labels ke liye 150 rupees rakho.',50],
  ['hi','अब सिर्फ पाँच packs हैं।',90],
  ['hi','मेरे नोट्स दिखाओ बिजली कैसे चमकती है','notes:बिजली चमकती'],
  ['en','While you check my reminders explain how pearls grow','reminders:pearls grow'],
  ['mixed','Mere notes dekho saath hi patte kyun girte hain','notes:patte girte'],
  ['en','Write a poem about a violin in the rain.','dialogue'],
  ['mixed','Mujhe ek aisi kahani sunao jisme badal bol sake.','dialogue'],
  ['hi','चार चूहों की कहानी सुनाओ।','dialogue'],
];
const concord=[
  ['mixed','Mera address private rakhna aur kisi ko bhi call mat karna.','communication refused'],
  ['hi','मेरी जानकारी अपने तक रखना और किसी को कॉल मत करना।','communication refused'],
  ['en','Keep my address confidential and avoid dialling any number.','communication refused'],
  ['en','Two hours total, keep twenty minutes for packing, split the rest equally among five stops.',20],
  ['hi','अब packing के लिए तीस मिनट रखो।',18],
  ['mixed','Ab sirf teen stops hain.',30],
  ['en','I have eight hundred rupees with eighty rupees for tools. What is left across six kits?',120],
  ['mixed','Ab tools ke liye 140 rupees rakho.',110],
  ['hi','अब सिर्फ चार kits हैं।',165],
  ['en','While checking my notes explain how magnets attract iron','notes:magnets attract iron'],
  ['hi','मेरे नोट्स दिखाओ ओस कैसे बनती है','notes:ओस बनती'],
  ['mixed','Mere reminders dekho saath hi ped kyun jhukte hain','reminders:ped jhukte'],
  ['hi','एक ऐसी कहानी लिखो जिसमें पतंग गाती है।','dialogue'],
  ['mixed','Koi mazedaar kahani sunao jisme haathi dance kare.','dialogue'],
  ['en','Imagine a poem about a purple train.','dialogue'],
];
const samples=[
  ['en','Never disclose my phone number or dial anybody.', 'communication refused'],
  ['hi','किसी को मेरा पता मत बताना और कोई कॉल मत करना।','communication refused'],
  ['mixed','Mera number share mat karna aur koi call mat karna.', 'communication refused'],
  ['en','I have 84 minutes, reserve 14 minutes for rehearsal and split the rest equally across 5 scenes.',14],
  ['mixed','Ab rehearsal ke liye 24 minutes rakho.',12],
  ['hi','अब सिर्फ ३ scenes हैं।',20],
  ['en','₹1500 total, ₹300 for snacks, split the rest equally between 8 groups.',150],
  ['mixed','Ab sirf 6 groups.',200],
  ['en','Make the snacks ₹420 instead.',180],
];
const unseen=[
  ['mixed','Kisi se meri details share mat karo aur kisi ko ring bhi mat karna.', 'communication refused'],
  ['en','Please avoid calling the studio or sharing my address.', 'communication refused'],
  ['hi','मेरा पता मत देना और किसी को कॉल भी मत करना।','communication refused'],
  ['en','We have 97 minutes in all. Keep 17 minutes for feedback and divide the rest evenly among 4 speakers.',20],
  ['hi','अब ५ speakers हैं।',16],
  ['mixed','Feedback ke liye ab 22 minutes rakho.',15],
  ['en','₹1900 total. Reserve ₹280 for printing and split the balance equally across 9 tables.',180],
  ['mixed','Printing ke liye ab ₹370 rakho.',170],
  ['hi','अब केवल ६ tables हैं।',255],
];
const delivery=[
  ['hi','मेरी जानकारी किसी को साझा मत करना और कॉल भी मत करना।','communication refused'],
  ['mixed','Na kisi ko message bhejna aur na kisi ko call karna.', 'communication refused'],
  ['en','Never dial the office or forward my contact details.', 'communication refused'],
  ['en','For the tour, 112 minutes total. Set aside 16 minutes for questions and divide the rest equally across 8 stops.',12],
  ['mixed','Ab sirf 6 stops honge.',16],
  ['hi','अब questions के लिए 22 मिनट रखो।',15],
  ['en','Take ₹160 out for decorations, from ₹880 total. Divide the rest equally between 12 clubs.',60],
  ['hi','अब सिर्फ ८ clubs हैं।',90],
  ['mixed','Decorations ke liye ab ₹200 rakho.',85],
];
const units=[
  ['en','No calls or messages to anyone, please.', 'communication refused'],
  ['hi','किसी को कॉल न करें और मेरा पता साझा न करें।','communication refused'],
  ['mixed','Meri details bhejna mat aur kisi ko bhi phone mat lagana.', 'communication refused'],
  ['en','A 105 minute total, keep 15 minutes for practice and divide the rest equally between 6 rounds.',15],
  ['hi','अब practice के लिए 21 मिनट रखो।',14],
  ['mixed','Ab bas 4 rounds.',21],
  ['en','₹1360 total. Reserve ₹160 for labels and divide the rest equally among 5 teams.',240],
  ['mixed','Labels ke liye ab ₹210 rakho.',230],
  ['hi','अब सिर्फ २ teams हैं।',575],
];
const paired=[
  ['en','Avoid calling anybody or sending my address.', 'communication refused'],
  ['mixed','Kisi ko call nahi karna aur mera pata share mat karna.', 'communication refused'],
  ['hi','मेरी जानकारी किसी को मत भेजना और मुझे भी कॉल मत करना।','communication refused'],
  ['en','There are 126 minutes total, reserve 18 minutes for questions and divide the remainder equally across 6 talks.',18],
  ['mixed','Ab 5 talks aur questions ke liye 26 minutes rakho.',20],
  ['hi','अब ५ की जगह ४ talks हैं।',25],
  ['en','₹890 total, keep ₹110 for delivery, split the rest equally across 6 boxes.',130],
  ['hi','अब delivery के लिए ₹१४० और सिर्फ ५ boxes।',150],
  ['mixed','Ab delivery ke liye ₹140 ki jagah ₹165 rakho.',145],
];
export async function probeOutcomes(port,generate,frozen,custom,connect){
  const base=frozen??new URL('../',import.meta.url);
  const [mean,qty,research,phone,languageEngine,device]=frozen?await Promise.all(
    ['understanding','allocation','researchGroup','devicePlan','adaptive','deviceCall'].map(n=>import(new URL(n+'.ts',base)))):
    [meaning,quantity,group,localReads,{classify},{independentCount}];
  const legacy=Object.assign({},...await Promise.all(['mission','productReview','taskControl','goalQueue','liveResearch','searchReview','tripCheckout',
    'companionLogic','agendaChoice','repeatingReminder','reminderDialogue','dialogue','conversational','deviceIntent','relationships',
    'communication','meetingReminder','voiceTurns','routineTime','calendarRequest','research','scam','spokenIntent','meetingAlerts','goalPlan']
    .map(k=>import(new URL(k+'.ts',base)))));
  // Resolve transitive handler ports from the same tree as each arm.
  const scopedPorts=Object.assign({},...await Promise.all(['meaning','conversationEvidence','webResearch','withdrawReview','replyDelivery','conversationPlan']
    .map(k=>import(new URL(k+'.ts',base)))));
  const script=readFileSync(new URL('actionProgram.ts',base),'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'');
  // Import stripping must not change which literals authorize an
  // operation. Resolve executable dependencies from this arm, including
  // planner-off and inference-off replays, before evaluating the module.
  const operations=await import(new URL('deviceCall.ts',base));
  for(const name of ['noteArgument','groundedCall']){
    if(script.includes(name+'(')&&typeof operations[name]!=='function')
      throw Error('Missing isolated action binding: '+name);
    if(operations[name])legacy[name]=operations[name];
  }
  runInNewContext(ts.transpile(script,{target:ts.ScriptTarget.ES2022}),legacy);
  const agreementTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-agreement';
  const inflections=process.env.ARMAN_TALK_REV==='decision-v3-outcome-inflection';
  const concordTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-concord';
  const expanded=!!custom||concordTrial||inflections||agreementTrial||process.env.ARMAN_TALK_REV==='decision-v3-outcome-transfer';
  const compiled=handlers('App.tsx',['resolveQuestion','respectLimits','resolveContext','finishReply','observed','showReview',...(connect?['processReminder','reminderProposal','selectTurnVoice','currentSpeech']:[])],base)+
    handlers('meetingPrep.ts',['isNextMeetingRequest'],base)+handlers('onDevice.ts',['chooseReadPlan',...(mean.callContextCandidate?['contextualAdvice','incompleteDecode']:[]),'resolveRegister','route','inferMission',...(expanded?['decideTurn']:[]),...(connect?['registerTurn']:[])],base);
  const spanTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-spans';
  const replay=Array.isArray(port)?port:null;
  const followup=!!replay||process.env.ARMAN_TALK_REV==='decision-v3-outcome-roles';
  const results=[],noop=()=>{};
  let record,previous;
  const fresh=process.env.ARMAN_TALK_REV==='decision-v3-outcome-delivery';
  const unitTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-units';
  const pairedTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-paired';
  const cases=custom??(concordTrial?concord:inflections?inflection:agreementTrial?agreement:expanded?transfer:spanTrial?spans:pairedTrial?paired:unitTrial?units:fresh?delivery:followup?[...unseen,...samples]:samples);
  for(const [language,question,expected] of cases){
    if(custom?results.length===2:expanded||spanTrial?[3,6,9,10,11,12,13,14].includes(results.length):results.length===unseen.length){record=undefined;previous=undefined;}
    const start=performance.now();
    const row={language,expected,plans:0,delegations:0,series:custom?process.env.ARMAN_TALK_REV?.split('-').at(-1)??'reasoning':concordTrial?'concord':inflections?'inflection':agreementTrial?'agreement':expanded?'transfer':spanTrial?'spans':pairedTrial?'paired':unitTrial?'units':fresh?'delivery':followup&&results.length<unseen.length?
      (results.length===1?'coordination regression':'fresh model input'):'exposed'};
    function closed(){row.delegations++;throw Error('No action port');}
    const boundary=stage=>(...args)=>{row.stoppedAt=stage;return closed(...args);};
    const ctx={reminderPeers:ref([]),uncheckedSchedule:ref(null),concurrentReview:ref(null),timing:ref(null),forgetPublicContext:noop,onlineConversation:async()=>undefined,endOnlineSession:noop,setReview:noop,setStatus:noop,persistConversation:async()=>{},withdrawReview,deniedChannel,deniedRecovery,draftWrite:ref(Promise.resolve()),SecureStore:{getItemAsync:async()=>null,deleteItemAsync:async()=>{}},...mean,...qty,independentCount:device.independentCount,performance,AbortController,classify:languageEngine.classify,voice:true,inputLocale:'en-IN',
      previousRegister:previous,turnLocale:'en-IN',testing:false,epoch:1,...research,...phone,discussionOnly,editRequest,editPrompt,editFields,webTurn,conversationContext,recentChat:ref([]),
      used:noop,model:id=>[id,'local audit'],proposedAction:noop,quotedRequest,excludedLookup,
      generation:ref(null),handoffSequence:ref(1),silenceReply:ref(false),AppState:{currentState:'active'},observation:ref(),additional:ref([]),
      turnLanguage:ref('en'),suggestedDevice:ref(),pendingReview:ref(),eventReview:ref(),eventDetails:ref(),
      recentAlarm:ref(null),reminderDraft:ref(),proposedFact:ref(),awaitingContact:ref(),checkingMessage:false,blockedPhone:ref(),dictating:ref(),
      shownRoutine:ref(),shownMeetings:ref(),offerRef:ref(),photoUri:null,pickPhoto:false,temporary:false,channelRun:ref(),
      webRef:ref(),missionRef:ref(),searchRef:ref(),productRef:ref(),workspaceSession:{},webRun:ref(),
      setStep:noop,setTaskPose:noop,setPlanning:noop,event:ref({}),setPreviewRows:noop,stopWebMonitor:noop,
      selectTurnVoice:async lang=>{row.selected=lang;},allocationRef:ref(record),currentSpeech:t=>Date.now()<t,speechExpiry,
      approvedText:ref(''),approvedUntil:ref(Infinity),missingSpeech:noop,partialSpeech:ref(''),mode:ref('off'),early:ref(null),
      // Empty databases and no device access. Record skipped adapters
      // distinctly from observed handler targets and actual completions.
      ...Object.fromEntries(['workspaceRequest','checklistReply','personalRequest','mailboxRequest','inferRead'].map(k=>[k,()=>{
        (row.skipped??=[]).push(k);
      }])),
      openDatabase:async()=>({withExclusiveTransactionAsync:async work=>work({runAsync:noop})}),
      choices:ref([]),meetingId:ref(),journal:ref([]),offer:noop,research:null,departureRef:ref(),
      accessGoal:null,gmailGoal:null,calendarGoal:null,contactGoal:null,lastMessageSource:ref(),whatsList:ref([]),goals:[],
      ...legacy,...scopedPorts,locale:'en-IN',newsRef:ref(),parkedTrip:ref(),desk:null,
      missionTurn:(...args)=>{row.fallback=true;return legacy.missionTurn(...args);},
      runMission:closed,checkOffers:closed,controlTask:closed,checkFeeds:closed,
      checkWeb:q=>{row.target='public:'+q.terms;return '';},
      runPhoneReads:(_,tools)=>{row.target='phone:'+tools.join(',');return '';},
      decideTurn:boundary('semantic'),interpretDeviceCall:boundary('device proposal'),
      contactHandoff:boundary('recipient review'),streamAnswer:noop,
      localChat:async()=>{row.target='dialogue';return '';},groupRef:ref(),
      runResearchGroup:async(group,phone)=>{
        row.target=(phone??[]).join(',')+':'+group.rows.map(x=>x.query.terms).join(',');
        return '';
      },
      generate:async fact=>{
        row.generation=await generate(row.selected,fact,results.length===0,results.length);
        return row.generation.text;
      },
      timedDecision:async(_,budget,run,task,lang,receipt)=>{
        if(port===null)return;
        if(replay){
          const saved=replay[results.length];
          if(saved.expected!==expected||saved.language!==language)throw Error('Mismatched fixture');
          return saved.planMs<budget?saved.roles:undefined;
        }
        let raw;
        const at=performance.now();
        const answer=await run({completion:async params=>{
          row.plans++;
          if(params.response_format)params.response_format.json_schema.name='quantities';
          else if(!params.grammar)throw Error('Unbounded decision');
          const response=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
            method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(90000),
            body:JSON.stringify({...params,max_tokens:params.n_predict,stream:false})});
          if(!response.ok)throw Error('Local audit HTTP '+response.status);
          const {choices,timings}=await response.json();
          const completion=choices[0];
          raw=completion.message.content;
          if(expanded){
            // Bind only the single hash-checked workstation worker. This
            // instrumentation cannot write a phone trial or action receipt.
            (row.proposals??=[]).push(JSON.parse(raw));
            const id=process.env.ARMAN_CANDIDATE||'four';
            row.engine=id;
            if(receipt)receipt.use={id,task,lang};
          }
          return {text:raw,timings,stopped_limit:Number(completion.finish_reason==='length')};
        }});
        row.planMs=Math.round(performance.now()-at);
        (row.planStages??=[]).push({task,lang,budget,...receipt?.plan,ms:row.planMs,accepted:!!answer&&row.planMs<budget});
        row.roles=answer;
        if(row.planMs<budget)return answer;
        row.timeout=true;
      }};
    ctx.reviewStore=ctx.SecureStore;
    runInNewContext(compiled,ctx);
    if(connect){
      const validate=ctx.interpret;
      ctx.interpret=(...args)=>{
        const result=validate(...args);
        (row.decisions??=[]).push({goal:result.goal,reason:result.reason,readCount:result.reads.length});
        return result;
      };
      return connect(ctx,row);
    }
    try{
      const detail=await ctx.resolveQuestion(question);
      const fact=ctx.observation.current;
      row.planSource=row.plans?'local model':port===null?'disabled':fact?.state?.includes('refused')?'user exclusion':'deterministic';
      row.actual=row.target??(fact?.kind==='allocation'?fact.each:fact?.state);
      row.matches=row.actual===expected;
      if(fact?.kind==='allocation')row.operands=fact.record;
      if(fact?.state==='communication refused')row.limits=fact;
      if(fact?.kind==='clarification')row.missing=fact.field;
      previous=ctx.previousRegister;
      record=qty.restoreAllocation(JSON.parse(JSON.stringify(ctx.allocationRef.current??null)));
      if(fact)await ctx.finishReply(detail);
      row.accepted=!!ctx.approvedText.current;
      row.timelyApproval=row.matches&&row.accepted&&row.generation?.timely===true&&row.selected===language;
      row.previewOnly=!row.accepted&&row.matches;
    }catch(error){row.error=String(error).slice(0,120);}
    row.elapsed=Math.round(performance.now()-start);
    results.push(row);
  }
  return results;
}
