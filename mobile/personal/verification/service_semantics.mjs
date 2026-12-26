// Isolated, pinned host model using the same schema as the Android
// request. No network service, action, persisted dialogue or real speech.
// The host transport fabricates SSE framing only, never semantic decisions.
import {session} from './isolatedOnline.mjs';
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {contextKey} from '../intelligence/routes.ts';
import {automaticMode} from '../intelligence/freeOnline.ts';
const port=Number(process.argv[2]),folder=process.env.ARMAN_AUDIT_DIR,model=process.env.ARMAN_CANDIDATE;
if(!Number.isInteger(port)||port<1||port>65535||model!=='four'||!/^D:[\\/]/i.test(folder)||
    process.env.OLLAMA_NO_CLOUD!=='1')throw Error('Pinned offline comparison required');
const cases=[
  ['en','What is the largest ocean by surface area?','Which is the smallest instead?'],
  ['mixed','Pahadon par paani jaldi kyun ubalta hai?','Sea level par boiling point alag kyun hota hai?'],
  ['hi','बादल में बिजली पहले और गरज बाद में क्यों सुनाई देती है?', 'दूरी बढ़ने पर यह अंतर कैसे बदलेगा?'],
  ['en','How does a compass needle know which direction to point?'],
  ['hi','कपास के कपड़े गर्मियों में आरामदायक क्यों होते हैं?'],
  ['mixed','Cycling mein low gear uphill jaane mein kaise help karta hai?'],
];
async function infer({messages,max_tokens,response_format}){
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
  return {draft,ms:Math.round(performance.now()-before)};
}
const app=session();
app.storage.set(contextKey,automaticMode);
let pending;
app.respond(async(id,body)=>{
  const result=await (pending=infer(body));
  if(!result.draft)return {code:422};
  return app.reply(id,result.draft,'normal','synthetic/'+model);
});
async function observe(index,lang,q,previous){
  pending=undefined;
  const result=await app.ask(q,lang,undefined,previous);
  const accepted=result?.current()===true;
  if(accepted)result.accept();
  const worker=await pending;
  const {draft,ms}=worker??{};
  const attempt=app.bridge.lastRoute()?.stages.attempts.at(-1);
  // Only the isolated questions above are permitted. Keep analysis
  // fields out of the app journal. No timings here can qualify a model.
  const row={index,lang,follow:!!previous,ms,accepted,stage:attempt?.review??attempt?.failure,
    draft:draft?.answer,fields:draft?.binding,delivered:accepted?result.answer:undefined};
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
for(const [index,[lang,q,next]] of cases.entries()){
  if(await observe(index,lang,q)&&next)await observe(index,lang,next,q);
}
