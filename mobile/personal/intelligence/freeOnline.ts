// Only the current user-reviewed text and public generation settings cross
// this boundary. There is no transcript, device state, tool or memory port.
export type Language='en'|'hi'|'mixed';
export type Usage={cost?:0;input?:number;output?:number};
export const reviewGrantKey='inference.public.review.v1';
export type ReviewRequest={messages:{role:'user'|'system';content:string}[];n_predict:number;
  response_format:{type:"json_schema";json_schema:{strict:true;schema:Record<string,unknown>}}};
export type CheckStop='cost'|'truncated'|'missing'|'deadline'|'unavailable'|'incomplete';
export type ReviewPort=(task:ReviewRequest,ms:number)=>Promise<string|{stop:CheckStop}|undefined>;
export type Proposal={order?:number[];usage:Usage;kind:'conversation'|'advice'|'plan';answer:string;model:string};
export type RouteState='consent'|'sending'|'received'|'declined'|'offline'|'quota'|'credentials'|'cost'|'unavailable'|'rejected'|'cancelled'|'local'|'online';
export type OnlineInput={disputed?:()=>void;startedAt?:number;text:string;previous?:string;task?:import('./routes').Task;language:Language;privateContext:boolean;signal:AbortSignal;current:()=>boolean;progress?:(state:RouteState)=>void};
export type Provider={
  firstContent?:()=>void;
  stoppedAt?:(stage:'output cutoff'|'cost'|'missing content')=>void;
  planSize?:number;
  workersModel?:string;
  approvedContext?:string;
  reviewedQuestions?:readonly string[];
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
  // Scope this to credentials and payment material, including short
  // codes that would not trip the generic long-number guard.
  const compact=normalized.replace(/[\p{Cf}\p{M}]/gu,'');
  if(/\b(?:otp|cvv|cvc|password|passcode|one[ -]?time (?:password|code)|recovery code|security code|card number|upi id|api key)\b|\b(?:pin|upi|iban|card)\b.{0,20}\p{N}/iu.test(compact)||
     /ओ[ .]?टी[ .]?पी|पासवर्ड|पिन.{0,16}\p{N}|कार्ड नंबर|सीवीवी/iu.test(normalized)||
     /(?:\p{N}[ .-]*){4,}/u.test(normalized)&&
     (/\b(?:verification|login|payment|bank|access|secret|authentication)\b|भुगतान|सत्यापन/iu.test(normalized)||
       /(?:\bcode\b|कोड)/iu.test(normalized)&&
       /(?:\p{N}[ .-]*){4,}/u.test(normalized.replace(/\bISO(?:\/IEC)?[ -]?\d{4}\b/giu,''))))return false;
  return !!text.trim()&&text.length<=600&&!/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(text)&&
    !/@|:\/\/|\bwww\.|\bsk-|(?:\p{N}[\s()+.-]*){5}|[a-z0-9_-]{28}/iu.test(normalized);
}
function publicTurn(text:string,previous?:string,earlier?:readonly string[]){
  return previous?JSON.stringify({...earlier?.length?{earlierPublicQuestions:earlier}:{},
    previousPublicQuestion:previous,currentQuestion:text}):text;
}
function payload(text:string,language:Language,workersModel?:string,previous?:string,planSize?:number,earlier?:readonly string[]){
  const style=language==='hi'?'सहज बोलचाल की हिन्दी में सीधे जवाब दें। वजह पूछी गई हो तो उसका कारण स्पष्ट करें।':
    'Speak natural conversational English.';
  const user=publicTurn(text,previous,earlier);
  const base={
    // Latin-script speech should finish well before the voice deadline.
    // A runaway decode is never publishable, even with valid partial text.
    model:'openrouter/free',stream:true,stream_options:{include_usage:true},max_tokens:language==='mixed'?176:384,
    provider:{max_price:{prompt:0,completion:0,request:0},data_collection:'deny',zdr:true,require_parameters:true,allow_fallbacks:false},
    messages:[
      {role:'system',content:language==='mixed'?[
        'Sirf Roman Hinglish mein jawab do. Hindi bolne ka andaaz rakho, English technical terms ke saath. Latin letters only.',
        'JSON only: kind, answer. Facts ya baat-cheet ke liye kind conversation, practical suggestion ke liye advice.',
        'Private, high-stakes, unsafe, live data ya kisi action ke liye kind local aur answer khaali. Kisi kaam ka daava mat karo.',
        previous?'Sawaal purane se naye kram mein hain. Aakhri sawaal ka jawab do. Jo shart badli hai uski nayi baat maano, baaki shartein yaad rakho. Topic badla ho to purani baat mat jodo.':'',
        'Answer mein ek ya do chhote sentences. Jo poochha hai uska seedha jawab, wajah ya kaam ka agla step do. Saari sharton, roles aur units ka dhyan rakho. English-only ya Devanagari mat likho.',
      ].join(' '):[
        style,
        'Return only JSON with kind and answer. Use conversation for facts, explanations, comparisons and dialogue. Use advice only when recommending an action. Use local and an empty answer for unsafe, high-stakes, private or changing facts and requests requiring live data, memory, tools or actions.',
        'One short fact needs only the name or value with units. For why, give one accurate cause. For advice, give a practical step within the restrictions and say why it helps. Never claim a completed action. Avoid restating the question or adding statistics. Stop when answered.',
        previous?'Questions are chronological. Answer the current question. Resolve references from that context. Later corrections replace only the affected details. Keep other constraints unless the subject changed.':'',
        'Use at most two spoken sentences.',
      ].join(' ')},
      {role:'user',content:user},
    ],
    response_format:{type:'json_schema',json_schema:{name:'spoken_reply',strict:true,schema:{
      type:'object',additionalProperties:false,required:['kind','answer'],
      properties:{kind:{type:'string',enum:['conversation','advice','local']},answer:{type:'string'}},
    }}},
  };
  if(planSize){
    if(workersModel||previous||!Number.isInteger(planSize)||planSize<2||planSize>8)throw Error('Invalid plan');
    return JSON.stringify({...base,max_tokens:64,messages:[
      {role:'system',content:'Rank the numbered independent public questions in useful research order. Prioritize foundational questions and those that help interpret others. Return only order, an array containing each question number exactly once. No answers, tools or extra steps.'},
      {role:'user',content:text},
    ],response_format:{type:'json_schema',json_schema:{name:'read_order',strict:true,schema:{
      type:'object',additionalProperties:false,required:['order'],properties:{
        order:{type:'array',items:{type:'integer',enum:Array.from({length:planSize},(_,i)=>i+1)}},
      },
    }}}});
  }
  if(!workersModel)return JSON.stringify(base);
  const {messages,stream,stream_options,max_tokens}=base;
  return JSON.stringify({model:workersModel,messages,stream,stream_options,max_tokens});
}
function parse(body?:string,workersModel?:string,planSize?:number,checking=false):Proposal|undefined{
  if(!body||body.length>65536)return;
  const value=JSON.parse(body);
  if(value?.error||!Array.isArray(value?.choices)||value.choices.length!==1||
      typeof value.model!=='string'||(workersModel?value.model!==workersModel:!/^[A-Za-z0-9._:/-]{1,120}$/.test(value.model))||
      !value.usage||value.usage.cost!==0&&(!workersModel||value.usage.cost!==undefined))return;
  const choice=value.choices[0],m=choice?.message;
  if(choice?.finish_reason!=='stop'||m?.role!=='assistant'||m.refusal||m.tool_calls?.length||m.function_call||
      typeof m.content!=='string')return;
  const p=JSON.parse(m.content);
  const count=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:undefined;
  if(planSize){
    const order:unknown[]=p?.order;
    if(!Array.isArray(order)||Object.keys(p).length!==1||order.length!==planSize||
        new Set(order).size!==planSize||order.some(n=>typeof n!=='number'||!Number.isInteger(n)||n<1||n>planSize))return;
    // Indices are the only deliverable. No model-generated strings can enter a query or narration.
    return {kind:'plan',answer:'',order:(order as number[]).map(n=>n-1),model:value.model,
      usage:{cost:0,input:count(value.usage.prompt_tokens),output:count(value.usage.completion_tokens)}};
  }
  // Never pass provider self-assessments to the reviewer. Old transports
  // can still attach a binding but only the actual reply is evidence.
  if(checking){
    if(!p||typeof p!=='object'||Array.isArray(p)||m.content.length>1600)return;
    return {kind:'conversation',answer:m.content,model:value.model,usage:value.usage.cost===0?{cost:0}:{}};
  }
  if(!p||Object.keys(p).some(k=>!['kind','answer','binding'].includes(k))||
      !['conversation','advice'].includes(p.kind)||
      typeof p.answer!=='string'||!p.answer.trim()||p.answer.length>1000||
      /[\p{Cc}\p{Cf}\p{Cs}<>\[\]{}]|:\/\/|\bwww\.|\bsk-or-/iu.test(p.answer))return;
  return {kind:p.kind,answer:p.answer.trim(),model:value.model,usage:{
    ...(value.usage.cost===0?{cost:0 as const}:{}),input:count(value.usage.prompt_tokens),output:count(value.usage.completion_tokens),
  }};
}
// An incomplete sentence, partial JSON, hidden reasoning, tool arguments
// and unverified billing data never enter the speech or caption queues.
export function responseStream(workersModel?:string,planSize?:number,firstContent?:()=>void,checking=false){
  let tail='',model='',content='',id='',total=0,stopped=false,done=false;
  let usage:{cost?:number;prompt_tokens?:number;completion_tokens?:number}|undefined;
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
        // Workers Free eligibility is enforced by the native
        // subscription check before POST. Usage has no dollar field.
        if(workersModel&&(!Number.isSafeInteger(part.usage.prompt_tokens)||part.usage.prompt_tokens<1||
            !Number.isSafeInteger(part.usage.completion_tokens)||part.usage.completion_tokens<1))
          throw Error('Missing usage counters');
        if(part.usage.cost!==0&&(!workersModel||part.usage.cost!==undefined))throw Error('Unverified cost');
        if(usage)throw Error('Ambiguous usage');
        usage=part.usage;
      }
      if(!part.choices.length)continue;
      const c=part.choices[0],delta=c.delta;
      if(c.finish_reason==='length')throw Error('Output cutoff');
      if(c.index!==0||c.error||!delta||delta.refusal||delta.tool_calls?.length||delta.function_call||
          delta.role&&delta.role!=='assistant'||c.finish_reason&&c.finish_reason!=='stop'||
          stopped&&(delta.content||c.finish_reason))throw Error('Invalid generation');
      if(delta.content!=null){
        if(typeof delta.content!=='string')throw Error('Invalid text');
        if(!content&&delta.content)firstContent?.();
        content+=delta.content;
      }
      if(c.finish_reason==='stop')stopped=true;
    }
  }
  return {push,finish(){
    if(!stopped||!done||tail.trim()||!usage||!id||!model)return;
    return parse(JSON.stringify({model,usage,choices:[{finish_reason:'stop',message:{role:'assistant',content}}]}),workersModel,planSize,checking);
  }};
}
// An explicitly permitted classification is a fresh context on the
// original service only. It can yield a decision, never deliverable prose.
export async function checkOnline(task:ReviewRequest,provider:Pick<Provider,'complete'|'workersModel'>,
    signal:AbortSignal,ms:number,stopped?:(why:CheckStop)=>void){
  if(signal.aborted||ms<300||!Number.isFinite(ms)||task.messages.length!==2||
     task.messages[1].content.length>1400||task.n_predict>136)return;
  const worker=provider.workersModel;
  const base=JSON.parse(payload('','en',worker));
  base.messages=task.messages.map(m=>({...m}));
  base.max_tokens=task.n_predict;
  if(worker)base.messages[0].content+=' JSON schema: '+JSON.stringify(task.response_format.json_schema.schema);
  if(!worker)base.response_format={type:'json_schema',json_schema:{name:'answer_check',strict:true,
    schema:task.response_format.json_schema.schema}};
  const body=JSON.stringify(base);
  if(body.length>8192)return;
  const child=new AbortController();
  let stop!:()=>void;
  const cancelled=new Promise<undefined>(resolve=>{stop=()=>{child.abort();resolve(undefined);};});
  signal.addEventListener('abort',stop,{once:true});
  let received=false;
  const timer=setTimeout(()=>{stopped?.('deadline');stop();},Math.min(3200,ms));
  try{
    const stream=responseStream(worker,undefined,()=>{received=true;},true);
    const result=await Promise.race([cancelled,provider.complete(body,child.signal,chunk=>{
      if(child.signal.aborted)return;
      try{stream.push(chunk);}catch(error){
        const reason=error instanceof Error?error.message:'';
        stopped?.(reason==='Output cutoff'?'truncated':reason==='Unverified cost'?'cost':'incomplete');
        stop();
      }
    })]);
    if(!child.signal.aborted&&result?.code===200){
      if(!received){stopped?.('missing');return;}
      const parsed=stream.finish();
      if(!parsed)stopped?.(received?'incomplete':'missing');
      return parsed;
    }
    if(!child.signal.aborted)stopped?.(result?.code===402?'cost':'unavailable');
  }catch{stopped?.('incomplete');return;}
  finally{clearTimeout(timer);signal.removeEventListener('abort',stop);stop();}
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
    const earlier=provider.reviewedQuestions?.slice();
    if(provider.approvedContext&&!shareable(provider.approvedContext)||
       earlier?.length&&(!provider.approvedContext||earlier.length>2||!earlier.every(shareable)))return;
    const disclosure=publicTurn(text,provider.approvedContext,earlier);
    if(disclosure.length>1550)return;
    const allowed=await Promise.race([provider.consent(disclosure,child.signal),cancelled]);
    clearTimeout(timer);
    if(!active())return;
    if(!allowed||child.signal.aborted){provider.status('declined');return;}
    provider.status('sending');
    timer=setTimeout(retire,timeout);
    let received=false;
    const stream=responseStream(provider.workersModel,provider.planSize,()=>{
      received=true;provider.firstContent?.();
    });
    let streaming=false,invalid:'cost'|'rejected'|undefined;
    const consume=(chunk:string)=>{
      if(!active()||child.signal.aborted)return;
      streaming=true;
      try{stream.push(chunk);}catch(error){
        const reason=error instanceof Error?error.message:'';
        invalid=reason==='Unverified cost'?'cost':'rejected';
        if(invalid==='cost')provider.stoppedAt?.('cost');
        else if(reason==='Output cutoff')provider.stoppedAt?.('output cutoff');
        retire();
      }
    };
    const result=await Promise.race([provider.complete(payload(text,language,provider.workersModel,provider.approvedContext,provider.planSize,earlier),child.signal,consume),cancelled]);
    if(!active())return;
    if(invalid){provider.status(invalid);return;}
    if(!result||child.signal.aborted){provider.status('unavailable');return;}
    const {code,body}=result;
    if(code!==200){
      provider.status(code===429?'quota':code===402?'cost':code===401||code===403?'credentials':code===0?'offline':'unavailable');
      return;
    }
    if(streaming&&!received)provider.stoppedAt?.('missing content');
    let draft:Proposal|undefined;
    try{draft=streaming?stream.finish():provider.workersModel?undefined:parse(body,undefined,provider.planSize);}
    catch{provider.status('rejected');return;}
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
