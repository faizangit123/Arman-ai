// Ephemeral measurements from this foreground turn only. No text, audio,
// destinations, persistent identifiers or wall-clock timestamps.
export type InputPath='Typed'|'Speech result'|'Partial speech result'|'Spoken correction'|'Control';
export type SpeechPoint='progress'|'result'|'reply'|'completed'|'stopRequested'|'stopReturned'|'failed';
export type TurnSample={input:InputPath;points:Partial<Record<SpeechPoint,number>>};

export function turnTiming(input:InputPath,clock:()=>number=()=>performance.now()){
  const start=clock();
  const points:TurnSample['points']={};
  const snapshot=():TurnSample=>({input,points:{...points}});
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
  return {mark,snapshot};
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
