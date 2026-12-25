// Only the current user-reviewed text and public generation settings cross
// this boundary. There is no transcript, device state, tool or memory port.
export type Language='en'|'hi'|'mixed';
export type Proposal={kind:'conversation'|'advice'|'plan';answer:string;model:string};
export type RouteState='consent'|'sending'|'received'|'declined'|'offline'|'quota'|'credentials'|'unavailable'|'rejected'|'cancelled'|'local'|'online';
export type OnlineInput={text:string;language:Language;privateContext:boolean;signal:AbortSignal;current:()=>boolean};
export type Provider={
  consent:(text:string,signal:AbortSignal)=>Promise<boolean>;
  complete:(body:string,signal:AbortSignal)=>Promise<{code:number;body?:string}>;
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
    model:'openrouter/free',stream:false,max_tokens:384,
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
      value.usage?.cost!=null&&value.usage.cost!==0)return;
  const choice=value.choices[0],m=choice?.message;
  if(choice?.finish_reason!=='stop'||m?.role!=='assistant'||m.refusal||m.tool_calls?.length||m.function_call||
      typeof m.content!=='string')return;
  const p=JSON.parse(m.content);
  if(!p||Object.keys(p).length!==2||!['conversation','advice','plan'].includes(p.kind)||
      typeof p.answer!=='string'||!p.answer.trim()||p.answer.length>1000||
      /[\p{Cc}\p{Cf}\p{Cs}<>\[\]{}]|:\/\/|\bwww\.|\bsk-or-/iu.test(p.answer))return;
  return {kind:p.kind,answer:p.answer.trim(),model:value.model};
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
    const result=await Promise.race([provider.complete(payload(text,language),child.signal),cancelled]);
    if(!active())return;
    if(!result||child.signal.aborted){provider.status('unavailable');return;}
    const {code,body}=result;
    if(code!==200){
      provider.status(code===429?'quota':code===401||code===403?'credentials':code===0?'offline':'unavailable');
      return;
    }
    const draft=parse(body);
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
