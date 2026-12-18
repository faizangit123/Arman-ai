/** Same controller for the Android Home and the private desktop viewer.
 * Gesture responses never change a permission, a task, or microphone state. */
export const duration={
  Opening:10000, Ready:3200, Curious:2200, Gaze:2800, Touch:1400, Happy:1800, Turntable:2200, Blink:400,
  Listening:2400, Understanding:1400, Speaking:2400, Reasoning:1800, Planning:3600, Thinking:2400,
  Executing:3600, Completed:1600, Paused:2400, Alert:1200, Interrupted:1400, Confused:1600,
  Awaiting_approval:2000, Concerned:1800, Error_recovery:1600, Tired:2000, Drowsy:1200, Sleeping:3200, Waking:1600,
} as const;
export type Take=keyof typeof duration;
export type Cue='Ready'|'Listening'|'Speaking'|'Thinking'|'Executing'|'Paused'|'Completed'|'Review'|'Recovery'|'Starting';
export type Gesture='tap'|'hold'|'double'|'swipe';
const idle:Take[]=['Ready','Gaze','Curious','Ready','Blink','Ready','Happy','Ready','Gaze','Blink','Curious','Ready','Ready','Alert','Ready','Tired','Drowsy','Sleeping'];
const reactions:Take[]=['Touch','Happy','Curious','Turntable','Confused','Gaze','Alert','Blink'];
const sequence:Record<Cue,Take[]>={
  Ready:idle,Listening:['Listening','Curious','Listening','Blink','Listening','Gaze'],
  Thinking:['Thinking','Reasoning','Planning','Thinking','Blink'],Speaking:['Speaking','Speaking','Blink','Speaking','Understanding'],
  Executing:['Executing','Planning','Reasoning'],Paused:['Paused','Blink','Paused'],
  Review:['Awaiting_approval','Curious','Awaiting_approval','Blink'],Completed:['Completed','Happy','Ready'],
  Recovery:['Interrupted','Concerned','Error_recovery','Ready'],Starting:['Alert','Ready'],
};
export class MotionDirector{
  cue:Cue='Ready';
  take:Take='Ready';
  index=0;
  taps=0;
  lead=false;
  enter(next:Cue){
    const prior=this.cue;
    this.cue=next;
    this.index=0;
    if(prior==='Speaking'&&(next==='Listening'||next==='Paused'||next==='Starting'))return this.once('Interrupted');
    if(prior==='Listening'&&next==='Thinking')return this.once('Understanding');
    this.lead=false;
    return this.take=sequence[next][0];
  }
  once(name:Take){
    this.lead=true;
    return this.take=name;
  }
  react(gesture:Gesture){
    if(this.cue!=='Ready')return this.take;
    this.index=0;
    if(this.take==='Sleeping'||this.take==='Drowsy')return this.once('Waking');
    if(gesture==='hold')return this.once('Happy');
    if(gesture==='double'||gesture==='swipe')return this.once('Turntable');
    return this.once(reactions[this.taps++%reactions.length]);
  }
  advance(){
    if(this.lead){this.lead=false;return this.take=sequence[this.cue][this.index];}
    const seq=sequence[this.cue];
    if(this.index===seq.length-1&&['Ready','Completed','Recovery','Starting'].includes(this.cue))return this.take;
    this.index=(this.index+1)%seq.length;
    return this.take=seq[this.index];
  }
}
