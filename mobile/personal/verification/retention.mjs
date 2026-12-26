// Isolated workstation only. Replay identical fresh generated drafts
// through the three JS coordinators. No real provider, device or storage.
import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';
import ts from 'typescript';
import {session} from './isolatedOnline.mjs';
import {automaticMode,reviewGrantKey} from '../intelligence/freeOnline.ts';
import {contextKey} from '../intelligence/routes.ts';
const port=Number(process.argv[2]),folder=process.env.ARMAN_AUDIT_DIR;
if(process.env.OLLAMA_NO_CLOUD!=='1'||process.env.ARMAN_CANDIDATE!=='four'||
  !/^D:[\\/]AV7-build[\\/]tmp[\\/]route150-[\w-]+$/i.test(folder)||
  !Number.isInteger(port)||port<1||port>65535)throw Error('Offline scoped runner required');
function frozen(ref){
  const compile=path=>ts.transpileModule(execFileSync('git',['show',ref+':mobile/personal/'+path+'.ts'],
    {encoding:'utf8'}),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  return {free:compile('intelligence/freeOnline'),review:compile('onDevice'),bridge:compile('intelligence/androidOnline')};
}
const arms=[['190',frozen('90f5b02')],['195',frozen('6e5682f')],['working',undefined]];
const conversations=[
  ['en','What is the capital of Finland?','And of Denmark?'],
  ['mixed','Paani se nikalte hi skin thandi kyun lagti hai?'],
  ['hi','आसमान में बिजली की चमक आवाज़ से पहले क्यों पहुँचती है?'],
  ['en','Why do magnets attract paper clips?'],
  ['hi','पौधे मिट्टी से पानी किस हिस्से से लेते हैं?'],
  ['mixed','Bina stapler ke kuch sheets temporarily saath kaise rakhu?'],
  ['mixed','Pencil ka mark eraser se kaise hat jaata hai?'],
];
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
await infer({messages:[{role:'user',content:'Name a planet.'}],max_tokens:6});
for(const [index,[lang,q,next]] of conversations.entries()){
  let initial;
  const active=[...arms.slice(index%3),...arms.slice(0,index%3)].flatMap(([rev,code])=>[false,true].map(extra=>{
    const app=session(automaticMode,new Map(),[],undefined,code);
    if(extra)app.storage.set(reviewGrantKey,automaticMode);
    app.storage.set(contextKey,automaticMode);
    return {app,rev,extra};
  }));
  for(const text of [q,next].filter(Boolean)){
    const previous=text===q?undefined:q;
    const author=session();
    author.storage.set(contextKey,automaticMode);
    let draft;
    author.respond(async(id,body)=>{
      draft=infer(body);
      const response=await draft;
      if(!response.draft)return {code:422};
      return author.reply(id,response.draft);
    });
    if(previous){
      author.respond(id=>author.reply(id,{kind:'conversation',answer:initial}));
      const first=await author.ask(q,lang);
      if(!first?.current())throw Error('Cannot restore generated context');
      first.accept();
      author.respond(async(id,body)=>{
        draft=infer(body);
        const response=await draft;
        return response.draft?author.reply(id,response.draft):{code:422};
      });
    }
    const original=await author.ask(text,lang,undefined,previous);
    const generated=await draft;
    if(!previous)initial=original?.answer;
    const observations=[];
    for(const arm of active){
      const {app,rev,extra}=arm;
      if(previous&&!arm.first){observations.push({rev,extra,stage:'unavailable prior'});continue;}
      let check;
      app.respond(async(id,body)=>{
        if(id.endsWith('-check')){
          if(!extra||check)throw Error('Unapproved second call');
          check=infer(body);
          const assessed=await check;
          return assessed.draft?app.reply(id,assessed.draft):app.reply(id,'','truncated');
        }
        return generated?.draft?app.reply(id,generated.draft):{code:422};
      });
      const value=await app.ask(text,lang,undefined,previous);
      const accepted=value?.current()===true;
      if(accepted)value.accept();
      if(!previous)arm.first=accepted;
      const attempt=app.bridge.lastRoute()?.stages.attempts.at(-1);
      observations.push({rev,extra,stage:attempt?.review??attempt?.failure,returned:accepted,
        reviewMs:(await check)?.ms});
    }
    const record={index,lang,follow:!!previous,ms:generated?.ms,finish:generated?.finish,
      kind:generated?.draft?.kind,authorStage:author.bridge.lastRoute()?.stages.attempts.at(-1)?.review??
        author.bridge.lastRoute()?.stages.attempts.at(-1)?.failure,
      draft:generated?.draft?.answer,authorReturned:original?.current()===true,observations};
    appendFileSync(join(folder,'retention.jsonl'),JSON.stringify(record)+'\n');
    console.log('turn',index,lang,!!previous,record.ms,record.authorReturned,observations.map(o=>o.stage).join('/'));
    if(!initial)break;
  }

}
