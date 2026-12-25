import {Alert,AppState,DeviceEventEmitter,NativeModules} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {automaticMode,freeMode,keySlot,proposeOnline,validProviderKey,type OnlineInput,type RouteState,type Usage} from './freeOnline';
import {approvedPublicProse} from '../onDevice';

let live:AbortController|undefined;
let sequence=0,revision=0;
const pauseKey='inference.openrouter.retry.v1';
let backoff=0;
let last:{state:RouteState;model?:string;usage?:Usage;elapsed?:number}|undefined;
export function lastRoute(){return last;}
export function revokeOnline(){
  revision++;
  live?.abort();
  live=undefined;
  last=undefined;
}

function disclosure(text:string,signal:AbortSignal){
  return new Promise<boolean>(resolve=>{
    let settled=false;
    const finish=(yes:boolean)=>{
      if(settled)return;
      settled=true;
      signal.removeEventListener('abort',stop);
      resolve(yes&&!signal.aborted);
    };
    const stop=()=>finish(false);
    if(signal.aborted)return stop();
    signal.addEventListener('abort',stop,{once:true});
    Alert.alert('Share this turn with OpenRouter?',text+
      '\n\nOnly the text above and answer instructions go to OpenRouter and its selected free model provider. They may keep safety logs. No chat history, tools or files. Keep private details on this phone.',
      [{text:'Use phone',style:'cancel',onPress:stop},{text:'Share once',onPress:()=>finish(true)}],
      {cancelable:true,onDismiss:stop});
  });
}

// The only return value is listener-facing speech. A refusal, missing
// key or network failure leaves the original question in local control.
export async function onlineConversation(input:OnlineInput):Promise<{answer:string;model:string;current:()=>boolean}|undefined>{
  const {signal,text,language}=input;
  const expected=revision;
  const current=()=>expected===revision&&!signal.aborted&&input.current()&&AppState.currentState==='active';
  if(!current()||input.privateContext)return;
  const id=String(++sequence);
  const lease=new AbortController();
  live?.abort();
  live=lease;
  const invalidated=()=>{
    if(!signal.aborted&&input.current())input.progress?.('cancelled');
  };
  lease.signal.addEventListener('abort',invalidated,{once:true});
  const cancel=()=>lease.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const valid=()=>current()&&live===lease&&!lease.signal.aborted;
  let started=0;
  const report=(state:RouteState,model?:string,usage?:Usage)=>{
    if(!valid())return;
    if(state==='sending')started=performance.now();
    last={state,model,usage,elapsed:started?Math.round(performance.now()-started):undefined};
    input.progress?.(state);
  };
  try{
    const mode=await SecureStore.getItemAsync('inference.mode');
    if((mode!==freeMode&&mode!==automaticMode)||!valid())return;
    backoff=Math.max(backoff,Number(await SecureStore.getItemAsync(pauseKey))||0);
    if(!valid())return;
    if(backoff>Date.now()){report('quota');return;}
    const port=NativeModules.ArmanOnDevice;
    if(!port?.freeGeneration||!port?.cancelGeneration){report('unavailable');return;}
    if(!await port.generationAvailable()){report('offline');return;}
    if(!valid())return;
    const draft=await proposeOnline({...input,signal:lease.signal,current:valid},{
      status:report,
      consent:mode===automaticMode?async()=>valid():disclosure,
      complete:async(body,child,chunk)=>{
        if(!valid()||child.aborted)return {code:0};
        const key=await SecureStore.getItemAsync(keySlot);
        if(!key||!validProviderKey(key))return {code:401};
        if(await SecureStore.getItemAsync('inference.mode')!==mode||!valid()||child.aborted)return {code:0};
        // Promise results and native events may reach JS on separate
        // queues. A successful status does not prove the last chunk
        // arrived. Wait only inside the original provider deadline.
        let count=0,expectedChunks:number|undefined,failed=false;
        let done!:()=>void;
        const drained=new Promise<void>(resolve=>{done=resolve;});
        const stop=()=>{done();listener.remove();port.cancelGeneration(id);};
        const listener=DeviceEventEmitter.addListener('ArmanGenerationChunk',event=>{
          if(event?.id!==id||!valid()||child.aborted||failed)return;
          if(event.index!==count||count>=65536||expectedChunks!==undefined&&count>=expectedChunks){
            failed=true;
            stop();
            return;
          }
          count++;
          chunk(event.data);
          if(count===expectedChunks)done();
        });
        child.addEventListener('abort',stop,{once:true});
        try{
          const response=await port.freeGeneration(id,key,body);
          if(response.code===200){
            const n=response.chunks;
            if(!Number.isSafeInteger(n)||n<1||n>65536||count>n||failed)return {code:502};
            expectedChunks=n;
            if(count<n&&!child.aborted)await drained;
            if(count!==n||failed||child.aborted||!valid())return {code:502};
          }
          if(response.code===429||response.code===503){
            const delay=Number(response.retrySeconds)||60;
            backoff=Math.max(backoff,Date.now()+1000*Math.max(1,Math.min(86400,delay)));
            await SecureStore.setItemAsync(pauseKey,String(backoff));
          }
          return response;
        }
        finally{listener.remove();child.removeEventListener('abort',stop);}
      },
    });
    if(!valid()||!draft)return;
    if(!approvedPublicProse(draft.answer,language,text)){report('rejected');return;}
    report('online',draft.model,draft.usage);
    return {answer:draft.answer,model:draft.model,current:()=>expected===revision&&sequence===Number(id)&&current()};
  }catch{report('unavailable');return;}
  finally{
    lease.signal.removeEventListener('abort',invalidated);
    signal.removeEventListener('abort',cancel);
    if(live===lease)live=undefined;
  }
}
