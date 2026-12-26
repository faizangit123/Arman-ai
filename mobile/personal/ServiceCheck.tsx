import React,{useEffect,useRef,useState} from 'react';
import {AppState,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {design} from './design';
import {checkService,discardSample,type SampleTicket,lastCheck,lastRoute,type RoutePlayback} from './intelligence/androidOnline';
import {gemma,llama70,type WorkerModel,modelTitle,permittedService,providers,publicChecks,publicCorrections,titles,type Service} from './intelligence/routes';
import type {Language,RouteState} from './intelligence/freeOnline';

export type SpokenSample={route:RoutePlayback;text:string;language:Language;caption:(text:string,range:boolean)=>void};
export type SampleAudio={blocked:boolean;muted:boolean;play:(sample:SpokenSample)=>Promise<void>};
type Observation={heard?:boolean;useful?:boolean;completed?:boolean;model?:string;acceptedMs?:number};
type Result={service:Service;worker?:WorkerModel;message:string;caption?:string;range?:boolean;done?:boolean;initial?:Observation;
  heard?:boolean;useful?:boolean;ticket?:SampleTicket;route?:ReturnType<typeof lastRoute>};
const labels={en:'English',hi:'हिन्दी',mixed:'Hinglish'};
const stage:Record<RouteState,string>={
  consent:'Waiting for approval',declined:'Sharing declined',sending:'Waiting for model output',received:'Reviewing answer',
  online:'Answer accepted',cancelled:'Cancelled',credentials:'Authorization failed',rejected:'Answer withheld',
  unavailable:'Unavailable',cost:'Free access not verified',offline:'Offline',quota:'Rate limited',local:'Kept on phone',
};

// Only the disclosed public question can be submitted. All display
// evidence is transient. A tap is never a quality grade or a TTS receipt.
export function ServiceCheck({audio,mode,saved}:{audio:SampleAudio;mode:string;saved:Record<Service,boolean>}){
  const [language,choose]=useState<Language>('en');
  const [result,setResult]=useState<Result>();
  const owner=useRef<AbortController|null>(null);
  const ticketRef=useRef<SampleTicket|undefined>(undefined);
  const ticket=result?.ticket;
  useEffect(()=>{
    if(!ticket)return;
    const timer=setTimeout(()=>{
      discardSample(ticket);
      setResult(old=>old?.ticket===ticket?{...old,ticket:undefined}:old);
    },Math.max(0,ticket.expires-Date.now()));
    return ()=>clearTimeout(timer);
  },[ticket]);
  function stop(){
    discardSample(ticketRef.current);
    const run=owner.current;
    owner.current=null;
    run?.abort();
    setResult(undefined);
  }
  useEffect(()=>{
    const sub=AppState.addEventListener('change',s=>{if(s!=='active')stop();});
    return ()=>{discardSample(ticketRef.current);sub.remove();const run=owner.current;owner.current=null;run?.abort();};
  },[]);
  async function run(service:Service,follow?:SampleTicket,worker=follow?.worker){
    if(owner.current||audio.blocked||!saved[service]||!permittedService(mode,service))return;
    const job=new AbortController();
    owner.current=job;
    const current=()=>job===owner.current&&!job.signal.aborted&&AppState.currentState==='active';
    let expiry:ReturnType<typeof setTimeout>|undefined;
    // Keep only the first turn's transient observations, never its
    // answer or any permission to ask another question.
    const initial=follow&&result?.ticket===follow?{
      heard:result.heard,useful:result.useful,model:result.route?.model,
      completed:result.route?.stages.completedMs!==undefined,
      acceptedMs:result.route?.stages.attempts[0]?.acceptedMs,
    }:undefined;
    const next:Result={service,worker,message:'Checking free access',initial};
    const update=(patch:Partial<Result>)=>{
      if(!current())return;
      Object.assign(next,patch);
      setResult({...next});
    };
    update({});
    try{
      if(follow){
        // A correction inherits its original expiry even while the
        // approval, transport or voice is pending. Never stop a successor.
        expiry=setTimeout(()=>{
          if(!current())return;
          discardSample(follow);
          update({ticket:undefined,caption:undefined,range:false,done:true,message:'Correction expired · start a new check'});
          owner.current=null;
          job.abort();
        },Math.max(0,follow.expires-Date.now()));
      }
      const reply=await checkService(service,language,job.signal,current,state=>update({message:stage[state],route:lastRoute()}),follow,worker);
      if(!current())return;
      if(!reply?.current()){
        if(follow&&(!next.route||next.route.state==='sending'||next.route.state==='received'||next.route.state==='consent'))
          update({message:'Correction expired or interrupted · start a new check'});
        else if(!next.route)update({message:'No test response · check app availability and permission'});
        return;
      }
      ticketRef.current=reply.ticket;
      update({ticket:reply.ticket});
      if(audio.muted){reply.playback.caption?.(false);update({caption:reply.answer,message:'Accepted · muted'});return;}
      update({message:'Accepted · starting voice'});
      await audio.play({route:reply.playback,language,text:reply.answer,caption:(caption,range)=>{
        if(reply.playback.current())update({caption,range:next.range||range,message:'Playing'});
      }});
      if(!current())return;
      if(!reply.current()){
        discardSample(reply.ticket);
        update({ticket:undefined,caption:undefined,range:false,message:'Playback interrupted or expired'});
        return;
      }
      const completed=next.route?.stages.completedMs!==undefined;
      if(!completed)discardSample(reply.ticket);
      update({ticket:completed?reply.ticket:undefined,caption:reply.answer,message:completed?'Playback callback complete':'Accepted · playback interrupted or unavailable'});
    }catch{
      if(current()){
        discardSample(ticketRef.current);
        update({ticket:undefined,caption:undefined,range:false,message:'Check stopped · unavailable'});
      }
    }
    finally{
      clearTimeout(expiry);
      if(current())update({done:true});
      if(owner.current===job)owner.current=null;
    }
  }
  const tint={color:design.color.secondary},title={color:design.color.text};
  const pending=!!result&&!result.done;
  const stages=result?.route?.stages,attempt=stages?.attempts[0];
  return <View style={{gap:10}}>
    <Text style={title}>Check a free service</Text>
    <Text style={tint}>Model answers can be wrong. Local checks can flag some conflicting measurements and country facts. Country data adapted from GeoNames · www.geonames.org · CC BY 4.0.</Text>
    <Text style={tint}>Checks use the saved account. Review the public question before sending. One service only, no history, actions or automatic fallback. Ordinary replies use local checks. Share and check allows one additional free request if advice or a restriction needs review. {audio.muted?'Voice is muted.':'An accepted answer plays aloud.'}</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
      {(['en','hi','mixed'] as const).map(id=><Action key={id} title={labels[id]} primary={id===language}
        disabled={pending} onPress={()=>{stop();choose(id);}}/>)}
    </View>
    {providers.map(id=>{
      const allowed=permittedService(mode,id),check=lastCheck(id);
      return <View key={id} style={{gap:6}}>
        <Text style={title}>{titles[id]}</Text>
        <Text style={tint}>{!saved[id]?'Access not saved':!allowed?'Saved · not allowed in this mode':
          check?'Last check · '+(check.model?modelTitle(check.model)+' · ':'')+check.state+' · '+new Date(check.at).toLocaleTimeString():'Saved · free access not yet verified'}</Text>
        {allowed&&saved[id]&&<>
          <Text style={title}>{publicChecks[id][language]}</Text>
          {id==='workers'?<>
            <Text style={tint}>Choose a model for this public question and its correction. Each test uses free quota. Testing leaves your automatic model preference unchanged.</Text>
            {([gemma,llama70] as const).map(model=><Action key={model} title={'Check account and review · '+modelTitle(model)}
              disabled={pending||audio.blocked} onPress={()=>void run(id,undefined,model)}/>)}
          </>:<Action title={'Check account and review · '+titles[id]} disabled={pending||audio.blocked} onPress={()=>void run(id)}/>}
        </>}
      </View>;
    })}
    {!providers.some(id=>permittedService(mode,id)&&saved[id])&&
      <Text style={tint}>Open Automatic · Free online AI above to set up a service and choose a sharing mode.</Text>}
    {!pending&&audio.blocked&&<Text style={tint}>Finish the active session or leave private mode before testing.</Text>}
    {pending&&<Action title="Stop test" onPress={stop}/>}
    {result?.initial&&<>
      <Text style={title}>Original sample · {result.initial.model??'Model unconfirmed'}</Text>
      <Text style={tint}>Accepted +{result.initial.acceptedMs??'—'} ms · {result.initial.completed?'Playback callback complete':'No completed playback'}
        {'\n'}Useful · {result.initial.useful===undefined?'Unrated':result.initial.useful?'Yes':'No'} · Heard · {result.initial.heard===undefined?'Unreported':result.initial.heard?'Yes':'No'}</Text>
      <Text style={title}>Correction · {publicCorrections[result.service][language]}</Text>
    </>}
    {result&&<>
      <Text style={title} accessibilityLiveRegion="polite">{titles[result.service]}{result.worker?' · '+modelTitle(result.worker):''} · {result.message}</Text>
      {!!result.caption&&<Text selectable style={title}>{result.caption}</Text>}
      {attempt&&<Text style={tint}>{result.route?.model??'Model unconfirmed'} · {result.route?.usage?.cost===0?'Reported $0':'Cost not reported'}
        {'\n'}First content +{attempt.contentMs??'—'} ms · Parsed +{attempt.parsedMs??'—'} ms · Accepted +{attempt.acceptedMs??'—'} ms
        {'\n'}Review · {attempt.reviewPath==='integrity'?'Local checks · no second model':attempt.reviewPath==='phone'?'On phone':attempt.reviewPath==='same service'?'Same service':'Not started'} · {attempt.review??'—'}{attempt.failure?' · '+attempt.failure:''}
        {'\n'}Caption +{stages?.captionMs??'—'} ms · First spoken range +{stages?.rangeMs??'—'} ms
        {'\n'}Playback +{stages?.playbackMs??'—'} ms · End +{stages?.completedMs??'—'} ms · {result.range?'Caption range observed':'No caption range confirmed'}</Text>}
      {attempt?.reviewPath==='same service'&&attempt.reviewModel&&
        <Text style={tint}>{attempt.reviewModel===result.route?.model?'Same reported model for answer and review.':'Separate review request.'} This does not confirm the answer with an independent source.</Text>}
      {attempt?.reviewRequestMs!==undefined&&<Text style={tint}>Separate check · {attempt.reviewModel??'Model unconfirmed'} · {attempt.reviewCost===0?'Reported $0':'Cost not reported'} · HTTP {attempt.reviewHttp??'—'}</Text>}
      {result.done&&result.caption&&<>
        <Text style={tint}>Your observations stay on this screen. They do not change model ranking.</Text>
        {stages?.playbackMs===undefined&&<Text style={tint}>No playback start was observed. You can rate the text separately.</Text>}
        {(['useful','heard'] as const).filter(key=>key!=='heard'||stages?.playbackMs!==undefined).map(key=><View key={key} style={{gap:4}}>
          <Text style={title}>{key==='heard'?'Did you hear the full answer as shown?':'Was the answer useful and correct?'}</Text>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[true,false].map(value=>
            <Action key={String(value)} title={value?'Yes':'No'} primary={result[key]===value}
              onPress={()=>setResult(old=>old===result?{...old,[key]:value}:old)}/>)}</View>
        </View>)}
      </>}
      {result.done&&result.caption&&ticket&&ticket.expires>Date.now()&&<>
        <Text style={tint}>Optional correction · Review both public questions for {titles[result.service]}. Expires in three minutes. The previous reply and chat history stay out of the correction.</Text>
        <Text style={title}>{publicChecks[ticket.service][ticket.language]}</Text>
        <Text style={title}>{publicCorrections[ticket.service][ticket.language]}</Text>
        <Action title="Review correction" disabled={audio.blocked} onPress={()=>void run(result.service,ticket)}/>
      </>}
      {result.done&&<Action title="Clear test" onPress={stop}/>}
    </>}
  </View>;
}
