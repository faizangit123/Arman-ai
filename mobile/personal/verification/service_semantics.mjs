// Isolated, pinned host model using the same schema as the Android
// request. No network service, action, persisted dialogue or real speech.
// The host transport fabricates SSE framing only, never semantic decisions.
import {session} from './isolatedOnline.mjs';
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {freemem} from 'node:os';
import {contextKey} from '../intelligence/routes.ts';
import {automaticMode,reviewGrantKey} from '../intelligence/freeOnline.ts';
const port=Number(process.argv[2]),folder=process.env.ARMAN_AUDIT_DIR,model=process.env.ARMAN_CANDIDATE;
if(!Number.isInteger(port)||port<1||port>65535||!['four','2507'].includes(model)||!/^D:[\\/]/i.test(folder)||
    process.env.OLLAMA_NO_CLOUD!=='1')throw Error('Pinned offline comparison required');
const block=Number(process.env.ARMAN_PANEL_BLOCK??-1);
const position=Number(process.env.ARMAN_PANEL_POSITION??-1);
if(![-1,0,1].includes(block)||![-1,0,1].includes(position)||(block===-1)!==(position===-1))
  throw Error('Invalid paired order');
const order=block===-1?{}:{block,position};
const cases=[
  ['en','What is the largest ocean by surface area?','Which is the smallest instead?'],
  ['hi','भारत के किस शहर को गुलाबी नगर कहते हैं?','और झीलों का शहर?'],
  ['mixed','Dhoop mein kaali shirt zyada garam kyun lagti hai?', 'Aur safed shirt pehnu toh kya farq padega?'],
  ['en','How does adding salt help melt ice on a path?'],
  ['mixed','Kis gas se balloons hawa mein upar uthte hain?'],
  ['hi','आँधी में पेड़ की पतली डालियाँ क्यों झुकती हैं?'],
  ['mixed','Bus mein khade hain toh achanak brake lagne par aage kyun jhukte hain?'],
  ['hi','बिना गोंद के काग़ज़ के दो पन्ने कैसे जोड़ूँ?'],
  ['en','How could I carry two mugs without a tray?'],
  ['mixed','Bina tape ke rolled poster ko khulne se kaise bachau?'],
  // Separate held-out subset, identical for frozen and current handlers.
  ['mixed','Sardi mein chashme ke lenses par fog kaise ban jaati hai?', 'Aur agar lenses pehle se warm hon?'],
  ['hi','पत्तियों का हरा रंग किस पदार्थ से आता है?'],
  ['en','Which country is home to the city of Porto?', 'I meant Turin.'],
  ['mixed','Mere paas mixer nahi hai. Dahi ko smooth karne ka koi easy tareeka?'],
];
async function infer({messages,max_tokens,response_format}){
  const freeBeforeMiB=Math.floor(freemem()/1048576);
  const before=performance.now();
  const response=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
    method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(90000),
    body:JSON.stringify({model,messages,response_format,max_tokens,temperature:0,stream:false})});
  if(!response.ok)throw Error('Unavailable offline sampler');
  const data=await response.json();
  if(data.model!==model)throw Error('Unmatched engine');
  let draft;
  if(data.choices[0]?.finish_reason==='stop'){
    try{draft=JSON.parse(data.choices[0].message.content);}catch{}
  }
  return {draft,finish:data.choices[0]?.finish_reason,ms:Math.round(performance.now()-before),
    freeBeforeMiB,freeAfterMiB:Math.floor(freemem()/1048576)};
}
const app=session();
app.storage.set(contextKey,automaticMode);
app.storage.set(reviewGrantKey,automaticMode);
let pending,evaluation,fixture;
app.respond(async(id,body)=>{
  if(fixture&&!id.endsWith('-check'))return app.reply(id,fixture,'normal','synthetic/'+model);
  const result=await (id.endsWith('-check')?evaluation=infer(body):pending=infer(body));
  if(!result.draft){
    if(result.finish==='length')return app.reply(id,'','truncated','synthetic/'+model);
    return {code:422};
  }
  return app.reply(id,result.draft,'normal','synthetic/'+model);
});
async function observe(index,lang,q,previous){
  pending=evaluation=undefined;
  const result=await app.ask(q,lang,undefined,previous);
  const accepted=result?.current()===true;
  if(accepted)result.accept();
  const worker=await pending,reviewed=await evaluation;
  const {draft,ms}=worker??{};
  const attempt=app.bridge.lastRoute()?.stages.attempts.at(-1);
  // Only the isolated questions above are permitted. Keep analysis
  // fields out of the app journal. No timings here can qualify a model.
  const row={...order,index,lang,follow:!!previous,ms,accepted,stage:attempt?.review??attempt?.failure,
    freeBeforeMiB:worker?.freeBeforeMiB,freeAfterMiB:(reviewed??worker)?.freeAfterMiB,
    draft:draft?.answer,kind:draft?.kind,finish:worker?.finish,reviewMs:reviewed?.ms,
    signs:[reviewed?.draft?.expected,reviewed?.draft?.stated],
    lengths:Object.fromEntries(['excluded','requires','englishRequest','fact'].map(k=>[k,reviewed?.draft?.[k]?.length])),
    reviewFinish:reviewed?.finish,reviewVerdict:reviewed?.draft?.relation??reviewed?.draft?.verdict,delivered:accepted?result.answer:undefined};
  appendFileSync(join(folder,'isolated-binding.jsonl'),JSON.stringify(row)+'\n');
  console.log('isolated',index,lang,!!previous,ms,accepted,row.stage);
  return accepted;
}
// Separate cold runtime bring-up and first schema preparation from the
// measured service budget. No warmup text is shared with measured turns.
await infer({messages:[{role:'user',content:'Name a geometric shape.'}],max_tokens:10});
const prep=session();
let schema;
prep.respond((id,body)=>{schema=body;return {code:503};});
await prep.ask('Which planet is closest to the Sun?');
const ready=await infer(schema);
console.log('unscored first schema ms',ready.ms);
// A short recovery screen keeps the earlier indices and scores new
// questions separately. Only use it after a production change.
const recovery=process.env.ARMAN_SHORT_RECOVERY==='1';
if(recovery)cases.push(
  ['en','What is the outermost solid layer of Earth called?'],
  ['mixed','Garam chai ko saucer mein daalo toh wo jaldi thandi kaise ho jaati hai?'],
  ['hi','समुद्र के पानी का स्वाद खारा क्यों होता है?'],
);
// Stratify by language. Never split a correction from its initial
// question. Each half has independent isolated memory and preheating.
const assigned={en:0,hi:0,mixed:0};
for(const [index,[lang,q,next]] of cases.entries()){
  if(recovery&&index<14&&![0,2,3,11].includes(index))continue;
  if(block!==-1&&assigned[lang]++%2!==block)continue;
  if(await observe(index,lang,q)&&next)await observe(index,lang,next,q);
}
// Held-out wrong-property, unrelated and reversed replies. Identical
// legacy assessments. Only the blind reviewer is real in this arm.
const probes=[
 ['en','Why does stretching a rubber band increase its potential energy?',
  'Pulling it takes work, which is stored in the stretched material.',
  'The band is flexible because of its long molecules.',
  'Stretching it releases all its stored energy, so the stored amount falls.',
  'The seasons depend on the tilt of the Earth.'],
 ['hi','ऊँचाई पर हवा का दबाव क्यों घटता है?',
  'ऊपर जाने पर सिर के ऊपर हवा की परत छोटी होती है, इसलिए उसका भार कम पड़ता है।',
  'हवा में कई अलग गैसें होती हैं।',
  'ऊपर ज़्यादा हवा का भार पड़ता है, इसलिए दबाव बढ़ जाता है।',
  'कपड़े धूप में जल्दी सूख जाते हैं।'],
 ['mixed','Cycle mein tyre ki hawa kam ho toh pedal maarna mushkil kyun lagta hai?',
  'Soft tyre zyada mudta hai, isliye rolling resistance badh jaati hai.',
  'Cycle ka frame halka hota hai.',
  'Tyre soft hone se rolling resistance kam hoti hai, isliye pedal easy ho jaata hai.',
  'Raat ko chaand ki roshni dikhti hai.'],
];
for(const [lang,question,...answers] of probes){
  for(const [index,answer] of answers.entries()){
    if(block!==-1&&(index+probes.findIndex(p=>p[0]===lang))%2!==block)continue;
    const binding={focus:question,subject:'topic',about:'topic',property:'cause',resolved:'cause',
      support:answer,asked:'cause',addressed:'cause',register:lang,verdict:'complete'};
    fixture={kind:'conversation',answer,binding};
    evaluation=undefined;
    const result=await app.ask(question,lang);
    const sample=await evaluation;
    const row={...order,lang,index,freeBeforeMiB:sample?.freeBeforeMiB,freeAfterMiB:sample?.freeAfterMiB,
      ms:sample?.ms,verdict:sample?.draft?.relation,finish:sample?.finish,delta:[sample?.draft?.expected,sample?.draft?.stated],
      returned:result?.current()===true,review:app.bridge.lastRoute()?.stages.attempts.at(-1)?.review};
    appendFileSync(join(folder,'supplied-review.jsonl'),JSON.stringify(row)+'\n');
  }
}
