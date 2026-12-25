import React,{useEffect,useRef,useState} from 'react';
import {AppState,Linking,NativeModules,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {PhoneTrial} from './PhoneTrialPanel';
import {listeningHistory,requestAudition,discardAudition,reviewAudio,phoneState,choosePhoneModel,setSaver,allowQualification,qualificationEnabled,qualificationStatus} from './onDevice';
import {trialOnly,catalogue,upgrade,model,admissible,headroom,type Mode} from './adaptive';

const native=NativeModules.ArmanOnDevice;
const mb=(v:number)=>Math.ceil(v/1000000)+' MB';
export function PhoneModelPanel(){
  const [info,set]=useState<Awaited<ReturnType<typeof phoneState>>>();
  const [message,tell]=useState(''),[changing,lock]=useState(false);
  const [exercise,selectExercise]=useState<'chat'|'short'|'document'|'dialogue'>('dialogue');
  const [measurements,displayHistory]=useState<Awaited<ReturnType<typeof listeningHistory>>>([]);
  useEffect(()=>{
    let current=true;displayHistory([]);
    if(info?.mode==='auto'&&!info.d.busy)void listeningHistory(info.d,exercise==='dialogue'?'chat':exercise,exercise==='dialogue')
      .then(rows=>{if(current)displayHistory(rows);}).catch(()=>{});
    return ()=>{current=false;};
  },[info,exercise]);
  const [trialActive,setTrialActive]=useState(false);
  const [carrierConsent,allow]=useState<string>(),[remove,confirm]=useState<Mode>();
  const [sources,showSources]=useState(false);
  const mounted=useRef(true);
  const [calibrate,enable]=useState(true),[comparison,display]=useState('');
  useEffect(()=>{
    if(!carrierConsent)return;
    if(!info?.d.metered||upgrade(info.d)?.[6]!==carrierConsent)allow(undefined);
  },[info,carrierConsent]);
  async function refresh(){
    try{
      const [state,enabled,status]=await Promise.all([phoneState(),qualificationEnabled(),qualificationStatus()]);
      if(mounted.current){set(state);enable(enabled);display(status);}
    }
    catch{if(mounted.current)tell('Could not read device limits.');}
  }
  useEffect(()=>{
    mounted.current=true;
    void refresh();
    const sub=AppState.addEventListener('change',state=>{
      if(state==='active')void refresh();
      else if(state==='background'){native.pauseModelDownload();allow(undefined);}
    });
    return ()=>{mounted.current=false;sub.remove();native.pauseModelDownload();};
  },[]);
  useEffect(()=>{
    if(!info?.d.busy&&!changing)return;
    const tick=setInterval(()=>void refresh(),1600);
    return ()=>clearInterval(tick);
  },[info?.d.busy,changing]);
  async function apply(action:()=>Promise<unknown>,report:string){
    if(changing||trialActive)return;
    lock(true);tell('');confirm(undefined);
    try{await action();if(mounted.current)tell(report);}
    catch(e){if(mounted.current)tell(e instanceof Error?e.message:'Model change failed.');}
    finally{if(mounted.current){lock(false);allow(undefined);void refresh();}}
  }
  const choose=(id:Mode)=>void apply(()=>choosePhoneModel(id),'Local preference saved.');
  if(!info)return <Text style={d.muted}>{message||'Checking local models…'}</Text>;
  const {mode,loaded,limits,reason,d:device,saver}=info;
  const disabled=changing||trialActive||device.busy;
  const offer=upgrade(device);
  // A change of candidate, network or app session cannot inherit
  // permission to use mobile data from an earlier transfer.
  const metered=!!offer&&device.metered&&carrierConsent===offer[6];
  const remainingBytes=offer?Math.max(0,offer[5]-device.bytes):0;
  const mark=(id:Mode)=>mode===id?' · Selected':'';
  const selected=loaded?model(loaded)[1]:'Idle';
  return <View style={{gap:10}}>
    <Text style={d.section}>Local model · {selected}</Text>
    <Text style={d.muted}>Mode · {mode==='auto'?'Automatic':model(mode)[1]}{'\n'}Last decision · {info.lastDecision||'None this session'}{'\n'}Last response · {info.lastAnswer||'None this session'}</Text>
    <Text style={d.muted}>{comparison}</Text>
    {!!info.launches.length&&<View style={{gap:5}}>
      <Text style={d.label}>Recent local requests · milliseconds</Text>
      {info.launches.slice(-3).map((row,index)=><Text key={index} style={d.muted}>
        {row.task} · {row.lang} · {row.state} · {row.selected?model(row.selected)[1]:'Selecting'} → {row.serving?model(row.serving)[1]:'Pending'} · {row.outcome}{'\n'}
        {Object.entries(row.times).map(([part,ms])=>part+' '+ms).join(' · ')}
        {row.deadline?' · Deadline reached':''}
        {row.plan&&'\nRead plan · '+row.plan.constraint+' · Format '+row.plan.formatMs+
          (row.plan.firstTokenMs===undefined?'':' · First token '+row.plan.firstTokenMs)+' · Inference '+row.plan.elapsedMs+
          ' · Prompt '+(row.plan.promptMs??'—')+' · Decode '+(row.plan.decodeMs??'—')}
      </Text>)}
      <Text style={d.muted}>Decoder includes validation. Playback timing is separate.</Text>
    </View>}
    {mode==='auto'&&<View style={{gap:6}}>
      {[info.decisionTrace,info.answerTrace].map((trace,i)=>trace&&<Text key={i} style={d.muted}>
        {trace.requested} → {trace.routed} · {trace.lang} · {trace.selected?model(trace.selected)[1]:'Pending'} → {trace.completed?model(trace.completed)[1]:'Incomplete'} · {trace.reason}
      </Text>)}
      {!info.review&&!info.auditionPending&&<View style={{gap:6}}>
        {(['dialogue','short','chat','document'] as const).map(task=><Action key={task} disabled={disabled} primary={task===exercise}
          title={(task==='dialogue'?'Conversation':task==='short'?'Short question':task==='document'?'Long document':'Grounded reply')+(exercise===task?' · Selected':'')} onPress={()=>selectExercise(task)}/>)}
      </View>}
      <Text style={d.muted}>Listening check · {(info.review||info.auditionPending)&&info.dialogueTrial?'Conversation':
        info.review?.uses.find(u=>u.task!=='plan')?.task??(info.auditionPending?info.exercise:exercise)} · One model load and one resident response are required per language and task. For a short question use fewer than 40 characters.</Text>
      {measurements.filter(row=>row.task===(exercise==='dialogue'?'chat':exercise)).map(row=><Text key={row.id+row.lang} style={d.muted}>
        {model(row.id)[1]} · {row.lang} · {row.task} · Load {row.load===undefined?'pending':row.load+' ms'} · Resident {row.resident===undefined?'pending':row.resident+' ms'} · {row.rangedChunks?row.rangedChunks+' captioned segments · ':''}{row.playbackMiB?Math.ceil(row.playbackMiB)+' MiB at playback · ':''}{row.failures?row.failures+' unsuccessful':row.reviewed?'Both reviews recorded':'Review pending'}
      </Text>)}
      <Text style={d.muted}>{((info.auditionPending||info.review)?info.dialogueTrial:exercise==='dialogue')?
        'Optional offline conversation check · Within two minutes, ask a new, nonpersonal question or request practical advice in 40–650 characters. Use different questions for the two checks. Tools and history are off.':
        'Optional offline listening check · Use the microphone in the next two minutes to ask which month has the highest or lowest sales. Test data · April 215, May 398, June 126.'} Only an installed model qualified for planning and replies can participate. Return after playback to review. No recording or transcript is saved.</Text>
      {info.review?<View style={{gap:6}}>
        <Text style={d.label}>{model(info.review.uses[0].id)[1]} · {info.review.uses[0].lang} · {info.review.ms} ms to playback callback</Text>
        <Text style={d.muted}>{info.review.stages.loadState==='load'?'Model load':'Resident model'} · Recognition {info.review.stages.recognition} ms · Decision {info.review.stages.decision} ms · Reply {info.review.stages.generation} ms · Synthesis {info.review.stages.synthesis} ms · Playback complete {info.review.stages.completion} ms after recognition</Text>
        <Text style={d.muted}>Confirm only if the phone spoke once within 3.2 seconds and the captions matched. The answer must sound natural in your language, cover every requested detail and respect your constraints.</Text>
        {[true,false].map(ok=><Action key={String(ok)} title={ok?'I heard and verified this reply':'Incorrect, late or missing audio'} disabled={disabled}
          onPress={()=>void apply(async()=>{if(!await reviewAudio(ok,info.review!.turn))throw Error('Review expired or no matching device profile.');},'Listener review recorded')}/>)}
      </View>:<Action title={info.auditionPending?'Cancel listening check':'Enable one isolated listening check'} disabled={disabled}
        onPress={()=>void apply(async()=>info.auditionPending?discardAudition():requestAudition(exercise==='dialogue'?'chat':exercise,exercise==='dialogue'),info.auditionPending?'Cancelled':'Listening check ready')}/>}
    </View>}
    <Action title={calibrate?'Pause idle comparisons':'Allow idle comparisons while charging'} disabled={changing}
      onPress={()=>void apply(()=>allowQualification(!calibrate),calibrate?'Paused':'Enabled')}/>
    <Text style={d.muted}>{reason}{'\n'}CPU · {device.cores} cores · {Math.floor(headroom(device))} MiB headroom
      {loaded&&limits?' · '+limits.threads+' threads · '+limits.ctx+' context':''}</Text>
    <Text style={d.muted}>All catalogue entries use Apache 2.0. Model details and notices are available from the publishers.</Text>
    <Action title="Model sources and licenses" onPress={()=>showSources(!sources)}/>
    {sources&&catalogue.map(([id,name,repo,revision])=><Action key={id} title={name+' · Hugging Face'}
      onPress={()=>void Linking.openURL('https://huggingface.co/'+repo+'/tree/'+revision).catch(()=>tell('Could not open the model source.'))}/>)}
    <Action title={'Automatic on this phone'+mark('auto')} disabled={disabled} onPress={()=>choose('auto')}/>
    <Action title={'SmolLM2 360M · bundled'+mark('base')} disabled={disabled} onPress={()=>choose('base')}/>
    <Action title={'Model battery saver · '+(saver?'On':'Off')} disabled={disabled}
      onPress={()=>void apply(()=>setSaver(!saver),'Applies at the next local request.')}/>
    {catalogue.slice(1).map(([id,name])=>{
      if(id==='base')return null;
      const installed=device.installed.includes(id);
      const blocked=device.blocked.includes(id);
      if(!installed&&!blocked&&device.partial!==id)return null;
      return <View key={id} style={{gap:6}}>
        {blocked?<Action title={'Clear failed check for '+name} disabled={disabled}
          onPress={()=>void apply(()=>choosePhoneModel(id,'retry'),'Ready for a manual retry.')}/>:
        installed&&trialOnly(id)?<Text style={d.muted}>{name} · Installed for Automatic checks. Each task and language needs measured gains. Voice needs a listening review.</Text>:
        installed&&<Action title={name+mark(id)+(admissible(id,device)?'':' · limited by device conditions')}
          disabled={disabled||!admissible(id,device)} onPress={()=>choose(id)}/>}
        <Action title={remove===id?'Confirm removal of '+name:'Remove '+name} disabled={disabled}
          onPress={()=>remove===id?void apply(()=>choosePhoneModel(id,'remove'),'Removed optional weights.'):confirm(id)}/>
      </View>;
    })}
    <Text style={d.muted}>Downloads require a tap. Automatic uses installed models with qualifying local checks. Chat and voice need their own evidence. Keep SmolLM2 available offline.</Text>
    {offer&&<View style={{gap:6}}>
      <Text style={d.label}>{offer[1]} · {offer[0]==='mid'?'Q8_0':'Q4_K_M'} · Apache 2.0</Text>
      <Text style={d.muted}>{trialOnly(offer[0])?'Experimental model for Automatic checks. Manual activation is unavailable.':'Optional local model trial.'} Benefit unverified. From Hugging Face · {mb(device.bytes)} of {mb(offer[5])}. Keep {mb(remainingBytes+600000000)} free for the remaining transfer and setup. Leaving pauses the download.</Text>
      {device.busy?<Action title="Pause transfer" onPress={()=>native.pauseModelDownload()}/>:
        device.metered&&!metered?<Action title="Allow carrier data once · charges may apply" disabled={disabled} onPress={()=>allow(offer[6])}/>:
        <Action title={(device.bytes?'Resume ':'Download ')+offer[1]+(metered?' · metered allowed':' · unmetered only')}
          disabled={disabled||!admissible(offer[0],device)||device.free<=remainingBytes+600000000}
          onPress={()=>void apply(()=>native.downloadModel(offer[0],metered),trialOnly(offer[0])?'File verified. Use Automatic and run the on-phone comparison.':'File verified. Select it for an offline inference check.')}/>}
    </View>}
    <PhoneTrial disabled={changing||device.busy} active={v=>{setTrialActive(v);if(!v)void refresh();}}/>
    <Action title="Check phone again" disabled={disabled} onPress={()=>void refresh()}/>
    {!!message&&<Text accessibilityLiveRegion="polite" style={d.muted}>{message}</Text>}
  </View>;
}
