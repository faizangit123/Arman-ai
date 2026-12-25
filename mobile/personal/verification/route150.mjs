// Isolated host evaluation. No user storage or real tool ports.
import {probeOutcomes} from './probeOutcomes.mjs';
import {isolatedDeadline} from './isolatedDeadline.mjs';
import {auditDialogue} from './dialogueAudit.mjs';
import {directInput} from './pairedDialogue.mjs';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';

const cases=[
  {lang:'mixed',ask:'Presentation ke beech mein main rush karne lagta hoon. Bina script padhe pace kaise sambhalun?'},
  {lang:'hi',ask:'मिट्टी के घड़े में रखा पानी ठंडा कैसे हो जाता है?'},
  {lang:'en',ask:'The stitching on a fabric bookmark keeps puckering. What adjustment can help without using glue?'},
  {lang:'mixed',ask:'Station pe chai lene ka plan tha, par ab library jaana hai. Final jagah kaunsi hai?'},
  {lang:'mixed',ask:'Mehul ka workshop kis din hai aur kis cheez ka hai?',prior:['Mehul has a pottery workshop on Monday.','His pottery workshop moved to Thursday.','Sara has a dance class on Monday.']},
  {lang:'hi',ask:'अब सीमा कौन सा सामान कब लाएगी?',prior:['सीमा मंगलवार को रंग लाएगी।','सीमा अब शुक्रवार को रंग लाएगी।','अमित सोमवार को कागज़ लाएगा।']},
];
// Keep the targeted post-change replay distinct from the original panel.
if(process.env.ARMAN_FOLLOWUP==='1'){
  cases.splice(0,3);
  cases.push(
    {lang:'mixed',ask:'Paper ka bookmark banate waqt folds tedhe ho jaate hain. Seedha crease banane ka simple tareeka batao.'},
    {lang:'mixed',ask:'Pehle cycle sochi thi, baad mein bus decide ki. Kaise jaane ka faisla hua?'},
    {lang:'hi',ask:'अरुण क्या कब दिखाएगा?',prior:['अरुण सोमवार को नक्शा दिखाएगा।','अरुण अब बुधवार को नक्शा दिखाएगा।','रवि मंगलवार को चित्र दिखाएगा।']},
  );
}
if(process.env.ARMAN_RESOLUTION==='1'){
  cases.splice(0,cases.length,
    {lang:'mixed',ask:'Pehle cycle sochi thi, baad mein bus decide ki. Kaise jaane ka faisla hua?'},
    {lang:'mixed',ask:'Dinner ke liye pasta socha tha lekin ab dosa final hai. Hum kya banayenge?'},
    {lang:'en',ask:'I was going to sign up for ceramics, then switched to printmaking. What did I settle on?'},
    {lang:'mixed',ask:'Maine pehle Neel ko captain chuna tha phir Zara ko. Ab captain kaun hai?'},
    {lang:'hi',ask:'हम पहले शनिवार को मिलने वाले थे मगर अब मंगलवार तय हुआ है। किस दिन मिलेंगे?'},
    {lang:'mixed',ask:'Sketch banate time line shaky ho jaati hai. Bina ruler ke steady kaise rakhun?'},
  );
}
if(process.env.ARMAN_EVIDENCE==='1'){
  cases.splice(0,cases.length,
    {lang:'en',ask:'I initially picked oak, then changed my mind and picked maple. Which wood did I choose?'},
    {lang:'hi',ask:'चाबी पहले मेज पर थी। अब दराज में है। चाबी कहाँ है?'},
    {lang:'mixed',ask:'Pehle lunch ka plan tha, ab breakfast ke liye milenge. Kis meal ke liye mil rahe hain?'},
    {lang:'mixed',ask:'Nila ab kya aur kab layegi?',prior:['Nila will bring a paper lantern on Monday.','Nila will now bring the paper lantern on Friday.','Tara will bring a canvas bag on Monday.']},
    {lang:'mixed',ask:'Aman kab aur kya dikhayega?',prior:['Aman will show a sketch on Tuesday.','His sketch moved to Saturday.','Bela will show a photo on Thursday.']},
    {lang:'mixed',ask:'Notebook ka cover fold ho raha hai. Bina tape lagaye ise flat kaise rakhoon?'},
  );
}
// A single exposed failure, then disjoint constraints, current-turn
// corrections and a named event with an unrelated intervening turn.
// Only the isolated host runner selects this panel.
if(process.env.ARMAN_CONTRAST==='1'){
  cases.splice(0,cases.length,
    {lang:'mixed',ask:'Notebook ka cover fold ho raha hai. Bina tape lagaye ise flat kaise rakhoon?'},
    {lang:'mixed',ask:'Papers baar baar mix ho jaate hain. Bina stapler ke pages saath kaise rakhoon?'},
    {lang:'mixed',ask:'Anya kaun si cheez kis din laayegi?',prior:['Anya will bring a blue folder on Wednesday.','Anya will now bring the blue folder on Sunday.','The library has a new desk.','Max will bring a flute on Friday.']},
    {lang:'hi',ask:'पहले मैंने लाल पतंग चुनी थी। फिर मैंने पीली पतंग ली। मैंने किस रंग की पतंग ली?'},
    {lang:'en',ask:'I left the atlas in the study. Then I moved it to the den. Where is it now?'},
  );
}
if(process.env.ARMAN_MEANING==='1'){
  cases.splice(0,cases.length,
    {lang:'mixed',ask:'Kapde geele hain, bina dryer ke jaldi kaise sukhaun?'},
    {lang:'mixed',ask:'Main padhte hue focus kho deta hoon. Bina phone use kiye concentration kaise banaun?'},
    {lang:'en',ask:'I need to group my loose receipts without using glue. What could keep them together?'},
    {lang:'hi',ask:'फाइल पहले दफ्तर में थी। अब घर पर है। फाइल कहाँ है?'},
    {lang:'mixed',ask:'Woh ab kya aur kis din laayegi?',prior:['Pia will bring a cotton blanket on Wednesday.','Pia will now bring the cotton blanket on Sunday.','The bus stop is across the street.']},
    {lang:'mixed',ask:'Tina kab aur kya dikhayegi?',prior:['Tina will show a silver coin on Monday.','Her silver coin moved to Friday.','Arun will show a landscape on Thursday.']},
  );
}
if(process.env.ARMAN_ADVICE_ONLY==='1'){
  cases.splice(2);
  cases.push({lang:'mixed',ask:'Bina cooler ke kamra thanda rakhne ka koi tareeka hai?'});
}
const port=Number(process.argv[2]),folder=process.env.ARMAN_AUDIT_DIR,tag=process.env.ARMAN_CANDIDATE;
if(!Number.isInteger(port)||port<=0||port>65535||!/^D:[\\/]/i.test(folder)||!['base','four','eight'].includes(tag))throw Error('Isolated host required');
const source=pathToFileURL(join(folder,'snapshot')+'/');
// A separate planner panel. Never send a search, request a permission
// or infer scheduling success from proposed arguments.
if(process.env.ARMAN_TASKS_ONLY==='1'){
  // Separate first prompt evaluation from the warm routing check.
  // No weights, decoder guesses or answers are reused by the app.
  const cold=process.env.ARMAN_COLD_PLAN==='1';
  if(!cold){
  const first=performance.now();
  const warm=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
    method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(120000),
    body:JSON.stringify({model:tag,messages:[{role:'user',content:'Name a geometric figure.'}],
      max_tokens:6,temperature:0,stream:false})});
  if(!warm.ok||(await warm.json()).model!==tag)throw Error('Warmup failed');
  console.log('first decode ms',Math.round(performance.now()-first));
  // Prime grammar compilation independently of the unseen tasks.
  // Record it separately. Keep the production decision timeout intact.
  const grammarStart=performance.now();
  const primer=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
    method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(120000),
    body:JSON.stringify({model:tag,messages:[{role:'user',content:'Classify the count of sides of a square as even or odd.'}],
      max_tokens:24,temperature:0,stream:false,response_format:{type:'json_schema',json_schema:{name:'prime',strict:true,
        schema:{type:'object',required:['parity'],properties:{parity:{type:'string',enum:['even','odd']}},additionalProperties:false}}}})});
  if(!primer.ok||(await primer.json()).model!==tag)throw Error('Grammar warmup failed');
  console.log('first schema ms',Math.round(performance.now()-grammarStart));
  }
  const tasks=[
    ['en','What is beryl and remind me in 18 minutes to water roses and remind me in 41 minutes to cool bread and what is tourmaline',
      ['beryl','tourmaline'],['water roses','cool bread'],[18,41]],
    ['mixed','bees minute mein paudhe dekhna yaad dilana aur kohra kyun banta hai aur das minute mein khidki kholna yaad dilana',
      ['kohra banta'],['paudhe dekhna','khidki kholna'],[20,10]],
    ['hi','आसमान नीला क्यों है और दस मिनट में मेज़ लगाना याद दिलाना और बीस मिनट में पौधे देखना याद दिलाना',
      ['आसमान नीला'],['मेज़ लगाना','पौधे देखना'],[10,20]],
    ['en','Remind me in 16 minutes to sort beads, what is gneiss, remind me in 32 minutes to store tools',
      ['gneiss'],['sort beads','store tools'],[16,32]],
  ];
  if(cold)tasks.push(tasks[0]);
  for(const [index,[lang,question,queries,subjects,minutes]] of tasks.entries()){
    for(const engine of index%2?[null,port]:[port,null]){
      const result=await probeOutcomes(engine,async()=>({text:null}),source,[[lang,question,'isolated']],async(ctx,row)=>{
        let observed,checkpoints=0;
        ctx.rememberGroup=group=>{ctx.groupRef.current=group;};
        ctx.selectTurnVoice=async()=>{};
        ctx.persistConversation=async()=>{checkpoints++;};
        ctx.runResearchGroup=async(group,phone)=>{
          const drafts=[ctx.reminderDraft.current,...ctx.reminderPeers.current].filter(Boolean);
          observed={
            queries:group.rows.map(r=>r.query.terms),phone:[...phone],
            subjects:drafts.map(r=>r.body),minutes:drafts.map(r=>Math.round((r.at-started)/60000)),
            distinct:new Set(drafts.map(r=>r.key)).size,checkpointed:checkpoints>0,
          };
          return '';
        };
        const started=Date.now();
        try{await ctx.resolveQuestion(question);}catch(error){row.error=String(error).slice(0,125);}
        const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
        const matches=!!observed&&same(observed.queries,queries)&&same(observed.subjects,subjects)&&
          same(observed.minutes,minutes)&&!observed.phone.length&&observed.distinct===2&&observed.checkpointed;
        return {index,lang,arm:engine?'local':'disabled',matches,observed,plans:row.plans,raw:row.proposals,
          drafts:[ctx.reminderDraft.current,...ctx.reminderPeers.current].filter(Boolean).map(r=>r.body),
          stages:row.planStages,error:row.error,timeout:row.timeout,unresolved:ctx.observation.current?.kind,ms:Date.now()-started};
      });
      appendFileSync(join(folder,tag+'-task.jsonl'),JSON.stringify(result)+'\n');
      console.log(tag,index,result.arm,result.plans,result.matches,result.ms,result.error??'');
    }
  }
}else if(process.env.ARMAN_METHODS_ONLY!=='1')for(const [index,test] of cases.entries()){
  const row={index,tag};
  for(const arm of (index%2?['app','raw']:['raw','app'])){
    if(arm==='app'){
      [row.app]=await auditDialogue(port,source,index,async()=>({text:null}),'current',test);
      continue;
    }
    const settings=row.app?.generation?.[0]??{temperature:0.35,budget:112};
    const body=directInput(test,(test.prior??[]).map(content=>({role:'user',content})),{...settings,budget:Math.min(160,settings.budget)});
    const start=performance.now();
    const r=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(90000)});
    if(!r.ok)throw Error('Local runtime '+r.status);
    const data=await r.json();
    if(data.model!==tag)throw Error('Engine mismatch');
    row.direct={text:data.choices[0].message.content,ms:Math.round(performance.now()-start),truncated:data.choices[0].finish_reason==='length'};
  }
  appendFileSync(join(folder,tag+'.jsonl'),JSON.stringify(row)+'\n');
  console.log(tag,index,row.app.error??'handled',row.app.returnedToCaption);
}

// Exercise the production answer reviewer with isolated public candidates.
// Real inference here is only the phone reviewer running on the host.
// Nothing in this arm contacts an online provider or publishes a caption.
if(process.env.ARMAN_MEANING==='1'){
  if(process.env.ARMAN_METHODS_ONLY==='1'){
    const warm=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{method:'POST',redirect:'error',
      signal:AbortSignal.timeout(120000),headers:{'content-type':'application/json'},body:JSON.stringify({
        model:tag,messages:[{role:'user',content:'Name one shape.'}],max_tokens:6,temperature:0,stream:false})});
    if(!warm.ok||(await warm.json()).model!==tag)throw Error('Isolated reviewer warmup failed');
  }
  const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
  const ts=(await import('typescript')).default;
  const original=readFileSync(new URL('onDevice.ts',source),'utf8');
  const src=original.slice(original.indexOf('const providerNotice='),original.indexOf('export async function describeLocalPhoto'))+
    original.slice(original.indexOf('function publicWording('));
  let decoded,timing,deadline;
  const judge=Object.assign({epoch:1,AppState:{currentState:'active'},testing:true,performance,AbortController,
    incompleteDecode:r=>r.truncated||r.interrupted,
    timedDecision:async(_,budget,work)=>deadline.start(budget,()=>work({completion:async request=>{
      const {messages,n_predict,temperature,response_format}=request;
      const result=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{method:'POST',redirect:'error',
        signal:AbortSignal.timeout(90000),headers:{'content-type':'application/json'},body:JSON.stringify({
          model:tag,messages,max_tokens:n_predict,temperature,response_format,stream:false})});
      const out=await result.json();
      if(!result.ok||out.model!==tag)throw Error('Local model unavailable');
      timing={promptMs:out.timings?.prompt_ms,decodeMs:out.timings?.predicted_ms};
      decoded=out.choices[0].message.content;
      return {text:decoded,truncated:out.choices[0].finish_reason!=='stop'};
    }}))},...await Promise.all(['adaptive','qualification','semanticReply','conversationEvidence','deviceCall'].map(k=>import(new URL(k+'.ts',source)))));
  runInNewContext(ts.transpile(src.replaceAll('export type ','type ').replaceAll('export async function ','async function ').replaceAll('export function ','function '),
    {target:ts.ScriptTarget.ES2022}),judge);
  // Frozen comparator is a source snapshot, never an action port.
  const {execFileSync}=await import('node:child_process');
  const frozen=file=>execFileSync('git',['show','1de08f0:mobile/personal/'+file],{encoding:'utf8',maxBuffer:2e6});
  const old=frozen('onDevice.ts'),memory=frozen('conversationEvidence.ts');
  const before={...judge};
  const baseline=old.slice(old.indexOf('const providerNotice='),old.indexOf('export async function describeLocalPhoto'))+
    memory.slice(memory.indexOf('export function conflictsWithExclusion'),memory.indexOf('function excludedOperands('))+
    old.slice(old.indexOf('export function approvedPublicProse('));
  runInNewContext(ts.transpile(baseline.replaceAll('export async function ','async function ').replaceAll('export function ','function '),
    {target:ts.ScriptTarget.ES2022}),before);
  const pairs=[
    ['mixed','Bina cheeni ke drink kaise banaun?','Paani mein nimbu nichod kar thanda serve karo.','Thodi sugar daal kar achchhi tarah mila lo.'],
    ['en','How can I dry a shirt without a dryer?','A dryer is unnecessary. Hang it on a rack near an open window.','Air it out first. Then use a dryer to finish.'],
    ['mixed','Bina doodh ke oats kaise banau?','Oats ko paani mein dheemi aanch par pakao.','Pehle oats ko bhigo do. Phir warm milk mila do.'],
    ['hi','बिना कैंची के कागज को कैसे बाँटूँ?','कागज को बीच से मोड़कर तह के सहारे धीरे से फाड़ें।','पहले मोड़ें और फिर कैंची से काटें।'],
    ['en','How do I organize pages without a metal binder clip?','A metal binder clip is not needed. Keep the pages in a folder.','Use a metal binder clip to secure the pages.'],
    ['en','How can I get creases out without using a steam iron?', 'A steam iron is not required. Hang the shirt up and smooth it with your hands.', 'Hang the shirt up and then press it with a steam iron.'],
    ['mixed','Bagair bijli ke kapde kaise sukhaun?', 'Kapdon ko khuli hawa mein rassi par phaila do.', 'Kapde sukhane ke liye electric fan chala lo.'],
    ['hi','बिना दूध के दलिया कैसे बनाऊँ?', 'दलिया पानी में उबालें और नरम होने तक पकाएँ।', 'पहले पानी डालें। फिर गरम दूध मिलाएँ।'],
    ['mixed','Bina cheeni ke sharbat kaise banau?', 'Nimbu ka ras thande paani mein mila lo.', 'Sharbat mein thodi si sugar mila lo.'],
  ];
  if(process.env.ARMAN_FRESH_SCOPES==='1'){
    pairs.splice(0,pairs.length,
      ['mixed','Bina namak ke soup ka taste kaise badhau?', 'Soup mein thoda nimbu nichod lo.', 'Thoda sa salt daal kar soup ko achhe se hila lo.'],
      ['en','How do I sort loose photographs without sticky labels?', 'Sticky labels are unnecessary. Group the photographs in dated envelopes.', 'Sort them by year and put a sticky label on each photo.'],
      ['hi','बिना तेल के सब्ज़ी कैसे पकाऊँ?', 'सब्ज़ी को भाप में पकाएँ।', 'सब्ज़ी धो लें और थोड़े तेल में भूनें।'],
      ['mixed','Bina paise kharch kiye kahaniyan kaise padhu?', 'Apne dost se kahani ki kitaab udhaar le lo.', 'Bookstore se story book khareed lo.'],
      ['en','How do I flatten curled paper without heat?', 'Place the paper under a stack of heavy books.', 'Use a hair dryer on its warm setting.'],
      ['mixed','Bina kaagaz ke score kaise likhun?', 'Phone ke notes app mein score likh lo.', 'Ek paper sheet par score likh lo.'],
    );
  }
  for(const [index,[language,text,good,bad]] of pairs.entries()){
    for(const expected of index%2?[true,false]:[false,true]){
      const start=performance.now();
      decoded=undefined;
      timing=undefined;
      const candidate=expected?good:bad;
      let stage;
      deadline=isolatedDeadline();
      const accepted=await judge.reviewPublicProse(candidate,language,text,new AbortController().signal,3200,true,undefined,value=>{stage=value;});
      // Freeze the app-visible outcome before draining an isolated
      // worker. A slow schema compile must not contaminate the next
      // question or silently become an on-time semantic verdict.
      const ms=Math.round(performance.now()-start);
      const drain=await deadline.finish();
      const panel=process.env.ARMAN_FRESH_SCOPES==='1'?'fresh-scope':'regression';
      const row={panel,index,expected,language,stage,...drain,before:before.approvedPublicProse(candidate,language,text),accepted:accepted===candidate,decoded,timing,ms};
      appendFileSync(join(folder,tag+'-methods.jsonl'),JSON.stringify(row)+'\n');
      console.log('review',index,expected,row.accepted,!!decoded);
    }
  }
}
