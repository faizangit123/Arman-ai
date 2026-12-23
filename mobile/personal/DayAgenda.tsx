import React,{useCallback,useEffect,useState} from 'react';
import {AppState,Linking,NativeModules,PermissionsAndroid,Pressable,StyleSheet,Text,View} from 'react-native';
import * as Notifications from 'expo-notifications';
import {Bell,CalendarDays,MapPin} from './icons';
import {Action,Sheet} from './AssistantUI';
import {design} from './design';
import {d} from './Dashboard';
import {meetingList} from './checklists';

export type Appointment={id:string;start:number;end:number;allDay:boolean;title:string;place:string;source:string};
type Entry={key:string;at:number;label:string;time:string;detail:string;place?:string;meeting?:Appointment};
const clock=(at:number)=>new Date(at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
function bounds(offset:number){
  const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()+offset);
  const end=new Date(date);end.setDate(end.getDate()+1);
  return {start:+date,end:+end};
}
export async function appointments(offset:number){
  const {start,end}=bounds(offset);
  const items:Appointment[]=await NativeModules.ArmanApps.dayAgenda(start,end);
  return items.sort((a,b)=>Number(b.allDay)-Number(a.allDay)||a.start-b.start);
}
export function describeAppointments(items:Appointment[],offset:number){
  const day=offset?'tomorrow':'today';
  if(!items.length)return 'Your visible calendars have no events '+day+'.';
  return 'On your calendar '+day+':\n'+items.slice(0,40).map((i,n)=>(n+1)+'. '+(i.allDay?'All day':clock(i.start))+' · '+i.title+(i.place?' · '+i.place:'')).join('\n')+(items.length>40?'\nOpen My day for the remaining events.':'');
}
function reminderEntry(item:Notifications.NotificationRequest,start:number,end:number):Entry|null{
  // New schedules retain their civil time. Earlier Android releases also expose native date/daily/weekly triggers.
  const trigger=item.trigger as unknown as {type?:string;value?:number;hour?:number;minute?:number;weekday?:number}|null;
  const spec=item.content.data;
  const hour=spec?.hour??trigger?.hour,minute=spec?.minute??trigger?.minute,weekday=spec?.weekday??trigger?.weekday;
  let at=spec?.at??(trigger?.type==='date'?trigger.value:undefined);
  if(typeof hour==='number' && typeof minute==='number'){
    const due=new Date(start);
    if(typeof weekday==='number' && weekday!==due.getDay()+1)return null;
    due.setHours(hour,minute,0,0);at=+due;
    if(+due<Date.now())return null;
  }
  if(typeof at!=='number'||at<start||at>=end)return null;
  return {key:'reminder-'+item.identifier,at,time:clock(at),label:item.content.body||'Reminder',detail:'Arman reminder'};
}
export function DayAgenda({close,brief,meeting,prepare,reminders,create,openList,meetingAlerts}:{close:()=>void;brief:()=>void;meeting:()=>void;prepare:(item:Appointment)=>void;reminders:()=>void;create:()=>void;openList:(id:number)=>void;meetingAlerts:(offset:number,start:number)=>void}){
  const [loadedDay,setLoadedDay]=useState<number>();
  const [offset,selectDay]=useState(0),[revision,reload]=useState(0),[limit,setLimit]=useState(24);
  const [items,setItems]=useState<Entry[]>([]),[pending,setPending]=useState(true);
  const [calendarIssue,setCalendarIssue]=useState(''),[alertIssue,setAlertIssue]=useState(''),[denied,setDenied]=useState(false);
  const [selected,inspect]=useState<Entry|null>(null),[mapError,setMapError]=useState('');
  const refresh=useCallback(()=>reload(n=>n+1),[]);
  useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s==='active')refresh();});return ()=>sub.remove();},[refresh]);
  useEffect(()=>{
    let active=true;setPending(true);inspect(null);setMapError('');setLimit(24);
    const {start,end}=bounds(offset);
    const readCalendar=async()=>{
      if(!await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALENDAR))return null;
      return appointments(offset);
    };
    void Promise.allSettled([readCalendar(),Notifications.getAllScheduledNotificationsAsync()]).then(([cal,alerts])=>{
      if(!active)return;
      const entries:Entry[]=[];
      setDenied(cal.status==='fulfilled' && cal.value===null);
      setCalendarIssue(cal.status==='rejected'?'Calendar could not be read.':cal.value===null?'Calendar access is off.':'');
      if(cal.status==='fulfilled')for(const item of cal.value??[])entries.push({
        key:item.id+'-'+item.start,at:item.allDay?start-1:item.start,label:item.title,time:item.allDay?'All day':clock(item.start),
        detail:[item.source,item.allDay?'All day':clock(item.start)+' – '+clock(item.end)].filter(Boolean).join(' · '),place:item.place,meeting:item});
      setAlertIssue(alerts.status==='rejected'?'Scheduled reminders could not be read.':'');
      if(alerts.status==='fulfilled')for(const item of alerts.value){const entry=reminderEntry(item,start,end);if(entry)entries.push(entry);}
      setLoadedDay(start);setItems(entries.sort((a,b)=>a.at-b.at));setPending(false);
    });
    return ()=>{active=false;};
  },[offset,revision]);
  async function enable(){
    try{
      const response=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CALENDAR);
      if(response===PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN)await Linking.openSettings();
      refresh();
    }catch{setCalendarIssue('Android could not open calendar access.');}
  }
  return <Sheet fullHeight title={selected?'Schedule detail':'My day'} close={selected?()=>inspect(null):close}>
    {selected?<><Text style={d.title}>{selected.label}</Text><Text style={d.subtitle}>{selected.detail}</Text>
      {selected.meeting&&!selected.meeting.allDay&&selected.meeting.start>Date.now()&&<Action primary title="Prepare this meeting" onPress={()=>prepare(selected.meeting!)}/>}
      {selected.meeting&&<Action title="Meeting checklist" onPress={()=>void meetingList(selected.meeting!).then(openList).catch(()=>setMapError('Could not open the checklist for this calendar event.'))}/>}
      {!!selected.place&&<><Text selectable style={d.label}>{selected.place}</Text><Action title="Open directions" onPress={()=>void Linking.openURL('geo:0,0?q='+encodeURIComponent(selected.place!)).catch(()=>setMapError('No maps app could open this location.'))}/></>}
      {!!mapError&&<Text style={d.subtitle}>{mapError}</Text>}<Action title="Back to my day" onPress={()=>inspect(null)}/></>:<>
      <View style={s.days}>{['Today','Tomorrow'].map((label,i)=><Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:i===offset}} onPress={()=>selectDay(i)} style={[s.day,i===offset&&s.selected]}><Text style={d.label}>{label}</Text></Pressable>)}</View>
      <Text style={d.section}>{new Date(bounds(offset).start).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</Text>
      {pending?<Text style={d.subtitle}>Reading your schedule…</Text>:<>
        {!!calendarIssue&&<><Text style={d.subtitle}>{calendarIssue}</Text><Action title={denied?'Allow calendar access':'Retry calendar'} onPress={denied?()=>void enable():refresh}/></>}
        {!!alertIssue&&<Action title={alertIssue+' Retry'} onPress={refresh}/>}
        {!items.length&&<Text style={d.subtitle}>{calendarIssue||alertIssue?'No entries from the available sources.':'Nothing scheduled for this day.'}</Text>}
        {items.slice(0,limit).map(row=>{const Icon=row.key.startsWith('reminder-')?Bell:CalendarDays;return <Pressable key={row.key} accessibilityRole="button" onPress={()=>{setMapError('');inspect(row);}} style={s.entry}>
          <Icon size={20} color={design.color.accent}/><View style={{flex:1}}><Text style={d.muted}>{row.time}</Text><Text style={d.label}>{row.label}</Text></View>{!!row.place&&<MapPin size={16} color={design.color.secondary}/>}</Pressable>;})}
        {items.length>limit&&<Action title="Show more entries" onPress={()=>setLimit(n=>n+24)}/>}
      </>}
      <Action primary icon={CalendarDays} title="New calendar event" onPress={create}/><Action icon={CalendarDays} title="Prepare my briefing" onPress={brief}/><Action title="Next meeting" onPress={meeting}/><Action title="Manage reminders" onPress={reminders}/>
      {!pending&&loadedDay!==undefined&&loadedDay===bounds(offset).start&&!!items.some(e=>e.meeting&&!e.meeting.allDay&&e.meeting.start>Date.now())&&<Action icon={Bell} title="Set reminders for these meetings" onPress={()=>meetingAlerts(offset,loadedDay)}/>}
    </>}
  </Sheet>;
}
const s=StyleSheet.create({days:{flexDirection:'row',gap:8},day:{flex:1,minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:18,backgroundColor:design.color.surface},selected:{backgroundColor:design.color.raised,borderColor:design.color.accent,borderWidth:1},entry:{minHeight:64,padding:14,flexDirection:'row',alignItems:'center',gap:15,backgroundColor:design.color.raised,borderRadius:16}});
