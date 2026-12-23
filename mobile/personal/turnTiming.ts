// Ephemeral measurements from this foreground turn only. No text, audio,
// destinations, persistent identifiers or wall-clock timestamps.
export type InputPath='Typed'|'Speech result'|'Partial speech result'|'Spoken correction'|'Control';
export type SpeechPoint='progress'|'result'|'reply'|'completed'|'stopRequested'|'stopReturned'|'failed';
import type {WordingTrace} from './onDevice';
export type TurnSample={input:InputPath;points:Partial<Record<SpeechPoint,number>>;wording?:string[]};

// Durations for a single generated clause. Never retain a draft, prompt,
// transcript, observation, destination or raw exception in the timing card.
export function generationTiming(entries:readonly WordingTrace[]){
  let last=0;
  const details:string[]=[];
  for(const e of entries){
    if(!Number.isSafeInteger(e.ms)||e.ms<last)continue;
    if(e.stage==='inference'&&e.loadMs!==undefined&&e.loadMs>=0&&e.loadMs<=e.ms-last){
      details.push(e.loadMs?'load and probe '+e.loadMs+' ms':'model resident');
      last+=e.loadMs;
    }
    const label=e.stage==='inference'?'queue and setup':e.stage;
    const total=['complete','withheld','deadline','interrupted'].includes(e.stage);
    details.push(label+(e.reason?' ('+e.reason+')':'')+' '+(total?e.ms:e.ms-last)+' ms');
    last=e.ms;
  }
  return details.join(' · ');
}

export function turnTiming(input:InputPath,clock:()=>number=()=>performance.now()){
  const start=clock();
  const points:TurnSample['points']={};
  let wording:string[]=[];
  const snapshot=():TurnSample=>({input,points:{...points},...(wording.length?{wording:wording.slice()}:{})});
  function record(entries:readonly WordingTrace[]){
    if(points.stopRequested!==undefined||points.completed!==undefined||points.failed!==undefined)return;
    const line=generationTiming(entries);
    if(!line)return;
    wording=[...wording.slice(-5),line];
    return snapshot();
  }
  function mark(point:SpeechPoint){
    if(points[point]!==undefined)return;
    if(points.stopRequested!==undefined&&point!=='stopReturned')return;
    if(points.completed!==undefined||points.failed!==undefined)return;
    if(point==='stopReturned'&&points.stopRequested===undefined)return;
    if(point==='completed'&&points.reply===undefined)return;
    const elapsed=clock()-start;
    if(!Number.isFinite(elapsed)||elapsed<0)return;
    points[point]=Math.round(elapsed);
    return snapshot();
  }
  return {mark,snapshot,record};
}

export function describeTiming({input,points:p}:TurnSample){
  const details:string[]=[];
  const add=(label:string,value:number|undefined)=>{
    if(value!==undefined)details.push(label+' '+value+' ms');
  };
  add('progress playback',p.progress);
  add('result ready',p.result);
  add('reply playback',p.reply);
  add('playback complete',p.completed);
  add('playback issue',p.failed);
  if(p.stopRequested!==undefined){
    if(p.stopReturned===undefined)details.push('stop requested');
    else add('stop call returned in',Math.max(0,p.stopReturned-p.stopRequested));
  }
  return input+' · '+(details.join(' · ')||'waiting for result')+
    '. Android callbacks only. Audio not measured.';
}
