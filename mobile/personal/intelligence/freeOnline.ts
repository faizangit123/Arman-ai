// Only the current user-reviewed text and public generation settings cross
// this boundary. There is no transcript, device state, tool or memory port.
export type Language='en'|'hi'|'mixed';
export type Usage={cost:0;input?:number;output?:number};
export type Proposal={usage:Usage;kind:'conversation'|'advice'|'plan';answer:string;model:string};
export type RouteState='consent'|'sending'|'received'|'declined'|'offline'|'quota'|'credentials'|'cost'|'unavailable'|'rejected'|'cancelled'|'local'|'online';
export type OnlineInput={text:string;language:Language;privateContext:boolean;signal:AbortSignal;current:()=>boolean;progress?:(state:RouteState)=>void};
export type Provider={
  consent:(text:string,signal:AbortSignal)=>Promise<boolean>;
  complete:(body:string,signal:AbortSignal,chunk:(data:string)=>void)=>Promise<{code:number;body?:string;retrySeconds?:number}>;
  status:(state:RouteState,model?:string)=>void;
};
export const freeMode='free-first-v1';
export const automaticMode='public-automatic-v1';
export const keySlot='inference.openrouter.v1';
export function validProviderKey(key:string){
  return /^sk-or-[A-Za-z0-9_-]{24,240}$/.test(key);
}
export function shareable(text:string){
  // Enforce a faithful, bounded disclosure even if the UI is bypassed.
  const normalized=text.normalize('NFKC');
  return !!text.trim()&&text.length<=600&&!/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(text)&&
    !/@|:\/\/|\bwww\.|\bsk-|(?:\p{N}[\s()+.-]*){5}|[a-z0-9_-]{28}/iu.test(normalized);
}
function payload(text:string,language:Language){
  const style=language==='hi'?'बातचीत की सहज हिंदी में जवाब दें।':
    language==='mixed'?'Speak idiomatic Hinglish in Latin script. Natural Hindi grammar with familiar English words.':'Use natural conversational English.';
  return JSON.stringify({
    model:'openrouter/free',stream:true,stream_options:{include_usage:true},max_tokens:384,
    provider:{max_price:{prompt:0,completion:0,request:0},data_collection:'deny',zdr:true,require_parameters:true,allow_fallbacks:false},
    messages:[
      {role:'system',content:[
        'Act as a conversational assistant. Answer the user directly. Understand the desired outcome and constraints. Give practical advice or an ordered plan when asked. Keep it concise enough to speak.',
        'No tools, memory, live data or access to any device. For a request to perform work, personal recall, live facts, missing context or unsafe advice choose local with an empty answer. Never claim an action or cite a lookup. No markdown.',
        style,
      ].join(' ')},
      {role:'user',content:text},
    ],
    response_format:{type:'json_schema',json_schema:{name:'spoken_reply',strict:true,schema:{
      type:'object',additionalProperties:false,required:['kind','answer'],
      properties:{kind:{type:'string',enum:['conversation','advice','plan','local']},answer:{type:'string'}},
    }}},
  });
}
function parse(body?:string):Proposal|undefined{
  if(!body||body.length>65536)return;
  const value=JSON.parse(body);
  if(value?.error||!Array.isArray(value?.choices)||value.choices.length!==1||
      typeof value.model!=='string'||!/^[A-Za-z0-9._:/-]{1,120}$/.test(value.model)||
      value.usage?.cost!==0)return;
  const choice=value.choices[0],m=choice?.message;
  if(choice?.finish_reason!=='stop'||m?.role!=='assistant'||m.refusal||m.tool_calls?.length||m.function_call||
      typeof m.content!=='string')return;
  const p=JSON.parse(m.content);
  if(!p||Object.keys(p).length!==2||!['conversation','advice','plan'].includes(p.kind)||
      typeof p.answer!=='string'||!p.answer.trim()||p.answer.length>1000||
      /[\p{Cc}\p{Cf}\p{Cs}<>\[\]{}]|:\/\/|\bwww\.|\bsk-or-/iu.test(p.answer))return;
  const count=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:undefined;
  return {kind:p.kind,answer:p.answer.trim(),model:value.model,usage:{
    cost:0,input:count(value.usage.prompt_tokens),output:count(value.usage.completion_tokens),
  }};
}
// An incomplete sentence, partial JSON, hidden reasoning, tool arguments
// and unverified billing data never enter the speech or caption queues.
export function responseStream(){
  let tail='',model='',content='',id='',total=0,stopped=false,done=false;
  let usage:{cost:number;prompt_tokens?:number;completion_tokens?:number}|undefined;
  function push(chunk:string){
    if(typeof chunk!=='string'||(total+=chunk.length)>65536)throw Error('Invalid stream');
    const lines=(tail+chunk).split('\n');
    tail=lines.pop()!;
    for(const raw of lines){
      const line=raw.trim();
      if(!line||line.startsWith(':'))continue;
      if(done||!line.startsWith('data:'))throw Error('Invalid frame');
      const data=line.slice(5).trim();
      if(data==='[DONE]'){done=true;continue;}
      const part=JSON.parse(data);
      if(part.error||!Array.isArray(part.choices)||part.choices.length>1||
          (part.model&&model&&part.model!==model)||(part.id&&id&&part.id!==id))throw Error('Stream mismatch');
      model=model||part.model;
      id=id||part.id;
      if(part.usage){
        if(part.usage.cost!==0)throw Error('Unverified cost');
        usage=part.usage;
      }
      if(!part.choices.length)continue;
      const c=part.choices[0],delta=c.delta;
      if(c.index!==0||c.error||!delta||delta.refusal||delta.tool_calls?.length||delta.function_call||
          delta.role&&delta.role!=='assistant'||c.finish_reason&&c.finish_reason!=='stop'||
          stopped&&(delta.content||c.finish_reason))throw Error('Invalid generation');
      if(delta.content!=null){
        if(typeof delta.content!=='string')throw Error('Invalid text');
        content+=delta.content;
      }
      if(c.finish_reason==='stop')stopped=true;
    }
  }
  return {push,finish(){
    if(!stopped||!done||tail.trim()||!usage||!id||!model)return;
    return parse(JSON.stringify({model,usage,choices:[{finish_reason:'stop',message:{role:'assistant',content}}]}));
  }};
}
// One bounded attempt. Every failure returns control to the original
// local request. Provider text can only be reviewed as prose, never run.
export async function proposeOnline(input:OnlineInput,provider:Provider,timeout=7500):Promise<Proposal|undefined>{
  const {text,signal,language}=input;
  const active=()=>!signal.aborted&&input.current();
  if(input.privateContext||!active()||!shareable(text))return;
  const child=new AbortController();
  let timer:ReturnType<typeof setTimeout>|undefined;
  let retire!:()=>void;
  const cancelled=new Promise<undefined>(resolve=>{retire=()=>{child.abort();resolve(undefined);};});
  signal.addEventListener('abort',retire,{once:true});
  try{
    provider.status('consent');
    timer=setTimeout(retire,30000);
    const allowed=await Promise.race([provider.consent(text,child.signal),cancelled]);
    clearTimeout(timer);
    if(!active())return;
    if(!allowed||child.signal.aborted){provider.status('declined');return;}
    provider.status('sending');
    timer=setTimeout(retire,timeout);
    const stream=responseStream();
    let streaming=false;
    const consume=(chunk:string)=>{
      if(!active()||child.signal.aborted)return;
      streaming=true;
      try{stream.push(chunk);}catch{retire();}
    };
    const result=await Promise.race([provider.complete(payload(text,language),child.signal,consume),cancelled]);
    if(!active())return;
    if(!result||child.signal.aborted){provider.status('unavailable');return;}
    const {code,body}=result;
    if(code!==200){
      provider.status(code===429?'quota':code===402?'cost':code===401||code===403?'credentials':code===0?'offline':'unavailable');
      return;
    }
    const draft=streaming?stream.finish():parse(body);
    provider.status(draft?'received':'rejected',draft?.model);
    return draft;
  }catch{
    if(active())provider.status('unavailable');
    return;
  }finally{
    clearTimeout(timer);
    signal.removeEventListener('abort',retire);
    retire();
  }
}
