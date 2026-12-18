import {homeMeasures} from './homeMeasures.ts';
import type {Take} from './motionDirector';
export type Scene = Take;
export function headerLayout(width:number,height:number,insetTop:number) {
  const barHeight=height<500?52:64;
  const marginTop=Math.max(0,homeMeasures(width,height).headerY-insetTop-barHeight/2);
  return {barHeight,marginTop,bottom:insetTop+marginTop+barHeight};
}

// Anchor the square art canvas in window coordinates. If the available space
// shrinks (e.g. a speech warning), keep both edges inside the scroll area.
export function heroOffset(center:number,headerBottom:number,size:number,viewport:number) {
  return Math.max(0,Math.min(center-headerBottom-size/2,viewport-size));
}
export function stageSize(width:number,height:number,fontScale:number,session:boolean,hasCard:boolean) {
  const short=height<710||fontScale>1.35;
  const tiny=height<500;
  const rail=Math.min(width,Math.max(300,Math.min(560,height*.71)));
  const dock=Math.min(380,Math.max(0,rail-24),Math.max(246,rail*.8));
  const measures=homeMeasures(width,height);
  const available=height-(tiny?136:short?200:248)-(hasCard&&!tiny?88:0)-Math.max(0,fontScale-1)*26;
  const size=Math.max(104,Math.floor(Math.min(measures.size,rail*1.11,600,available,session&&hasCard?height*(short?.33:.405):height*.79)));
  return {rail,dock,short,size,tiny,measures};
}
export function voiceScene(phase:string):'Listening'|'Speaking'|'Executing'|'Paused'|'Thinking'|'Completed'|'Ready' {
  switch(phase){
    case 'Listening':case 'Speaking':case 'Executing':case 'Paused':return phase;
    case 'Working':return 'Thinking';
    case 'Complete':return 'Completed';
    default:return 'Ready';
  }
}
export function controlState(session:boolean,speaking:boolean,paused:boolean,busy:boolean) {
  const label=speaking?'Stop speaking':!session?'Speak to Arman':paused?'Resume microphone':'Pause microphone';
  return {label,disabled:busy&&!speaking,icon:speaking?'stop':!session?'voice':paused?'resume':'pause'};
}
export function mediaKey(scene:Scene,active:boolean,reduced:boolean|null,failed:boolean){
  return active&&reduced===false&&!failed?scene:'Still';
}
