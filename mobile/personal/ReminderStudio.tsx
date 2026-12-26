import React,{useState} from 'react';
import {Pressable,Text,TextInput,View} from 'react-native';
import type {NotificationRequest} from 'expo-notifications';
import {getPresentedNotificationsAsync,addNotificationReceivedListener} from 'expo-notifications';
import {AppState} from 'react-native';
import {presentedAlarms} from './reminderEdit';
import {Action,Sheet} from './AssistantUI';
import {TimeChoice} from './TimeChoice';
import {ReminderList} from './ReminderList';
import {Bell,CalendarDays,MessageCircle} from './icons';
import {design} from './design';
import {d} from './Dashboard';
import type {ReminderSpec} from './phoneAccess';

type Frequency='Once'|'Daily'|'Weekly';
export function ReminderStudio(p:{inspect?:()=>void;items:NotificationRequest[];edit:(item:NotificationRequest)=>void;busy:boolean;close:()=>void;talk:()=>void;save:(spec:ReminderSpec)=>void;cancel:(id:string,label:string)=>void}){
  const [editing,edit]=useState(false),[body,setBody]=useState(''),[at,setAt]=useState<number>(),[frequency,repeat]=useState<Frequency>('Once');
  const [key,setKey]=useState(''),[query,search]=useState('');
  const date=at?new Date(at):undefined;
  const summary=date?(frequency==='Once'?date.toLocaleString():frequency==='Daily'?'Every day at '+date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):'Every '+date.toLocaleDateString(undefined,{weekday:'long'})+' at '+date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})):'';
  function submit(){
    if(!date||!body.trim()||p.busy)return;
    const base={body:body.trim(),key};
    p.save(frequency==='Once'?{...base,at:+date}:{...base,hour:date.getHours(),minute:date.getMinutes(),...(frequency==='Weekly'?{weekday:date.getDay()+1}:{})});
  }
  const field={minHeight:48,padding:14,borderRadius:16,color:design.color.text,backgroundColor:design.color.raised,fontSize:16};
  const [presented,setPresented]=useState<ReturnType<typeof presentedAlarms>>([]);
  React.useEffect(()=>{
    let version=0;
    function refresh(){
      const check=++version;
      setPresented([]);
      if(AppState.currentState!=='active'||editing)return;
      void getPresentedNotificationsAsync().then(items=>{
        if(check===version&&AppState.currentState==='active')setPresented(presentedAlarms(items,p.items));
      }).catch(()=>{});
    }
    const foreground=AppState.addEventListener('change',refresh);
    const posted=addNotificationReceivedListener(refresh);
    refresh();
    return ()=>{version++;foreground.remove();posted.remove();};
  },[p.items,editing]);
  const filtered=p.items.filter(item=>(item.content.body??'').toLowerCase().includes(query.trim().toLowerCase()));
  return <Sheet fullHeight title={editing?'New reminder':'Reminders'} close={()=>editing?edit(false):p.close()}>
    {editing?<><Text style={d.section}>What needs doing?</Text>
      <TextInput accessibilityLabel="Reminder text" placeholder="Remind me to…" placeholderTextColor={design.color.secondary}
        style={[field,{minHeight:85,textAlignVertical:'top'}]} multiline maxLength={4000} value={body} onChangeText={setBody}/>
      <TimeChoice label="Choose date and time" value={at} choose={setAt}/>
      <Text style={d.section}>Repeat</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['Once','Daily','Weekly'] as const).map(value=>
        <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:frequency===value}} onPress={()=>repeat(value)}
          style={{minHeight:48,paddingHorizontal:16,borderRadius:18,justifyContent:'center',backgroundColor:value===frequency?design.color.tint:design.color.raised}}><Text style={d.label}>{value}</Text></Pressable>)}</View>
      {!!summary&&<Text accessibilityLiveRegion="polite" style={d.subtitle}>{summary}</Text>}
      <Action primary icon={Bell} title="Schedule reminder" disabled={p.busy||!date||!body.trim()} onPress={submit}/>
    </>:<>{p.inspect&&<Action title="Check interrupted reminder against Android" disabled={p.busy} onPress={p.inspect}/>}
      <Action primary icon={Bell} title="New reminder" onPress={()=>{if(!key)setKey('studio-'+Date.now());edit(true);}}/>
      <Action icon={MessageCircle} title="Add reminder in conversation" onPress={p.talk}/>
      {presented.map(item=><Text key={item.key} style={{color:design.color.text}} accessibilityLiveRegion="polite">
        {item.replaced?'Earlier reminder':'Reminder'} · {new Date(item.due).toLocaleString()} · Android posted at {new Date(item.posted).toLocaleTimeString()}
      </Text>)}
      <Text style={d.section}>{p.items.length} upcoming</Text>
      {!!p.items.length&&<TextInput accessibilityLabel="Search reminders" value={query} onChangeText={search} placeholderTextColor={design.color.secondary} placeholder="Search reminders" style={field}/>}
      {!filtered.length&&<View style={{alignItems:'center',padding:24,gap:10}}><CalendarDays color={design.color.accent} size={30}/><Text style={d.subtitle}>{query?'No matching reminders.':'Your scheduled reminders will appear here.'}</Text></View>}
      <ReminderList edit={p.edit} items={filtered} busy={p.busy} cancel={p.cancel}/></>}
  </Sheet>;
}
