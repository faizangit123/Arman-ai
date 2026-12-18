import React,{useEffect,useRef,useState} from 'react';
import {Text,TextInput,View,Pressable} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {Action,Sheet} from './AssistantUI';
import {TimeChoice} from './TimeChoice';
import {CalendarDays} from './icons';
import {design} from './design';
import {d} from './Dashboard';

type Draft={title:string;at?:number;minutes:number};
const key='calendar.manualDraft.v1';
let write=Promise.resolve();
function persist(value:Draft|null){
  write=write.catch(()=>{}).then(()=>value?SecureStore.setItemAsync(key,JSON.stringify(value)):SecureStore.deleteItemAsync(key));
  return write;
}
export function EventComposer({close,review}:{close:()=>void;review:(command:string)=>void}){
  const [draft,setDraft]=useState<Draft>({title:'',minutes:30}),latest=useRef(draft);
  const [ready,setReady]=useState(false),[issue,setIssue]=useState(''),saving=useRef(false);
  useEffect(()=>{
    let live=true;
    void write.catch(()=>{}).then(()=>SecureStore.getItemAsync(key)).then(raw=>{
      if(!live||!raw)return;const old=JSON.parse(raw);
      if(typeof old.title==='string'&&[15,30,45,60,90].includes(old.minutes)){
        latest.current={title:old.title.slice(0,160),minutes:old.minutes,at:Number.isFinite(old.at)?old.at:undefined};setDraft(latest.current);
      }
    }).catch(()=>{if(live)setIssue('Could not restore the event draft.');}).finally(()=>{if(live)setReady(true);});
    return ()=>{live=false;};
  },[]);
  useEffect(()=>{
    if(!ready)return;
    const timer=setTimeout(()=>{if(!saving.current)void persist(latest.current).catch(()=>setIssue('Could not save this draft.'));},350);
    return ()=>clearTimeout(timer);
  },[ready,draft]);
  function change(update:Partial<Draft>){latest.current={...latest.current,...update};setDraft(latest.current);}
  async function finish(submit:boolean){
    if(saving.current)return;
    const at=new Date(draft.at??0);
    if(submit && +at<=Date.now()){setIssue('Choose a future start time.');return;}
    saving.current=true;
    try{
      await persist(draft);
      if(!submit){close();return;}
      const pad=(n:number)=>String(n).padStart(2,'0');
      review('Schedule a meeting called '+draft.title.trim()+' on '+at.getFullYear()+'-'+pad(at.getMonth()+1)+'-'+pad(at.getDate())+' at '+pad(at.getHours())+':'+pad(at.getMinutes())+' for '+draft.minutes+' minutes');
    }catch{setIssue('Could not save this draft on the phone.');saving.current=false;}
  }
  return <Sheet fullHeight title="New event" close={()=>{if(ready)void finish(false);else close();}}>
    <Text style={d.section}>Event name</Text><TextInput accessibilityLabel="Event name" editable={ready} value={draft.title} onChangeText={title=>change({title})} maxLength={160}
      placeholder="What’s on your calendar?" placeholderTextColor={design.color.secondary} style={{minHeight:52,borderRadius:16,padding:14,backgroundColor:design.color.raised,color:design.color.text,fontSize:17}}/>
    <TimeChoice label="Choose start time" value={draft.at} disabled={!ready} choose={at=>change({at})}/>
    <Text style={d.section}>Duration</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[15,30,45,60,90].map(minutes=>
      <Pressable key={minutes} accessibilityRole="radio" accessibilityState={{checked:draft.minutes===minutes}} disabled={!ready}
        onPress={()=>change({minutes})} style={{minHeight:48,paddingHorizontal:13,borderRadius:16,justifyContent:'center',backgroundColor:minutes===draft.minutes?design.color.tint:design.color.raised}}><Text style={d.label}>{minutes} min</Text></Pressable>)}</View>
    {!!issue&&<Text style={d.subtitle} accessibilityLiveRegion="polite">{issue}</Text>}
    <Action primary icon={CalendarDays} title="Review event" disabled={!ready||!draft.title.trim()||!draft.at} onPress={()=>void finish(true)}/>
    <Action title="Discard draft" disabled={!ready} onPress={()=>{saving.current=true;void persist(null).then(close).catch(()=>{saving.current=false;setIssue('Could not discard this draft.');});}}/>
  </Sheet>;
}
export async function clearSubmittedEvent(event:{title:string;start:number;end:number}){
  const raw=await SecureStore.getItemAsync(key);
  if(!raw)return;
  const draft=JSON.parse(raw);
  if(event.title===draft.title?.trim() && event.start===draft.at && event.end-event.start===draft.minutes*60000)await persist(null);
}
