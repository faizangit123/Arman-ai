import {useAssistantWindow} from './useAssistantWindow';
import {VoiceArt} from './VoiceArt';
import React,{useEffect,useRef,useState} from 'react';
import {AppState,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import {design} from './design';
import {changeRoutine,proposeRoutine,retimeRoutine,routines,routineTime,runRoutine,scope} from './routines';
import {recurringRequest} from './routineTime';

type Rows=Awaited<ReturnType<typeof routines>>;
export function RoutineList({close,openGoal,initial}:{close:()=>void;openGoal:(id:string)=>void;initial?:number}){
  const {width,height,fontScale}=useAssistantWindow();
  const wide=Math.min(width,760)>=680*Math.max(1,fontScale);
  const compact=height<490;
  const mounted=useRef(false),working=useRef(false),visible=useRef<Rows[number]|undefined>(undefined);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const [rows,setRows]=useState<Rows>([]),[input,type]=useState(''),[busy,lock]=useState(false),[message,report]=useState('');
  const [selected,select]=useState<number|undefined>(initial);
  const [editTime,edit]=useState(false),[time,setTime]=useState('');
  useEffect(()=>{let live=true;void routines().then(s=>{if(live)setRows(s);}).catch(()=>{if(live)report('Could not load scheduled briefings.');});return ()=>{live=false;};},[]);
  async function act(action:()=>Promise<string>){
    if(working.current)return;working.current=true;lock(true);report('');
    try{report(await action());}catch(e){report(e instanceof Error?e.message:'Could not update the briefing.');}
    finally{try{setRows(await routines());}catch{report('Could not refresh the stored schedules.');}finally{working.current=false;lock(false);}}
  }
  const chosen=rows.find(r=>r.id===selected);
  visible.current=chosen;
  const review=(row:Rows[number])=>({row,active:()=>mounted.current&&visible.current===row&&AppState.currentState==='active'});
  return <Sheet fullHeight title={chosen?'Briefing schedule':'Scheduled briefings'} close={()=>{visible.current=undefined;if(!chosen)return close();select(undefined);edit(false);report('');}}>
    {!chosen&&!compact&&<VoiceArt size={width<360?88:116} phase={busy?'Working':'Paused'}/>}
    {chosen?<View style={{flexDirection:wide?'row':'column',gap:16}}><View style={[s.column,wide&&s.pane]}><Text accessibilityRole="header" style={s.title}>{chosen.request}</Text><Text style={s.accent}>{routineTime(chosen)} · {chosen.state}</Text>
      <Text selectable style={s.text}>{scope(chosen)}</Text>
      {chosen.state==='on'&&<Text style={s.text}>Next eligible run · {new Date(chosen.due).toLocaleString()}</Text>}
      {!!chosen.outcome&&<Text selectable style={s.text}>Last result · {chosen.outcome}</Text>}
      </View><View style={[s.column,wide&&s.pane]}>
      {editTime?<View style={{gap:8}}>
        <TextInput editable={!busy} accessibilityLabel="New briefing schedule" placeholder="Weekdays at 8:30 am" placeholderTextColor={design.color.secondary} value={time} onChangeText={setTime} style={s.input}/>
        <Action title="Save new time" disabled={busy||!time.trim()} onPress={()=>void act(async()=>{const result=await retimeRoutine(review(chosen),time);edit(false);return routineTime(result)+' · '+result.state;})}/>
        <Action disabled={busy} title="Cancel time change" onPress={()=>edit(false)}/>
      </View>:<Action disabled={busy} title="Change briefing time" onPress={()=>{setTime(routineTime(chosen));edit(true);}}/>}
      {chosen.lastGoal&&<Action disabled={busy} title="Open last result" onPress={()=>openGoal(chosen.lastGoal!)}/>}
      {chosen.state==='on'?<><Action title="Run today's briefing" disabled={busy} onPress={()=>void act(async()=>{
        const goal=await runRoutine(review(chosen));if(goal)openGoal(goal.id);return goal?'':'Result unavailable';
      })}/><Action title="Pause routine" disabled={busy} onPress={()=>void act(async()=>(await changeRoutine(review(chosen),'pause'))?.state??'Removed')}/></>:
      <><Action primary title="Enable this schedule" disabled={busy} onPress={()=>void act(async()=>(await changeRoutine(review(chosen),'enable'))?.state??'Removed')}/>
      <Action title="Remove schedule" disabled={busy} onPress={()=>void act(async()=>(await changeRoutine(review(chosen),'remove'))?.state??'Removed')}/></>}
    </View></View>:<><Text style={s.text}>Choose the time, what Arman should check and whether to save the result. Android may delay a run while the phone is idle.</Text>
      <TextInput accessibilityLabel="Recurring briefing request" placeholder="Every weekday at 8 am check my schedule and save the summary" placeholderTextColor={design.color.secondary}
        value={input} onChangeText={type} editable={!busy} multiline maxLength={680} style={s.input}/>
      <Action primary title={busy?'Preparing…':'Review schedule'} disabled={busy||!input.trim()} onPress={()=>void act(async()=>{
        const spec=recurringRequest(input);if(!spec)throw Error('Include daily or weekdays, a time and what to check.');
        const row=await proposeRoutine(spec);select(row.id);type('');return '';
      })}/>
      {rows.map(row=><Action key={row.id} title={row.request} detail={routineTime(row)+' · '+row.state} disabled={busy} onPress={()=>{select(row.id);report('');}}/>)}</>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={s.text}>{message}</Text>}
  </Sheet>;
}
const s=StyleSheet.create({column:{gap:12},pane:{flex:1,minWidth:0},title:{fontSize:24,fontWeight:'600',color:design.color.text},accent:{color:design.color.success,fontSize:16},text:{color:design.color.secondary,fontSize:16,lineHeight:23},input:{color:design.color.text,backgroundColor:design.color.surface,borderRadius:16,minHeight:96,padding:16,fontSize:17,textAlignVertical:'top'}});
