import React from 'react';
import {Text,View} from 'react-native';
import type {NotificationRequest} from 'expo-notifications';
import {editableReminder} from './reminderEdit';
import {Action} from './AssistantUI';
import {d} from './Dashboard';

function occurrence(item:NotificationRequest,now:Date){
  const trigger=item.trigger as {type?:string;value?:number;hour?:number;minute?:number;weekday?:number}|null;
  const data=item.content.data;
  const hour=data?.hour??trigger?.hour,minute=data?.minute??trigger?.minute,weekday=data?.weekday??trigger?.weekday;
  if(typeof hour==='number'&&typeof minute==='number'){
    const next=new Date(now);
    if(typeof weekday==='number')next.setDate(next.getDate()+(weekday-1-next.getDay()+7)%7);
    next.setHours(hour,minute,0,0);
    if(+next<=+now)next.setDate(next.getDate()+(typeof weekday==='number'?7:1));
    return {at:+next,frequency:typeof weekday==='number'?'Weekly':'Daily'};
  }
  const date=data?.at??(trigger?.type==='date'?trigger.value:undefined);
  return {at:typeof date==='number'?date:Infinity,frequency:'One time'};
}

export function ReminderList({items,busy,cancel,edit}:{edit?:(item:NotificationRequest)=>void;items:NotificationRequest[];busy:boolean;cancel:(id:string,label:string)=>void}){
  const now=new Date();
  const rows=items.map(item=>({item,...occurrence(item,now)})).sort((a,b)=>a.at-b.at);
  return <>{rows.map(({item,at,frequency})=>{
    const label=item.content.body||'Reminder';
    return <View key={item.identifier} style={{gap:5,paddingVertical:8}}>
      <Text style={d.label}>{label}</Text><Text style={d.muted}>{Number.isFinite(at)?frequency+' · '+new Date(at).toLocaleString():'Scheduled by Android'}</Text>
      {!!edit&&!!editableReminder(item)&&<Action title={'Change time · '+label} disabled={busy} onPress={()=>edit(item)}/>}
      <Action title={'Cancel reminder · '+label} disabled={busy} onPress={()=>cancel(item.identifier,label)}/>
    </View>;
  })}</>;
}
