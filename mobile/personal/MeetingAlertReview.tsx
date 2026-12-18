import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {design} from './design';
import {type MeetingBatch,type MeetingEdit,occurrenceKey} from './meetingAlerts';

type Props={batch:MeetingBatch;editable:boolean;edit:(change:MeetingEdit)=>Promise<unknown>;confirm:()=>Promise<unknown>;map:(place:string)=>Promise<string>};
export function MeetingAlertReview({batch,editable,edit,confirm,map}:Props){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const selected=batch.rows.filter(r=>r.selected&&r.status==='pending').length;
  async function apply(fn:()=>Promise<unknown>){
    if(busy)return;setBusy(true);setMessage('');
    try{const result=await fn();if(typeof result==='string')setMessage(result);}
    catch(e){setMessage(e instanceof Error?e.message:'Could not update these reminders.');}finally{setBusy(false);}
  }
  return <View style={s.panel}>
    <Text accessibilityRole="header" style={s.title}>Meeting reminders</Text>
    <Text style={s.text}>{editable?'Choose the meetings and how much notice you need.':batch.minutes+' minutes before the selected meetings.'}</Text>
    {editable&&<View style={s.times}>{[...new Set([5,10,15,30,60,batch.minutes])].sort((a,b)=>a-b).map(minutes=>
      <Pressable key={minutes} accessibilityRole="radio" accessibilityState={{checked:minutes===batch.minutes,disabled:busy}}
        disabled={busy} onPress={()=>void apply(()=>edit({kind:'lead',minutes}))} style={[s.time,minutes===batch.minutes&&s.selected]}>
        <Text style={s.label}>{minutes} min</Text></Pressable>)}</View>}
    {batch.rows.map((row,index)=><View key={occurrenceKey(row.event)} style={s.entry}>
      <Text style={s.clock}>{new Date(row.event.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</Text>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:row.selected,disabled:busy||!editable}}
        disabled={busy||!editable} onPress={()=>void apply(()=>edit({kind:row.selected?'skip':'include',index}))} style={s.row}>
        <Text style={[s.mark,row.selected&&s.on]}>{row.selected?'✓':'○'}</Text><View style={s.info}><Text style={s.label}>{row.event.title}</Text>
        <Text style={s.text}>{row.detail??(row.selected?'Reminder at '+new Date(row.event.start-batch.minutes*60000).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):'Excluded')}</Text></View>
      </Pressable>
      {!!row.event.place&&<Action title={'Open place in Maps · '+row.event.place} disabled={busy} onPress={()=>void apply(()=>map(row.event.place))}/>}
    </View>)}
    {!!batch.overflow&&<Text style={s.text}>{batch.overflow} additional meetings are outside this batch.</Text>}
    {editable&&<Action primary title={'Confirm '+selected+' meeting reminder'+(selected===1?'':'s')} disabled={busy||!selected} onPress={()=>void apply(confirm)}/>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={s.text}>{message}</Text>}
  </View>;
}
const c=design.color;
const s=StyleSheet.create({panel:{gap:12,paddingVertical:12},title:{fontSize:23,fontWeight:'600',color:c.text},text:{color:c.secondary,fontSize:15,lineHeight:21},
  times:{flexDirection:'row',flexWrap:'wrap',gap:6},time:{backgroundColor:c.surface,minHeight:48,minWidth:48,paddingHorizontal:10,borderRadius:16,justifyContent:'center'},selected:{backgroundColor:c.raised,borderColor:c.accent,borderWidth:1},
  entry:{gap:5,borderLeftWidth:2,borderColor:c.accent,paddingLeft:12},clock:{color:c.success,fontWeight:'600'},row:{minHeight:50,flexDirection:'row',gap:10,alignItems:'center'},info:{flex:1},label:{color:c.text,fontSize:16,fontWeight:'600'},mark:{color:c.secondary,fontSize:24},on:{color:c.success}});
