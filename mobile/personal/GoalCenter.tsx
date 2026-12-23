import {VoiceArt} from './VoiceArt';
import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import {TimeChoice} from './TimeChoice';
import {MeetingAlertReview} from './MeetingAlertReview';
import type {MeetingEdit} from './meetingAlerts';
import {describeInstruction} from './actionProgram';
import {design} from './design';
import {taskLabel,canControl,readOnlyGoal} from './taskControl';
import {canNarrow,taskOnHold,labels,stateOf,type Goal,type GoalPerson} from './goalPlan';
const c=design.color;
export type BriefChannel='email'|'sms'|'whatsapp';
type Props={goals:Goal[];id?:string;close:()=>void;select:(id:string|undefined)=>void;draft:(g:Goal,channel:BriefChannel,to:string)=>void;search:(g:Goal,name:string)=>Promise<void>;call:(person:GoalPerson)=>void;
  meetingEdit:(id:string,change:MeetingEdit)=>Promise<unknown>;meetingConfirm:(id:string)=>Promise<void>;meetingMap:(place:string)=>Promise<string>;
  programReview:(g:Goal)=>void;
  action:(g:Goal,op:'pause'|'resume'|'prioritize'|'normal'|'limit'|'unlimit'|'approve'|'cancel'|'retry'|'calendar'|'contacts'|'notifications'|'connections'|'time'|'book'|'narrow'|'refreshMeetings',at?:number)=>Promise<void>};
const status={done:'Verified',blocked:'Needs attention',review:'Needs you',running:'Working',queued:'Waiting',skipped:'Skipped'};
export function GoalProgress({goal,open}:{goal:Goal;open:()=>void}){
  const current=goal.nodes.find(n=>n.state==='running');
  const stages=goal.program?.steps??goal.nodes;
  return <Pressable accessibilityRole="button" accessibilityLabel="Open current goal progress" onPress={open} style={[s.row,{flexDirection:'column',gap:9}]}>
    <View style={{alignSelf:'stretch',flexDirection:'row',gap:4}}>{stages.map((n,i)=><View key={i} style={{height:4,flex:1,borderRadius:3,backgroundColor:n.state==='done'?c.success:n.state==='running'?c.accent:['failed','blocked'].includes(n.state)?c.warning:c.raised}}/>)}</View>
    <Text accessibilityLiveRegion="polite" style={s.label}>{current?labels[current.tool]:stateOf(goal)}</Text>
    <Text style={s.copy}>{stages.filter(n=>n.state==='done').length} of {stages.length} steps verified · Task detail</Text>
  </Pressable>;
}
export function GoalCenter({goals,id,select,close,action,draft,search,call,meetingEdit,meetingConfirm,meetingMap,programReview}:Props){
  const g=goals.find(r=>r.id===id);
  const [expanded,expand]=useState(''),[error,issue]=useState(''),[pending,setPending]=useState(false);
  const [sharing,share]=useState(false),[recipient,address]=useState(''),[channel,setChannel]=useState<BriefChannel>('email');
  const [contactName,typeName]=useState('');
  async function act(op:Parameters<Props['action']>[1],at?:number){
    if(!g||(pending&&op!=='cancel'))return;setPending(true);issue('');
    try{await action(g,op,at);}catch(e){issue(e instanceof Error?e.message:'Could not update this goal.');}finally{setPending(false);}
  }
  const [,tick]=useState(0);
  React.useEffect(()=>{
    const future=goals.flatMap(row=>row.deadline&&!row.paused&&!row.cancelled?[row.deadline]:[]).filter(t=>t>Date.now());
    if(!future.length)return;
    const timer=setTimeout(()=>tick(v=>v+1),Math.max(1,Math.min(...future)-Date.now()+10));
    return ()=>clearTimeout(timer);
  });
  const stages=g?.program?.steps??g?.nodes??[];
  const completed=stages.filter(n=>n.state==='done').length;
  const reminder=g?.nodes.find(n=>n.tool==='remind'&&n.state==='review');
  return <Sheet fullHeight title={g?'Task detail':'Your goals'} close={g?()=>{expand('');issue('');select(undefined);}:close}>
    {g&&<VoiceArt size={154} phase={stateOf(g)==='Completed'&&!g.program?.delivery&&!g.draft?'Complete':g.cancelled||taskOnHold(g)||g.nodes.some(n=>n.state==='review'||n.state==='blocked')?'Paused':g.nodes.some(n=>n.state==='running')?'Executing':'Working'} progress={completed/Math.max(1,stages.length)}/>}
    {!g?<>{!goals.length&&<Text style={s.copy}>Ask Arman to prepare your day or combine your calendar and unfinished work in a briefing.</Text>}
      {!!goals.length&&<Text style={s.copy}>Say “status of task two”, “prioritize task two” or “cancel task two”. Use the number shown on your task.</Text>}
      {goals.map(row=><Action key={row.id} title={taskLabel(row)+' · '+row.request} detail={stateOf(row)+' · '+new Date(row.created).toLocaleDateString()} onPress={()=>select(row.id)}/>)}</>:
    <><Text style={s.kicker}>{taskLabel(g)} · {stateOf(g)}</Text><Text style={s.title}>{g.request}</Text><Text style={s.copy}>{g.origin} · {completed} of {stages.length} steps finished</Text>
      {g.reviewedPlan&&readOnlyGoal(g)&&!g.cancelled&&!stateOf(g).startsWith('Completed')&&<>
        {taskOnHold(g)?
          <Action primary title="Resume task" detail={g.deadline&&g.deadline<=Date.now()?'Continue without the expired time limit':'Keep completed steps and retry unfinished reads'} disabled={pending} onPress={()=>void act('resume')}/>:
          <Action title="Pause task" detail="Discard any read in progress and keep completed steps" disabled={pending} onPress={()=>void act('pause')}/>}
        <Action title={g.priority==='high'?'Restore normal priority':'Give high priority'} detail="Applies to the next group of queued reads" disabled={pending} onPress={()=>void act(g.priority==='high'?'normal':'prioritize')}/>
        {g.deadline?<Action title="Remove time limit" detail={new Date(g.deadline).toLocaleString()} disabled={pending} onPress={()=>void act('unlimit')}/>:
          !taskOnHold(g)&&<Action title="Set a five-minute limit" detail="Pause unfinished reads when time runs out" disabled={pending} onPress={()=>void act('limit')}/>}
      </>}
      {g.program?.steps.map((step,i)=><View key={i} style={s.row}><View style={[s.dot,{backgroundColor:step.state==='done'?c.success:step.state==='failed'?c.warning:c.accent}]}/>
        <View style={s.info}><Text style={s.label}>{i+1}. {step.label}</Text><Text style={s.copy}>{describeInstruction(step.instruction)}</Text>
        <Text selectable style={s.evidence}>{step.result??step.state}</Text>
        {step.instruction.tool==='review'&&g.program?.delivery&&<Text selectable style={s.copy}>{g.program.delivery.detail}</Text>}
        {step.state==='done'&&step.instruction.tool==='review'&&g.program?.delivery?.state==='review'&&!g.cancelled&&<Action title="Open recipient review" onPress={()=>programReview(g)}/>}</View></View>)}
      {!!g.meetingAlerts?.rows.length&&<MeetingAlertReview batch={g.meetingAlerts} editable={!g.cancelled&&g.nodes.some(n=>n.tool==='meetingAlerts'&&n.state==='review')}
        edit={edit=>meetingEdit(g.id,edit)} confirm={()=>meetingConfirm(g.id)} map={meetingMap}/>}
      {!g.cancelled&&g.meetingAlerts?.rows.some(r=>r.status==='unavailable')&&
        <Action title="Recheck changed meetings" detail="Find replacement times on this day for a fresh review" onPress={()=>void act('refreshMeetings')}/>}
      {g.nodes.filter(n=>n.tool!=='program'||n.state==='blocked').map(n=><Pressable accessibilityRole="button" accessibilityLabel={labels[n.tool]+', '+status[n.state]} accessibilityState={{expanded:expanded===n.tool}}
        key={n.tool} onPress={()=>expand(expanded===n.tool?'':n.tool)} style={s.row}>
        <View style={[s.dot,{backgroundColor:n.state==='done'?c.success:n.state==='blocked'||n.state==='review'?c.warning:c.accent}]}/>
        <View style={s.info}><Text style={s.label}>{labels[n.tool]}</Text><Text style={s.copy}>{g.cancelled&&n.state==='queued'?'Cancelled':taskOnHold(g)&&['running','queued'].includes(n.state)?'On hold':status[n.state]}</Text>
        {g.queries?.some(q=>q.source===n.tool)&&<Text style={s.copy}>Matching {g.queries.find(q=>q.source===n.tool)?.match}</Text>}
        {expanded===n.tool&&<Text selectable style={s.evidence}>{n.text||(n.needs.length?'Depends on '+n.needs.map(k=>labels[k]).join(', '):'Reads the authorized source on this phone.')}</Text>}</View></Pressable>)}
      {!g.cancelled&&!taskOnHold(g)&&g.nodes.some(n=>n.tool==='contacts'&&n.state==='blocked')&&<>
        <TextInput accessibilityLabel="Search name in address book" value={contactName} onChangeText={typeName} maxLength={100} placeholder="Contact name" placeholderTextColor={c.secondary} style={{backgroundColor:c.raised,borderRadius:14,padding:14,color:c.text}}/>
        <Action title="Find this contact" disabled={pending||!contactName.trim()} onPress={async()=>{setPending(true);issue('');try{await search(g,contactName);}catch(e){issue(e instanceof Error?e.message:'Contact search failed.');}finally{setPending(false);}}}/></>}
      {!g.cancelled&&g.people?.map(p=><Action key={p.id+'-'+p.number} title={'Review call to '+p.name} detail={p.number} onPress={()=>call(p)}/>)}
      {g.conflict&&<Text style={s.copy}>Calendar overlap found. Arman added a search for preparation time to this plan.</Text>}
      {canNarrow(g)&&<Action title="Finish with available sources" detail="Skip unavailable sources and rebuild the briefing" disabled={pending} onPress={()=>void act('narrow')}/>}
      {!g.cancelled&&<>{!g.reviewedPlan&&<Action primary title="Start this plan" disabled={pending} onPress={()=>void act('approve')}/>}
        {reminder&&<><Text style={s.label}>{reminder.text}</Text><TimeChoice label="Choose reminder time" value={g.at} disabled={pending} choose={at=>void act('time',at)}/>
        {!!g.at&&<Action primary title="Confirm work reminder" disabled={pending} onPress={()=>void act('approve')}/>}</>}
        {g.nodes.some(n=>n.state==='blocked'&&(n.tool==='agenda'||n.text.startsWith('Allow calendar')))&&<Action title="Check calendar access" disabled={pending} onPress={()=>void act('calendar')}/>}
        {g.nodes.some(n=>n.state==='blocked'&&(n.tool==='remind'||n.tool==='meetingAlerts'&&n.text.startsWith('Allow notifications')))&&<Action title="Check reminder permission" disabled={pending} onPress={()=>void act('notifications')}/>}
        {g.nodes.some(n=>n.state==='blocked'&&n.text.startsWith('Allow contacts'))&&<Action title="Allow contact lookup" onPress={()=>void act('contacts')}/>}
        {g.nodes.some(n=>n.state==='blocked'&&(['alerts','mail','whatsapp'].includes(n.tool)||n.tool==='program'&&/mailbox|notification access|WhatsApp previews/i.test(n.text)))&&<Action title="Manage connections" onPress={()=>void act('connections')}/>}
        {!taskOnHold(g)&&g.nodes.some(n=>n.state==='blocked')&&<Action title="Retry unfinished steps" disabled={pending} onPress={()=>void act('retry')}/>}
        {!canControl(g,'cancel')&&<Action title="Cancel remaining work" onPress={()=>void act('cancel')}/>}</>}
      {!g.cancelled&&!!g.slot&&g.slot>Date.now()&&g.nodes.some(n=>n.tool==='slot'&&n.state==='done')&&<Action primary title="Review preparation time" detail={new Date(g.slot).toLocaleString()+' · 30 min'} onPress={()=>void act('book')}/>}
      {g.draft&&g.nodes.some(n=>n.tool==='draft'&&n.state==='done')&&<Action primary title={'Review '+g.draft.kind+' to '+g.draft.recipient} onPress={()=>draft(g,g.draft!.kind,g.draft!.recipient)}/>}
      {g.nodes.some(n=>n.tool==='brief'&&n.state==='done')&&
        (sharing?<><Text style={s.label}>Draft from this briefing</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          {(['email','sms','whatsapp'] as const).map(kind=><Pressable key={kind} accessibilityRole="radio" accessibilityState={{checked:kind===channel}}
            onPress={()=>setChannel(kind)} style={{padding:12,borderRadius:14,backgroundColor:kind===channel?c.raised:c.surface}}><Text style={s.label}>{kind==='sms'?'SMS':kind==='email'?'Email':'WhatsApp'}</Text></Pressable>)}</View>
          <TextInput accessibilityLabel="Briefing recipient" placeholder="Contact name or address" placeholderTextColor={c.secondary} value={recipient} onChangeText={address} maxLength={150}
            style={{padding:14,borderRadius:16,color:c.text,backgroundColor:c.raised}}/>
          <Action primary title="Review message" disabled={!recipient.trim()} onPress={()=>draft(g,channel,recipient.trim())}/><Action title="Close draft options" onPress={()=>share(false)}/></>:
          <Action title="Draft a message from this briefing" onPress={()=>{address('');share(true);}}/>)}
      {!!error&&<Text accessibilityLiveRegion="polite" style={s.copy}>{error}</Text>}</>}
    </Sheet>;
}
const s=StyleSheet.create({kicker:{color:c.success,fontSize:15,fontWeight:'600'},title:{color:c.text,fontSize:25,lineHeight:32,fontWeight:'600'},copy:{color:c.secondary,fontSize:15,lineHeight:22},label:{color:c.text,fontSize:17,fontWeight:'600'},evidence:{color:c.text,fontSize:16,lineHeight:23,paddingTop:9},row:{backgroundColor:c.surface,borderRadius:18,flexDirection:'row',alignItems:'flex-start',padding:16,gap:13},info:{flex:1,gap:4},dot:{width:9,height:9,borderRadius:6,marginTop:7}});
