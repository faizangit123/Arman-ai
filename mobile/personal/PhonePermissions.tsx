import React,{useEffect,useState} from 'react';
import {AppState,Linking,PermissionsAndroid,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {d} from './Dashboard';

const capabilities=[
  {title:'Calendar',permission:PermissionsAndroid.PERMISSIONS.READ_CALENDAR,detail:'Read your schedule and prepare meeting briefs.'},
  {title:'Contacts',permission:PermissionsAndroid.PERMISSIONS.READ_CONTACTS,detail:'Match names for calls and reviewed messages.'},
  {title:'Microphone',permission:PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,detail:'Hear you during a voice conversation.'},
] as const;
export function PhonePermissions(){
  const [states,setStates]=useState<boolean[]>([]),[issue,setIssue]=useState(''),[busy,setBusy]=useState(false),[revision,refresh]=useState(0);
  useEffect(()=>{
    let live=true;
    const load=()=>Promise.all(capabilities.map(c=>PermissionsAndroid.check(c.permission))).then(result=>{if(live)setStates(result);})
      .catch(()=>{if(live)setIssue('Android could not report phone permissions.');});
    void load();
    const sub=AppState.addEventListener('change',value=>{if(value==='active')void load();});
    return ()=>{live=false;sub.remove();};
  },[revision]);
  async function change(i:number){
    setBusy(true);setIssue('');
    try{
      if(states[i])await Linking.openSettings();
      else{
        const result=await PermissionsAndroid.request(capabilities[i].permission);
        if(result===PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN)await Linking.openSettings();
        else if(result!==PermissionsAndroid.RESULTS.GRANTED)setIssue(capabilities[i].title+' access is still off.');
      }
    }catch{setIssue('Android could not open the requested permission.');}
    finally{setBusy(false);refresh(n=>n+1);}
  }
  return <><Text style={d.subtitle}>Choose which phone features Arman can use.</Text>
    {!!issue&&<Text accessibilityLiveRegion="polite" style={d.subtitle}>{issue}</Text>}
    {capabilities.map((c,i)=><View key={c.title} style={{gap:6,paddingVertical:6}}><Text style={d.label}>{c.title}</Text><Text style={d.subtitle}>{c.detail}</Text>
      <Action title={states[i]===undefined?'Checking '+c.title.toLowerCase()+' access…':states[i]?c.title+' allowed · Manage':'Allow '+c.title.toLowerCase()} disabled={busy||states[i]===undefined} onPress={()=>void change(i)}/></View>)}
  </>;
}
