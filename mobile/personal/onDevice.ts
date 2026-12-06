import {AppState,NativeModules,type NativeEventSubscription} from 'react-native';
import type {LlamaContext} from 'llama.rn';
import type {Message} from './assistant';
import * as SecureStore from 'expo-secure-store';
import {endOnlineSession,startOnlineTurn} from './onlineSession';
import {checkedReadPlan,type ReadTool} from './devicePlan';
import {desktopPair} from './desktopPair';

let context: Promise<LlamaContext> | undefined;
let users=0;
let idle:ReturnType<typeof setTimeout>|undefined;
let watching:NativeEventSubscription|undefined;
let releasing:Promise<void>=Promise.resolve();
function evictWhenIdle(){
  clearTimeout(idle);
  if(users||!context)return;
  const delay=AppState.currentState==='active'?(NativeModules.ArmanOnDevice.lowMemory?45000:180000):1000;
  idle=setTimeout(()=>{
    if(users||!context)return;
    const old=context;context=undefined;watching?.remove();watching=undefined;
    releasing=old.then(model=>model.release()).catch(()=>{});
  },delay);
}
async function useModel<T>(work:(model:LlamaContext)=>Promise<T>){
  users++;clearTimeout(idle);
  try{
    await releasing;
    watching??=AppState.addEventListener('change',evictWhenIdle);
    return await work(await localContext());
  }finally{
    users--;
    if(!context && !users){watching?.remove();watching=undefined;}
    evictWhenIdle();
  }
}
function localContext() {
  return context ??= (async () => {
    const model: string = await NativeModules.ArmanOnDevice.modelPath();
    const {initLlama} = await import('llama.rn');
    const {lowMemory,threads}=NativeModules.ArmanOnDevice;
    return initLlama({model, n_ctx: lowMemory?1024:2048, n_batch:lowMemory?64:128, n_threads:threads, n_gpu_layers:0, use_mlock:false});
  })().catch(error => { context = undefined; throw error; });
}

export async function localChat(text: string, history: Message[], onText?: (text: string) => void, phoneOnly=false) {
  const system = {role:'system', content:'You are Arman, a friendly personal assistant. Respond in the user’s language, including Hindi or Hinglish. Answer directly and briefly. You can draft and explain things. Never claim to have performed an external action.'};
  const turns = history.slice(-6).map(row => ({role:row.role === 'model' ? 'assistant' : 'user', content:row.body.slice(0,700)}));
  while (turns.length && turns[0].role !== 'user') turns.shift();
  const preference=phoneOnly?'phone':await SecureStore.getItemAsync('inference.mode') ?? 'auto';
  const onlineConfig=preference==='auto' || preference==='online'?await SecureStore.getItemAsync('relay.connection'):null;
  const mode=preference==='auto'?(onlineConfig?'online':'phone'):preference;
  let fallback=false;
  if(mode==='desktop' || mode==='online') {
    try {
    const desktop=mode==='desktop';
    const saved=onlineConfig;
    const relay=saved?JSON.parse(saved) as {url:string;token:string;followups:boolean}:null;
    const pair=desktop?await desktopPair():null;
    const token=desktop?pair?.token:relay?.token ?? await SecureStore.getItemAsync('relay.token');
    const pin=pair?.certificate;
    const url=desktop?'https://127.0.0.1:8766/inference':relay?.url ?? await SecureStore.getItemAsync('relay.url');
    if(!token || !url || (desktop && !pin)) throw Error('Reconnect the selected provider in AI Engine.');
    const online=desktop?null:startOnlineTurn(text,relay?.followups===true);
    const reply=JSON.parse(await NativeModules.ArmanOnDevice.secureRequest(url,pin || '',token,JSON.stringify({text,history:online?online.history:turns})));
    if(typeof reply.text!=='string' || !reply.text.trim()) throw Error('The connected model returned an empty response.');
    online?.finish(reply.text);
    return reply.text.trim() as string;
    } catch {
      // Only fall back inward. A failed request never selects another network destination.
      endOnlineSession();
      fallback=true;
    }
  }
  let partial = '';
  let lastUpdate = 0;
  const result = await useModel(async model=>{
    const available=NativeModules.ArmanOnDevice.lowMemory?1024:2048;
    const prompt=[system,...turns,{role:'user',content:text}];
    // Keep the latest request intact. Old tool readouts can otherwise crowd a
    // new question out of the small phone model's context.
    const tokenCounts=await Promise.all(prompt.map(async row=>(await model.tokenize(row.content)).tokens.length+12));
    let used=tokenCounts.reduce((sum,n)=>sum+n,0)+8;
    while(used+160>available && prompt.length>2){
      used-=tokenCounts.splice(1,1)[0];prompt.splice(1,1);
      while(prompt.length>2 && prompt[1].role!=='user'){used-=tokenCounts.splice(1,1)[0];prompt.splice(1,1);}
    }
    if(used+32>available)throw Error('This request is longer than the phone model can read at once. Send a shorter passage.');
    return model.completion({
    messages:prompt, n_predict:Math.min(160,available-used), temperature:0.45, stop:['<|im_end|>','<|im_start|>'],
  }, onText ? chunk => {
    partial += chunk.token;
    if(Date.now()-lastUpdate>=75 || /[.!?]\s*$/.test(partial)) { lastUpdate=Date.now();onText(partial); }
  } : undefined);
  });
  const answer = result.text.trim();
  if (!answer) throw Error('I missed that. Could you phrase it another way?');
  return fallback?'Answered on this phone because the selected provider was unavailable.\n\n'+answer:answer;
}

export async function describeLocalPhoto(uri: string) {
  const labels: string = await NativeModules.ArmanOnDevice.describePhoto(uri);
  return labels ? 'On this phone, I can pick out these details: ' + labels + '.' : 'I couldn’t make out clear details in this photo.';
}

export async function planReads(request:string,allowed:ReadTool[]){
  // Explicitly named sources already have a verified order. Loading a model for
  // these reads can delay a two-step task by minutes on a memory-limited phone.
  if(!/\b(?:you choose the order|in (?:any|whatever|whichever) order|prioriti[sz]e (?:them|these))\b/i.test(request))return allowed;
  try {
    const result=await useModel(model=>model.completion({
      messages:[{role:'system',content:'Plan local reads. Put every permitted tool exactly once in the order the user wants.'},
        {role:'user',content:request+'\nPermitted tools: '+allowed.join(', ')}],
      response_format:{type:'json_schema',json_schema:{strict:true,schema:{type:'object',properties:{
        steps:{type:'array',items:{type:'string',enum:allowed},minItems:allowed.length,maxItems:allowed.length},
      },required:['steps'],additionalProperties:false}}},
      temperature:0,n_predict:70,
    }));
    return checkedReadPlan(result.text,allowed);
  }catch{return allowed;}
}
