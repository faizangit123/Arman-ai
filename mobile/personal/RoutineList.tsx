import {VoiceArt} from './VoiceArt';
import React,{useEffect,useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import {design} from './design';
import {changeRoutine,proposeRoutine,retimeRoutine,routines,routineTime,runRoutine,scope} from './routines';
import {recurringRequest} from './routineTime';

type Rows=Awaited<ReturnType<typeof routines>>;
export function RoutineList({close,openGoal,initial}:{close:()=>void;openGoal:(id:string)=>void;initial?:number}){
  const [rows,setRows]=useState<Rows>([]),[input,type]=useState(''),[busy,lock]=useState(false),[message,report]=useState('');
  const [selected,select]=useState<number|undefined>(initial);
  const [editTime,edit]=useState(false),[time,setTime]=useState('');
  useEffect(()=>{let live=true;void routines().then(s=>{if(live)setRows(s);}).catch(()=>{if(live)report('Could not load scheduled briefings.');});return ()=>{live=false;};},[]);
  async function act(action:()=>Promise<string>){
    if(busy)return;lock(true);report('');
    try{report(await action());}catch(e){report(e instanceof Error?e.message:'Could not update the briefing.');}
    finally{try{setRows(await routines());}catch{report('Could not refresh the stored schedules.');}finally{lock(false);}}
  }
  const chosen=rows.find(r=>r.id===selected);
  return <Sheet fullHeight title={chosen?'Briefing schedule':'Scheduled briefings'} close={chosen?()=>{select(undefined);edit(false);report('');}:close}>
    {!chosen&&<VoiceArt size={126} phase="Working"/>}
    {chosen?<><Text accessibilityRole="header" style={s.title}>{chosen.request}</Text><Text style={s.accent}>{routineTime(chosen)} · {chosen.state}</Text>
      <Text selectable style={s.text}>{scope(chosen)}</Text>
      {editTime?<View style={{gap:8}}>
        <TextInput accessibilityLabel="New briefing schedule" placeholder="Weekdays at 8:30 am" placeholderTextColor={design.color.secondary} value={time} onChangeText={setTime} style={s.input}/>
        <Action title="Save new time" disabled={busy||!time.trim()} onPress={()=>void act(async()=>{const result=await retimeRoutine(chosen.id,time);edit(false);return result;})}/>
        <Action title="Cancel time change" onPress={()=>edit(false)}/>
      </View>:<Action title="Change briefing time" onPress={()=>{setTime(routineTime(chosen));edit(true);}}/>}
      {chosen.state==='on'&&<Text style={s.text}>Next eligible run · {new Date(chosen.due).toLocaleString()}</Text>}
      {!!chosen.outcome&&<Text selectable style={s.text}>Last result · {chosen.outcome}</Text>}
      {chosen.lastGoal&&<Action title="Open last result" onPress={()=>openGoal(chosen.lastGoal!)}/>}
      {chosen.state==='on'?<><Action title="Run today's briefing" disabled={busy} onPress={()=>void act(async()=>{
        const goal=await runRoutine(chosen.id);if(goal)openGoal(goal.id);return 'Today’s run is recorded.';
      })}/><Action title="Pause routine" disabled={busy} onPress={()=>void act(()=>changeRoutine(chosen.id,'pause'))}/></>:
      <><Action primary title="Enable this schedule" disabled={busy} onPress={()=>void act(()=>changeRoutine(chosen.id,'enable'))}/>
      <Action title="Remove schedule" disabled={busy} onPress={()=>void act(()=>changeRoutine(chosen.id,'remove'))}/></>}
    </>:<><Text style={s.text}>Choose the time, what Arman should check and whether to save the result. Android may delay a run while the phone is idle.</Text>
      <TextInput accessibilityLabel="Recurring briefing request" placeholder="Every weekday at 8 am check my schedule and save the summary" placeholderTextColor={design.color.secondary}
        value={input} onChangeText={type} editable={!busy} multiline maxLength={680} style={s.input}/>
      <Action primary title={busy?'Preparing…':'Review schedule'} disabled={busy||!input.trim()} onPress={()=>void act(async()=>{
        const spec=recurringRequest(input);if(!spec)throw Error('Include daily or weekdays, a time and what to check.');
        const row=await proposeRoutine(spec);select(row.id);type('');return '';
      })}/>
      {rows.map(row=><Action key={row.id} title={row.request} detail={routineTime(row)+' · '+row.state} onPress={()=>{select(row.id);report('');}}/>)}</>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={s.text}>{message}</Text>}
  </Sheet>;
}
const s=StyleSheet.create({title:{fontSize:24,fontWeight:'600',color:design.color.text},accent:{color:design.color.success,fontSize:16},text:{color:design.color.secondary,fontSize:16,lineHeight:23},input:{color:design.color.text,backgroundColor:design.color.surface,borderRadius:16,minHeight:96,padding:16,fontSize:17,textAlignVertical:'top'}});
