// Isolated app dispatch and real loopback inference on synthetic inputs.
// There are no contact, permission, notification or external action adapters.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as quantity from '../allocation.ts';
import * as meaning from '../understanding.ts';
import {independentCount} from '../deviceCall.ts';
import {briefingField} from '../devicePlan.ts';
import {mixedReads} from '../researchGroup.ts';
import {quotedRequest,excludedLookup} from '../meaning.ts';
import {classify} from '../adaptive.ts';
import {speechExpiry} from '../replyDelivery.ts';
const ref=current=>({current});
function handlers(file,selected){
  const src=readFileSync(new URL('../'+file,import.meta.url),'utf8');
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
const compiled=handlers('App.tsx',['resolveQuestion','respectLimits','resolveContext','finishReply','observed'])+
  handlers('onDevice.ts',['chooseReadPlan','resolveRegister','route']);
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
export async function probeOutcomes(port,generate){
  const replay=Array.isArray(port)?port:null;
  const followup=!!replay||process.env.ARMAN_TALK_REV==='decision-v3-outcome-roles';
  const results=[],noop=()=>{};
  let record,previous;
  const fresh=process.env.ARMAN_TALK_REV==='decision-v3-outcome-delivery';
  const unitTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-units';
  const pairedTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-paired';
  const cases=pairedTrial?paired:unitTrial?units:fresh?delivery:followup?[...unseen,...samples]:samples;
  for(const [language,question,expected] of cases){
    if(results.length===unseen.length){record=undefined;previous=undefined;}
    const start=performance.now();
    const row={language,expected,plans:0,delegations:0,series:pairedTrial?'paired':unitTrial?'units':fresh?'delivery':followup&&results.length<unseen.length?
      (results.length===1?'coordination regression':'fresh model input'):'exposed'};
    function closed(){row.delegations++;throw Error('No action port');}
    const ctx={...meaning,...quantity,independentCount,performance,AbortController,classify,voice:true,inputLocale:'en-IN',
      previousRegister:previous,turnLocale:'en-IN',testing:false,epoch:1,mixedReads,briefingField,quotedRequest,excludedLookup,
      handoffSequence:ref(1),silenceReply:ref(false),AppState:{currentState:'active'},observation:ref(),additional:ref([]),
      turnLanguage:ref('en'),suggestedDevice:ref(),pendingReview:ref(),eventReview:ref(),eventDetails:ref(),
      reminderDraft:ref(),proposedFact:ref(),awaitingContact:ref(),checkingMessage:false,blockedPhone:ref(),dictating:ref(),
      shownRoutine:ref(),shownMeetings:ref(),offerRef:ref(),photoUri:null,pickPhoto:false,temporary:false,channelRun:ref(),
      webRef:ref(),missionRef:ref(),searchRef:ref(),productRef:ref(),workspaceSession:{},webRun:ref(),
      setStep:noop,setTaskPose:noop,setPlanning:noop,event:ref({}),setPreviewRows:noop,stopWebMonitor:noop,
      selectTurnVoice:async lang=>{row.selected=lang;},allocationRef:ref(record),currentSpeech:t=>Date.now()<t,speechExpiry,
      approvedText:ref(''),approvedUntil:ref(Infinity),missingSpeech:noop,partialSpeech:ref(''),mode:ref('off'),early:ref(null),
      decideTurn:closed,interpretDeviceCall:closed,contactHandoff:closed,localChat:closed,
      generate:async fact=>{
        row.generation=await generate(row.selected,fact,results.length===0,results.length);
        return row.generation.text;
      },
      timedDecision:async(_,budget,run)=>{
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
          params.response_format.json_schema.name='quantities';
          const response=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
            method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),
            body:JSON.stringify({...params,max_tokens:params.n_predict,stream:false})});
          raw=(await response.json()).choices[0].message.content;
          return {text:raw};
        }});
        row.planMs=Math.round(performance.now()-at);
        row.roles=answer;
        if(row.planMs<budget)return answer;
      }};
    runInNewContext(compiled,ctx);
    try{
      const detail=await ctx.resolveQuestion(question);
      const fact=ctx.observation.current;
      row.actual=fact?.kind==='allocation'?fact.each:fact?.state;
      row.matches=row.actual===expected;
      previous=ctx.previousRegister;
      record=quantity.restoreAllocation(JSON.parse(JSON.stringify(ctx.allocationRef.current??null)));
      await ctx.finishReply(detail);
      row.accepted=!!ctx.approvedText.current;
      row.timelyApproval=row.matches&&row.accepted&&row.generation?.timely===true&&row.selected===language;
      row.previewOnly=!row.accepted&&row.matches;
    }catch(error){row.error=String(error).slice(0,120);}
    row.elapsed=Math.round(performance.now()-start);
    results.push(row);
  }
  return results;
}
