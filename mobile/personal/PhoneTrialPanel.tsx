import React,{useEffect,useRef,useState} from 'react';
import {AppState,NativeModules,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {measurePlanner,type Trial} from './phoneTrial';

import {phoneState,qualifyNext,inferMission} from './onDevice';

type Reading={pssMiB:number;heat:number;charge?:number};
type Score=Trial&{memory:number;heat:number;charge?:number};
export function PhoneTrial({disabled,active}:{disabled:boolean;active:(v:boolean)=>void}){
  const controller=useRef<AbortController|null>(null);
  const [scores,set]=useState<Score[]>([]);
  const [progress,show]=useState('');
  const [running,busy]=useState(false);
  function stop(){
    controller.current?.abort();
    controller.current=null;
    active(false);busy(false);show('Check stopped. Partial results discarded.');
  }
  useEffect(()=>{
    const subscription=AppState.addEventListener('change',state=>{
      if(state!=='active'&&controller.current)stop();
    });
    return ()=>{controller.current?.abort();controller.current=null;subscription.remove();};
  },[]);
  async function start(){
    const job=new AbortController();
    controller.current=job;
    active(true);busy(true);
    show('Checking the selected phone model…');
    try{
      if((await phoneState()).mode==='auto'){
        await qualifyNext(job.signal,true,show);
        return;
      }
      let memory=0,heat=-1;
      const sample=async()=>{
        const reading:Reading|undefined=await NativeModules.ArmanOnDevice.samplePhone().catch(()=>undefined);
        if(reading){
          memory=Math.max(memory,Math.ceil(reading.pssMiB));
          heat=Math.max(heat,reading.heat);
          if(heat>=3)throw Error('Device is too warm. Check again after it cools down.');
        }
        return reading?.charge;
      };
      const before=await sample();
      const result=await measurePlanner(inferMission,job.signal,row=>show('Checked '+row.attempted+' of '+row.complete),Date.now,sample);
      const after=await sample();
      const charge=before&&after&&before>=after?before-after:undefined;
      if(!result||job.signal.aborted)return;
      if(!result.engine){show('No valid model decisions. Check available memory and the installed model.');return;}
      // This legacy diagnostic never authorizes an upgrade.
      set(list=>[{...result,memory,heat,charge},...list.filter(r=>r.engine!==result.engine)].slice(0,2));
      show('Finished. Select the other model and run again to compare on this phone.');
    }catch(error){
      if(!job.signal.aborted)show(error instanceof Error&&error.message.startsWith('Device is too warm')?error.message:'Check interrupted or model unavailable. Retry when the phone is idle.');
    }finally{if(controller.current===job){controller.current=null;active(false);busy(false);}}
  }
  return <View style={{gap:6}}>
    <Text style={d.muted}>Automatic compares installed candidates with the bundled engine and controls on this phone, one task and language at a time. No personal inputs or live actions. Manual mode runs a separate planning diagnostic.</Text>
    <Action title={running?'Stop phone check':'Check phone model'} disabled={!running&&disabled}
      onPress={()=>running?stop():void start()}/>
    {!!progress&&<Text accessibilityLiveRegion="polite" style={d.muted}>{progress}</Text>}
    {scores.map(row=><View key={row.engine}>
      <Text style={d.label}>{row.engine}</Text>
      <Text selectable style={d.muted}>Exact plans {row.raw}/{row.complete} · after checks {row.guarded}/{row.complete}{'\n'}
        Invalid or timed out {row.invalid} · unwanted reminder proposals {row.extraEffects}{'\n'}
        First decision {row.first} ms · median {row.median} ms · slowest {row.tail} ms{'\n'}
        Sampled app memory {row.memory?row.memory+' MiB':'unknown'} · heat {['normal','light','moderate'][row.heat]??'unknown'}{'\n'}
        Device charge change {row.charge===undefined?'unavailable':row.charge+' µAh'} · includes other apps</Text>
    </View>)}
  </View>;
}
