import {Alert,AppState,NativeModules} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {automaticMode,freeMode,keySlot,proposeOnline,validProviderKey,type OnlineInput,type RouteState} from './freeOnline';
import {approvedPublicProse} from '../onDevice';

let live:AbortController|undefined;
let sequence=0,revision=0;
let last:{state:RouteState;model?:string}|undefined;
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
  const cancel=()=>lease.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const valid=()=>current()&&live===lease&&!lease.signal.aborted;
  const report=(state:RouteState,model?:string)=>{if(valid())last={state,model};};
  try{
    const mode=await SecureStore.getItemAsync('inference.mode');
    if((mode!==freeMode&&mode!==automaticMode)||!valid())return;
    const port=NativeModules.ArmanOnDevice;
    if(!port?.freeGeneration||!port?.cancelGeneration){report('unavailable');return;}
    const draft=await proposeOnline({...input,signal:lease.signal,current:valid},{
      status:report,
      consent:mode===automaticMode?async()=>valid():disclosure,
      complete:async(body,child)=>{
        if(!valid()||child.aborted)return {code:0};
        const key=await SecureStore.getItemAsync(keySlot);
        if(!key||!validProviderKey(key))return {code:401};
        if(await SecureStore.getItemAsync('inference.mode')!==mode||!valid()||child.aborted)return {code:0};
        const stop=()=>port.cancelGeneration(id);
        child.addEventListener('abort',stop,{once:true});
        try{return await port.freeGeneration(id,key,body);}
        finally{child.removeEventListener('abort',stop);}
      },
    });
    if(!valid()||!draft)return;
    if(!approvedPublicProse(draft.answer,language,text)){report('rejected');return;}
    report('online',draft.model);
    return {answer:draft.answer,model:draft.model,current:()=>expected===revision&&sequence===Number(id)&&current()};
  }catch{report('unavailable');return;}
  finally{
    signal.removeEventListener('abort',cancel);
    if(live===lease)live=undefined;
  }
}
