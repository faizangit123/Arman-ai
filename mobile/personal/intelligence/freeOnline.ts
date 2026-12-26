// Only the current user-reviewed text and public generation settings cross
// this boundary. There is no transcript, device state, tool or memory port.
export type Language='en'|'hi'|'mixed';
export type Usage={cost?:0;input?:number;output?:number};
const relations=['fact','cause','comparison','method','effect','choice','dialogue','unknown'] as const;
const verdicts=['complete','off-topic','partial','contradicted','incoherent','wrong-language','uncertain'] as const;
export type AnswerBinding={focus:string;subject:string;property:string;resolved:string;asked:typeof relations[number];support:string;about:string;
  addressed:typeof relations[number];register:Language;verdict:typeof verdicts[number]};
const bindingFields={
  focus:{type:'string'},subject:{type:'string'},property:{type:'string'},asked:{type:'string',enum:[...relations]},
  support:{type:'string'},about:{type:'string'},resolved:{type:'string'},addressed:{type:'string',enum:[...relations]},
  register:{type:'string',enum:['en','hi','mixed']},verdict:{type:'string',enum:[...verdicts]},
};
function checkedBinding(b:AnswerBinding){
  return b&&Object.keys(b).length===Object.keys(bindingFields).length&&
    [b.focus,b.subject,b.property,b.support,b.about,b.resolved].every(t=>typeof t==='string'&&t.length<=300&&!!t.trim())&&
    relations.includes(b.asked)&&relations.includes(b.addressed)&&verdicts.includes(b.verdict)&&
    ['en','hi','mixed'].includes(b.register);
}
export type Proposal={binding?:AnswerBinding;order?:number[];usage:Usage;kind:'conversation'|'advice'|'plan';answer:string;model:string};
export type RouteState='consent'|'sending'|'received'|'declined'|'offline'|'quota'|'credentials'|'cost'|'unavailable'|'rejected'|'cancelled'|'local'|'online';
export type OnlineInput={startedAt?:number;text:string;previous?:string;task?:import('./routes').Task;language:Language;privateContext:boolean;signal:AbortSignal;current:()=>boolean;progress?:(state:RouteState)=>void};
export type Provider={
  firstContent?:()=>void;
  planSize?:number;
  workersModel?:string;
  approvedContext?:string;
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
function payload(text:string,language:Language,workersModel?:string,previous?:string,planSize?:number){
  const style=language==='hi'?'बातचीत की सहज हिंदी में जवाब दें।':
    language==='mixed'?'Sirf Roman Hinglish mein jawab do. Hindi grammar aur familiar English words use karo. Latin letters only. No Devanagari. Set register to mixed for Roman Hinglish.':'Use natural conversational English.';
  const user=previous?JSON.stringify({previousPublicQuestion:previous,currentQuestion:text}):text;
  const base={
    model:'openrouter/free',stream:true,stream_options:{include_usage:true},max_tokens:384,
    provider:{max_price:{prompt:0,completion:0,request:0},data_collection:'deny',zdr:true,require_parameters:true,allow_fallbacks:false},
    messages:[
      {role:'system',content:[
        'Answer the current public question directly in one short natural sentence. For advice give a feasible step and why it helps. Respect all limits including indirect requirements. No markdown, restatement or translation.',
        'No tools, memory, live data or actions. For unsafe advice, private, live or action requests return kind local with empty answer.',
        previous?'Apply the correction to the previous public question and retain only relevant unchanged details.':'',
        'JSON: kind (conversation, advice, plan or local), answer, binding. Use short English labels inside binding, except the two quotes.',
        'focus: copy 1-3 consecutive words from current question. support: copy 1-3 consecutive words containing the answer from your reply. Both must be exact substrings. Never quote a whole sentence.',
        'subject and property: requested topic and specific attribute. about and resolved: actual topic and attribute of reply. Reuse identical labels only when they mean the same thing.',
        'asked and addressed: requested and actual relation ('+relations.join('/')+'). verdict: '+verdicts.join('/')+'. Wrong property is partial. Reversal is contradicted.',
        'register: actual answer language en/hi/mixed. Target '+language+'. Use this register for names or numbers.',
        style,
      ].join(' ')},
      {role:'user',content:user},
    ],
    response_format:{type:'json_schema',json_schema:{name:'spoken_reply',strict:true,schema:{
      type:'object',additionalProperties:false,required:['kind','answer','binding'],
      properties:{kind:{type:'string',enum:['conversation','advice','plan','local']},answer:{type:'string'},
        binding:{type:'object',additionalProperties:false,required:Object.keys(bindingFields),properties:bindingFields}},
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
function parse(body?:string,workersModel?:string,planSize?:number):Proposal|undefined{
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
  if(!p||Object.keys(p).length!==(p.binding===undefined?2:3)||
      p.binding!==undefined&&!checkedBinding(p.binding)||!['conversation','advice','plan'].includes(p.kind)||
      typeof p.answer!=='string'||!p.answer.trim()||p.answer.length>1000||
      /[\p{Cc}\p{Cf}\p{Cs}<>\[\]{}]|:\/\/|\bwww\.|\bsk-or-/iu.test(p.answer))return;
  return {...p.binding?{binding:p.binding}:{},kind:p.kind,answer:p.answer.trim(),model:value.model,usage:{
    ...(value.usage.cost===0?{cost:0 as const}:{}),input:count(value.usage.prompt_tokens),output:count(value.usage.completion_tokens),
  }};
}
// An incomplete sentence, partial JSON, hidden reasoning, tool arguments
// and unverified billing data never enter the speech or caption queues.
export function responseStream(workersModel?:string,planSize?:number,firstContent?:()=>void){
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
    return parse(JSON.stringify({model,usage,choices:[{finish_reason:'stop',message:{role:'assistant',content}}]}),workersModel,planSize);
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
    const allowed=await Promise.race([provider.consent(provider.approvedContext?JSON.stringify({previousPublicQuestion:provider.approvedContext,currentQuestion:text}):text,child.signal),cancelled]);
    clearTimeout(timer);
    if(!active())return;
    if(!allowed||child.signal.aborted){provider.status('declined');return;}
    provider.status('sending');
    timer=setTimeout(retire,timeout);
    const stream=responseStream(provider.workersModel,provider.planSize,provider.firstContent);
    let streaming=false,invalid:'cost'|'rejected'|undefined;
    const consume=(chunk:string)=>{
      if(!active()||child.signal.aborted)return;
      streaming=true;
      try{stream.push(chunk);}catch(error){
        invalid=error instanceof Error&&error.message==='Unverified cost'?'cost':'rejected';
        retire();
      }
    };
    const result=await Promise.race([provider.complete(payload(text,language,provider.workersModel,provider.approvedContext,provider.planSize),child.signal,consume),cancelled]);
    if(!active())return;
    if(invalid){provider.status(invalid);return;}
    if(!result||child.signal.aborted){provider.status('unavailable');return;}
    const {code,body}=result;
    if(code!==200){
      provider.status(code===429?'quota':code===402?'cost':code===401||code===403?'credentials':code===0?'offline':'unavailable');
      return;
    }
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
