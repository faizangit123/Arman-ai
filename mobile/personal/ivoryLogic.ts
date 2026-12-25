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
// The B01 body occupies the middle of the square artwork. In short windows
// let the empty canvas extend past the viewport before shrinking the artwork.
// Keep the same square camera and leave room for the satellites and shadow.
export function homeFrame(size:number,center:number,headerBottom:number,viewport:number) {
  const visibleFraction=.66;
  const side=Math.min(size,Math.max(104,Math.floor(viewport/visibleFraction)));
  const frame=Math.min(side,Math.max(side*visibleFraction,
    2*Math.min(center-headerBottom,viewport-center+headerBottom)));
  return {side,frame,top:heroOffset(center,headerBottom,frame,viewport)};
}
export function dockLayout(width:number,kind:'home'|'result'|'compact',height?:number){
  const nominal=kind==='home'?(height===undefined?68:homeMeasures(width,height).dial):kind==='result'?64:58;
  // Two 50dp side keys and the 1.5dp outline on either side of the rail.
  const dial=Math.max(48,Math.min(nominal,Math.floor(width-103)));
  width=Math.min(width,480);
  const gutter=Math.min(width<=360?18:24,Math.max(0,Math.floor((width-103-dial-12)/2)));
  const content=Math.min(480,Math.max(0,width-2*gutter));
  const offset=Math.min(118,Math.round(content*.324));
  // Keep the outer targets inside the rail even in a narrow split window.
  const gap=Math.max(0,Math.min(offset-(dial+50)/2,(content-dial-103)/2));
  return {gutter,content,dial,gap};
}
export function stageSize(width:number,height:number,fontScale:number,session:boolean,hasCard:boolean) {
  const short=height<710||fontScale>1.35;
  const tiny=height<500;
  const rail=Math.min(width,480);
  const {content:dock,dial}=dockLayout(width,session&&hasCard?'result':'home',height);
  const measures={...homeMeasures(width,height),dial};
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
export function controlState(session:boolean,speaking:boolean,paused:boolean,busy:boolean,interruptible=false) {
  if(interruptible&&!speaking)return {label:'Stop current response',disabled:false,icon:'stop'};
  const label=speaking?'Stop speaking':!session?'Speak to Arman':paused?'Resume microphone':'Pause microphone';
  return {label,disabled:busy&&!speaking,icon:speaking?'stop':!session?'voice':paused?'resume':'pause'};
}
export function mediaKey(scene:Scene,active:boolean,reduced:boolean|null,failed:boolean){
  return active&&reduced===false&&!failed?scene:'Still';
}
