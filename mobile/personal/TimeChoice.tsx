import React,{useRef,useState} from 'react';
import {NativeModules,Text} from 'react-native';
import {Action} from './AssistantUI';
import {CalendarDays} from './icons';
import {design} from './design';

export function TimeChoice({label,value,choose,disabled=false}:{label:string;value?:number;choose:(time:number)=>void;disabled?:boolean}){
  const locked=useRef(false),[picking,setPicking]=useState(false),[issue,setIssue]=useState('');
  async function pick(){
    if(locked.current)return;
    locked.current=true;setPicking(true);setIssue('');
    try{
      const now=Date.now();
      const time:number|null=await NativeModules.ArmanApps.chooseLocalTime(value&&value>now?value:now+3600000);
      if(time===null)return;
      if(!Number.isFinite(time)||time<=Date.now()){setIssue('Choose a time in the future.');return;}
      choose(time);
    }catch(error){setIssue(error instanceof Error?error.message:'Could not open the Android date picker.');}
    finally{locked.current=false;setPicking(false);}
  }
  return <><Action icon={CalendarDays} title={label} detail={value?new Date(value).toLocaleString():undefined}
    disabled={disabled||picking} onPress={()=>void pick()}/>
    {!!issue&&<Text accessibilityLiveRegion="polite" style={{color:design.color.warning}}>{issue}</Text>}</>;
}
