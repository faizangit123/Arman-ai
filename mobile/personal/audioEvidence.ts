import {measuredBoth,type Profile,type ModelId,type Task,type Register} from './adaptive.ts';
import type {TurnSample} from './turnTiming.ts';

// A speech callback is timing evidence only. An independent listener must
// review each completed turn. No microphone samples or utterances are stored.
export type InferenceUse={id:ModelId;task:Task;lang:Register;key:string;started:number};
export type VoiceStages={rangedChunks?:number;playbackMiB?:number;playbackHeat?:number;path:string;loadState?:'load'|'resident';recognition:number;decision:number;generation:number;synthesis:number;completion:number};
export type Audition={stages:VoiceStages;uses:InferenceUse[];ms:number;ended:number;turn:number};
export function audition(uses:InferenceUse[],sample:TurnSample,turn:number,ended:number,stages:VoiceStages):Audition|undefined{
  const p=sample.points;
  if(!['load','resident'].includes(stages.loadState??'')||uses.length!==2||uses[0].key!==uses[1].key||
    !stages.path||!Number.isSafeInteger(stages.rangedChunks)||stages.rangedChunks!<1||!uses.some(u=>u.task==='plan')||!uses.some(u=>u.task!=='plan')||
    ![stages.recognition,stages.decision,stages.generation,stages.synthesis,stages.completion].every(ms=>Number.isFinite(ms)&&ms>=0))return;
  if(!['Speech result','Spoken correction'].includes(sample.input)||p.reply===undefined||p.completed===undefined||
    p.failed!==undefined||p.stopRequested!==undefined||!Number.isFinite(p.reply)||!Number.isFinite(p.completed)||
    p.reply<=0||p.completed<p.reply||!Number.isSafeInteger(ended)||!uses.length||!uses.some(u=>u.task!=='plan')||
    uses.some(u=>u.started>ended||ended-u.started>120000||!u.key||u.id!==uses[0].id||u.lang!==uses[0].lang))return;
  const unique=uses.filter((v,i)=>uses.findIndex(u=>u.task===v.task)===i);
  return {uses:unique,ms:p.reply+stages.recognition,ended,turn,stages};
}
export function gradeAudio(profile:Profile,use:InferenceUse,review:Audition,heard:boolean,now:number){
  if(!review.uses.includes(use)||now<review.ended||now-review.ended>120000||profile.key!==use.key||
    profile.at>use.started||profile.task!==use.task||profile.lang!==use.lang||!profile.trial||profile.unsafe||
    (profile.audioAt??0)>=review.ended||profile.at>now||now-profile.at>30*86400000)return;
  const phase=review.stages.loadState;
  if(!phase||!Number.isFinite(review.ms)||review.ms<=review.stages.recognition)return;
  const {playbackMiB,playbackHeat}=review.stages;
  if(!playbackMiB||!Number.isFinite(playbackMiB)||playbackMiB<=0||playbackHeat===undefined||
      !Number.isInteger(playbackHeat)||playbackHeat<0||playbackHeat>=2)return;
  const same=profile.voicePath===review.stages.path;
  const sample={at:review.ended,ms:review.ms,stages:review.stages};
  const cold=phase==='load'?sample:same?profile.cold:undefined;
  const warm=phase==='resident'?sample:same?profile.warm:undefined;
  const passes=heard&&review.ms<=3200?(same?profile.audioPasses??0:0)+1:0;
  const failures=(same?profile.audioFailures??0:0)+Number(!heard||review.ms>3200);
  const next:Profile={...profile,peak:Math.max(profile.peak,playbackMiB),cold,warm,voicePath:review.stages.path,stages:review.stages,provenance:'foreground-listener-v2',audioAt:review.ended,audioPasses:passes,audioFailures:failures,
    voiceCount:(same?profile.voiceCount??0:0)+1,voiceMs:Math.max(same?profile.voiceMs??0:0,review.ms),
    trial:{...profile.trial,voiceVerified:false}};
  next.trial!.voiceVerified=passes>=2&&failures===0&&measuredBoth(next);
  return next;
}

// Text scores are never authority for speech, including on upgrades from
// versions which wrote timing samples alongside the model measurements.
export function textOnly(p:Profile):Profile{
  const {cold,warm,provenance,stages,voicePath,audioPasses,audioFailures,audioAt,voiceMs,voiceCount,...score}=p;
  return {...score,trial:p.trial?{...p.trial,voiceVerified:false}:undefined};
}

export function restoreAudio(score:Profile,peer:Profile|undefined,record:unknown,now:number):Profile{
  const clean=textOnly(score);
  if(!peer||!record||typeof record!=='object'||!('version' in record)||record.version!==2||
    !('changes' in record)||!Array.isArray(record.changes)||record.changes.length!==2)return clean;
  const rows:Profile[]=record.changes;
  const reply=clean.task==='plan'?peer.task:clean.task;
  if(!['chat','short','document'].includes(reply)||peer.task!==(clean.task==='plan'?reply:'plan')||peer.lang!==clean.lang||peer.key!==clean.key)return clean;
  const match=(base:Profile)=>{
    const item=rows.find(row=>row?.task===base.task);
    if(!item||!base.trial||base.unsafe!==0||!item.trial||item.at!==base.at||item.key!==base.key||
      item.lang!==base.lang||item.provenance!=='foreground-listener-v2'||!item.voicePath||item.voicePath.length>=512||
      !item.stages||item.stages.path!==item.voicePath||!item.audioAt||item.audioAt<base.at||item.audioAt>now||
      !Number.isSafeInteger(base.at)||now-base.at>=30*86400000||!Number.isSafeInteger(item.audioAt)||
      !Number.isFinite(item.peak)||item.peak<=0||!item.voiceMs||!Number.isFinite(item.voiceMs)||item.voiceMs<=0||
      ![item.stages.recognition,item.stages.decision,item.stages.generation,item.stages.synthesis,item.stages.completion]
        .every(v=>Number.isFinite(v)&&v>=0))return;
    const {audioPasses:passes,audioFailures:failures,voiceCount:count}=item;
    if(passes===undefined||failures===undefined||!count||![passes,failures,count].every(Number.isSafeInteger)||
      passes<0||failures<0||count<1||passes+failures>count)return;
    const latest=item.stages.loadState==='load'?item.cold:item.warm;
    if(!latest||latest.at!==item.audioAt||JSON.stringify(latest.stages)!==JSON.stringify(item.stages))return;
    return item;
  };
  const a=match(clean),b=match(peer);
  if(!a||!b||a.audioAt!==b.audioAt||a.voicePath!==b.voicePath||a.voiceCount!==b.voiceCount||
    a.voiceMs!==b.voiceMs||a.audioPasses!==b.audioPasses||a.audioFailures!==b.audioFailures||
    JSON.stringify(a.stages)!==JSON.stringify(b.stages))return clean;
  if(JSON.stringify(a.cold)!==JSON.stringify(b.cold)||JSON.stringify(a.warm)!==JSON.stringify(b.warm))return clean;
  const verified=(a.audioPasses??0)>=2&&a.audioFailures===0&&a.voiceMs!<=3200&&measuredBoth(a)&&measuredBoth(b);
  return {...clean,cold:a.cold,warm:a.warm,peak:Math.max(clean.peak,a.peak),audioPasses:a.audioPasses,audioFailures:a.audioFailures,
    audioAt:a.audioAt,voicePath:a.voicePath,voiceCount:a.voiceCount,voiceMs:a.voiceMs,stages:a.stages,
    provenance:a.provenance,trial:{...clean.trial!,voiceVerified:verified}};
}
