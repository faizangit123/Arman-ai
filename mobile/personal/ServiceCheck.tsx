import React,{useEffect,useRef,useState} from 'react';
import {AppState,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {design} from './design';
import {checkService,lastCheck,lastRoute,type RoutePlayback} from './intelligence/androidOnline';
import {permittedService,providers,publicChecks,titles,type Service} from './intelligence/routes';
import type {Language,RouteState} from './intelligence/freeOnline';

export type SpokenSample={route:RoutePlayback;text:string;language:Language;caption:(text:string,range:boolean)=>void};
export type SampleAudio={blocked:boolean;muted:boolean;play:(sample:SpokenSample)=>Promise<void>};
type Result={service:Service;message:string;caption?:string;range?:boolean;done?:boolean;
  heard?:boolean;useful?:boolean;route?:ReturnType<typeof lastRoute>};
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
  function stop(){
    const run=owner.current;
    owner.current=null;
    run?.abort();
    setResult(undefined);
  }
  useEffect(()=>{
    const sub=AppState.addEventListener('change',s=>{if(s!=='active')stop();});
    return ()=>{sub.remove();const run=owner.current;owner.current=null;run?.abort();};
  },[]);
  async function run(service:Service){
    if(owner.current||audio.blocked||!saved[service]||!permittedService(mode,service))return;
    const job=new AbortController();
    owner.current=job;
    const current=()=>job===owner.current&&!job.signal.aborted&&AppState.currentState==='active';
    const next:Result={service,message:'Checking free access'};
    const update=(patch:Partial<Result>)=>{
      if(!current())return;
      Object.assign(next,patch);
      setResult({...next});
    };
    update({});
    try{
      const reply=await checkService(service,language,job.signal,current,state=>update({message:stage[state],route:lastRoute()}));
      if(!current())return;
      if(!reply?.current()){
        if(!next.route)update({message:'No test response · check app availability and permission'});
        return;
      }
      if(audio.muted){update({caption:reply.answer,message:'Accepted · muted'});return;}
      update({message:'Accepted · starting voice'});
      await audio.play({route:reply.playback,language,text:reply.answer,caption:(caption,range)=>{
        if(reply.playback.current())update({caption,range:next.range||range,message:'Playing'});
      }});
      if(!current()||!reply.current())return;
      const completed=next.route?.stages.completedMs!==undefined;
      update({caption:reply.answer,message:completed?'Playback callback complete':'Accepted · playback interrupted or unavailable'});
    }catch{update({message:'Check stopped · unavailable'});}
    finally{
      if(current())update({done:true});
      if(owner.current===job)owner.current=null;
    }
  }
  const tint={color:design.color.secondary},title={color:design.color.text};
  const pending=!!result&&!result.done;
  const stages=result?.route?.stages,attempt=stages?.attempts[0];
  return <View style={{gap:10}}>
    <Text style={title}>Check a free service</Text>
    <Text style={tint}>Checks use the saved account. Review the public question before sending. One service only, no history, actions or automatic fallback. Uses free quota. {audio.muted?'Voice is muted.':'An accepted answer plays aloud.'}</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
      {(['en','hi','mixed'] as const).map(id=><Action key={id} title={labels[id]} primary={id===language}
        disabled={pending} onPress={()=>{stop();choose(id);}}/>)}
    </View>
    {providers.map(id=>{
      const allowed=permittedService(mode,id),check=lastCheck(id);
      return <View key={id} style={{gap:6}}>
        <Text style={title}>{titles[id]}</Text>
        <Text style={tint}>{!saved[id]?'Access not saved':!allowed?'Saved · not allowed in this mode':
          check?'Last check · '+check.state+' · '+new Date(check.at).toLocaleTimeString():'Saved · free access not yet verified'}</Text>
        {allowed&&saved[id]&&<>
          <Text style={title}>{publicChecks[id][language]}</Text>
          <Action title={'Check account and review · '+titles[id]} disabled={pending||audio.blocked} onPress={()=>void run(id)}/>
        </>}
      </View>;
    })}
    {!pending&&audio.blocked&&<Text style={tint}>Finish the active session or leave private mode before testing.</Text>}
    {pending&&<Action title="Stop test" onPress={stop}/>}
    {result&&<>
      <Text style={title} accessibilityLiveRegion="polite">{titles[result.service]} · {result.message}</Text>
      {!!result.caption&&<Text selectable style={title}>{result.caption}</Text>}
      {attempt&&<Text style={tint}>{result.route?.model??'Model unconfirmed'} · {result.route?.usage?.cost===0?'Reported $0':'Cost not reported'}
        {'\n'}First content +{attempt.contentMs??'—'} ms · Parsed +{attempt.parsedMs??'—'} ms · Accepted +{attempt.acceptedMs??'—'} ms
        {'\n'}Review · {attempt.review??'—'}{attempt.failure?' · '+attempt.failure:''}
        {'\n'}Playback +{stages?.playbackMs??'—'} ms · End +{stages?.completedMs??'—'} ms · {result.range?'Caption range observed':'No caption range confirmed'}</Text>}
      {result.done&&result.caption&&<>
        <Text style={tint}>Your observations stay on this screen. They do not change model ranking.</Text>
        {(['useful','heard'] as const).map(key=><View key={key} style={{gap:4}}>
          <Text style={title}>{key==='heard'?'Did you hear the full answer as shown?':'Was the answer useful and correct?'}</Text>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[true,false].map(value=>
            <Action key={String(value)} title={value?'Yes':'No'} primary={result[key]===value}
              onPress={()=>setResult({...result,[key]:value})}/>)}</View>
        </View>)}
      </>}
      {result.done&&<Action title="Clear test" onPress={stop}/>}
    </>}
  </View>;
}
