// Workstation-only synthetic exchange with the actual coordinator
// and a local sampler. No live provider, device or persistent memory.
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {session} from './isolatedOnline.mjs';
import {automaticMode,freeMode,reviewGrantKey} from '../intelligence/freeOnline.ts';
import {contextKey,reviewedThreadKey} from '../intelligence/routes.ts';
const port=Number(process.argv[2]),folder=process.env.ARMAN_AUDIT_DIR;
if(process.env.OLLAMA_NO_CLOUD!=='1'||process.env.ARMAN_CANDIDATE!=='four'||
  !/^D:[\\/]AV7-build[\\/]tmp[\\/]route150-[\w-]+$/i.test(folder)||
  !Number.isInteger(port)||port<1||port>65535)throw Error('Offline scoped runner required');
const infer=async({messages,max_tokens,response_format})=>{
  const start=performance.now();
  const r=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',
    {method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(90000),
      body:JSON.stringify({model:'four',messages,max_tokens,response_format,temperature:0,stream:false})});
  if(!r.ok)throw Error('Sampler failure');
  const data=await r.json();
  if(data.model!=='four')throw Error('Unmatched sampler');
  const choice=data.choices[0];
  let draft;
  if(choice.finish_reason==='stop'){try{draft=JSON.parse(choice.message.content);}catch{}}
  return {draft,finish:choice.finish_reason,ms:Math.round(performance.now()-start)};
};

// The simulated port only has access to this isolated loopback model.
// No listener, provider, remote account or persisted user context.
if(process.env.ARMAN_FRESH_DIALOGUE==='1'){
  // Count server warmup separately, never as a delivered answer.
  const spin=await infer({messages:[{role:'user',content:'Name two shapes.'}],max_tokens:10});
  console.log('first generation',spin.ms);
}
const scoped=process.env.ARMAN_SCOPED_DIALOGUE==='1';
if(scoped){
  const {execFileSync}=await import('node:child_process');
  for(const index of [24,25]){
    const result=execFileSync(process.execPath,['--experimental-strip-types','verification/publicProbe.mjs',
      '--public-only',String(index),'--automatic','--sample-local',String(port)],{encoding:'utf8',timeout:135000});
    const {verifiedDraft,verification,sites}=JSON.parse(result);
    appendFileSync(join(folder,'claimWording.jsonl'),JSON.stringify({index,verification,sites,verifiedDraft})+'\n');
    console.log('local draft',index,verification,verifiedDraft?.map(t=>t.accepted));
  }
}
for(const [index,opening] of (scoped?[
  'Sirf bees minute hain aur paper ka ek sheet hai. Sketching practice kaise karun?',
  'Dhoop mein dark shirt light shirt se zyada garam kyun lagti hai?',
  'Outdoor picnic ke liye reusable cups ya steel bottles, kam weight rakhna hai. Kya choose karun?',
]:process.env.ARMAN_FRESH_DIALOGUE==='1'?[
  'Room mein sirf ek lamp hai aur desk bahut chhoti hai. Reading ke liye lamp kahan rakhu aur kyun?',
  'Sardi mein saans bahar chhodte hi white cloud jaisa kyun dikhta hai?',
  'Bee aur butterfly mein pollen carry karne ka tareeka kaise alag hai?',
]:[
  'Bus mein 15 minute hain aur sirf ek notebook hai. Ek nayi poem yaad karne ka practical tareeka batao.',
  'Steel ki bottle par thande paani ke baad bahar boondein kyun banti hain?',
  'Cycle tyre aur train wheel ke contact area ka basic difference simple Hinglish mein kya hai?',
]).entries()){
  const mode=scoped?freeMode:automaticMode;
  const app=session(mode);
  app.storage.set(contextKey,mode);
  app.storage.set(reviewGrantKey,mode);
  if(scoped)app.storage.set(reviewedThreadKey,mode);
  let previous,text=opening;
  for(let step=0;step<(scoped?4:3);step++){
    if(scoped)app.approve(true);
    const outputs=[];
    app.respond(async(id,body)=>{
      const entry=infer(body);
      outputs.push(entry);
      const result=await entry;
      if(!result.draft)return {code:422};
      return app.reply(id,result.draft);
    });
    const value=await app.ask(text,'mixed',undefined,previous);
    const returned=!!value?.current();
    if(returned)value.accept();
    const results=await Promise.all(outputs);
    const turn={index,step,text,returned,answer:results[0]?.draft?.answer,ms:results.map(v=>v.ms),
      stop:results.map(v=>v.finish),stage:app.bridge.lastRoute()?.stages.attempts.at(-1)?.review};
    appendFileSync(join(folder,'publicConversation.jsonl'),JSON.stringify(turn)+'\n');
    console.log(index,step,returned,turn.stage,turn.ms);
    if(!returned||step===(scoped?3:2))break;
    const next=await infer({messages:[{role:'system',content:'Act as a learner. Return JSON with question only. Ask one short Roman Hinglish follow-up about the actual explanation. '+(step===2?'Refer back indirectly to the revised recommendation.':step?'Correct one condition and keep the rest.':'Ask why one detail matters.')+' No names, personal facts, private requests, links or actions.'},
      {role:'user',content:JSON.stringify({question:text,reply:value.answer})}],max_tokens:80,response_format:{type:'json_object'}});
    previous=text;text=next.draft?.question;
    if(typeof text!=='string'||!text.trim()||text.length>200)break;
  }
}
