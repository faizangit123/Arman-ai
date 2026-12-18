import React,{useEffect,useState} from 'react';
import {AppState,Linking,Platform,PermissionsAndroid,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {design} from './design';
import {d} from './Dashboard';

const capabilities=[
  {title:'Camera',permission:PermissionsAndroid.PERMISSIONS.CAMERA,detail:'Take a photo for review before checking its labels.'},
  ...(Platform.OS==='android'&&Number(Platform.Version)>=33?[
    {title:'Notifications',permission:PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,detail:'Show reminders and updates. This does not grant access to other apps’ messages.'}
  ]:[]),
  {title:'Calendar',permission:PermissionsAndroid.PERMISSIONS.READ_CALENDAR,detail:'Read your schedule and prepare meeting briefs.'},
  {title:'Contacts',permission:PermissionsAndroid.PERMISSIONS.READ_CONTACTS,detail:'Match names for calls and reviewed messages.'},
  {title:'Microphone',permission:PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,detail:'Hear you during a voice conversation.'},
] as const;
export function PhonePermissions(){
  const [states,setStates]=useState<boolean[]>([]),[issue,setIssue]=useState(''),[busy,setBusy]=useState(false),[revision,refresh]=useState(0);
  useEffect(()=>{
    let live=true,request=0;
    const load=()=>{const current=++request;return Promise.all(capabilities.map(c=>PermissionsAndroid.check(c.permission))).then(result=>{if(live&&current===request)setStates(result);})
      .catch(()=>{if(live&&current===request){setStates([]);setIssue('Android could not report phone permissions.');}});};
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
  return <><Text style={d.subtitle}>Choose which phone features Arman can use. You can change access later in Android.</Text>
    {!!issue&&<Text accessibilityLiveRegion="polite" style={d.subtitle}>{issue}</Text>}
    {capabilities.map((c,i)=><View key={c.title} style={{gap:6,padding:14,backgroundColor:design.color.surface,borderRadius:18}}><Text style={d.label}>{c.title}</Text><Text style={d.subtitle}>{c.detail}</Text>
      <Action title={states[i]===undefined?'Checking '+c.title.toLowerCase()+' access…':states[i]?c.title+' allowed · Manage':'Allow '+c.title.toLowerCase()} disabled={busy||states[i]===undefined} onPress={()=>void change(i)}/></View>)}
  </>;
}
