// Renderer-independent motion control. One instance per visible character.
// The supplied clip list is generated from the exported animations.
export class ArmanMotion {
 constructor(clips){
  this.clips=new Map(clips.map(c=>[c.name,c]));
  this.base='Ready'; this.current='Ready'; this.elapsed=0; this.time=0;
  this.mix=1; this.fade=.32; this.previous=null; this.level=0;
 }
 set(name){
  if(!this.clips.has(name))throw new Error('Unknown clip '+name);
  if(this.current===name && this.clips.get(name).loop)return;
  if(this.clips.get(name).loop)this.base=name;
  if(name==='Interrupted')this.base='Ready';
  this.previous={name:this.current,seconds:this.time};
  this.current=name; this.elapsed=this.time=this.mix=0;
  this.fade=({Interrupted:.05,Blink:.035,Touch:.065})[name]??.3;
 }
 // dt is seconds. supply an already normalized audio envelope, never raw samples.
 step(dt,{visible=true,reduced=false,level=0,lowPower=false}={}){
  if(!visible)return {display:false};
  if(!Number.isFinite(dt)||dt<0)throw new RangeError('Invalid dt');
  dt=Math.min(.1,dt);
  const state=this.clips.get(this.current);
  this.elapsed+=dt;
  if(!state.loop && this.elapsed>=state.seconds){
   this.set(this.base); return this.step(0,{visible,reduced,level,lowPower});
  }
  this.time=this.elapsed%state.seconds;
  this.mix=Math.min(1,this.mix+dt/this.fade);
  const k=this.mix*this.mix*(3-2*this.mix);
  const sound=Number.isFinite(level)?Math.max(0,Math.min(1,level)):0;
  this.level=reduced?0:this.level+(sound-this.level)*(1-Math.exp(-dt/(sound>this.level?.045:.145)));
  const react=['Listening','Speaking'].includes(this.current)?this.level:0;
  const y=1+.024*react;
  return {display:true,lod:lowPower?2:1,clip:this.current,seconds:reduced?state.seconds*.28:this.time,
   previous:reduced||k===1?null:this.previous,weight:reduced?1:k,
   postScale:[1/Math.sqrt(y),y,1/Math.sqrt(y)],orbitGain:1+.12*react};
 }
}
