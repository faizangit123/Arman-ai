import {useEffect,useState,useSyncExternalStore} from 'react';
import {AccessibilityInfo} from 'react-native';
import * as SecureStore from 'expo-secure-store';

const key='appearance.still.v1';
let still=false;
const listeners=new Set<()=>void>();
function subscribe(notify:()=>void){
  listeners.add(notify);
  return ()=>{listeners.delete(notify);};
}
export function useStillPoses(){
  return useSyncExternalStore(subscribe,()=>still);
}
export function restoreStillPoses(value:string|null){
  still=value==='yes';
  listeners.forEach(notify=>notify());
}
export function readStillPoses(){
  return SecureStore.getItemAsync(key).catch(()=>null);
}
export async function saveStillPoses(enabled:boolean){
  const value=enabled?'yes':'no';
  await SecureStore.setItemAsync(key,value);
  restoreStillPoses(value);
}
export function useReducedMotion(){
  const forceStill=useStillPoses();
  const [reduced,setReduced]=useState<boolean|null>(null);
  useEffect(()=>{
    let mounted=true;
    const update=(value:boolean)=>{if(mounted)setReduced(value);};
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',update);
    void AccessibilityInfo.isReduceMotionEnabled().then(update).catch(()=>update(true));
    return ()=>{mounted=false;sub.remove();};
  },[]);
  return forceStill?true:reduced;
}
