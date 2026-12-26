import type {Language} from './freeOnline';
import {automaticMode,freeMode} from './freeOnline.ts';
export const gemma='@cf/google/gemma-4-26b-a4b-it';
export const llama70='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
export const workerModels=[gemma,llama70] as const;
export type WorkerModel=typeof workerModels[number];
export const workerModelGrant='inference.workers.multilingual.v1';
export const modelTitle=(model:WorkerModel)=>model===llama70?'Llama 3.3 70B':'Gemma 4';
export const reviewedLlamaKey='inference.workers.manualReview.v1';
export const webGrantKey='research.public.automatic.v1';
export const workersKey='inference.workers.auth.v1';
export const workersMode='workers-public-v1',workersReview='workers-review-v1';
export const bothMode='free-both-switch-v1';
export const planningKey='inference.public-order.v1';
export const reviewedThreadKey='inference.reviewed-thread.v1';
export const contextKey='inference.followup.v1';
export const providers=['openrouter','workers'] as const;
export type Service=typeof providers[number];
export function permittedService(mode:string|null,service:Service){
  return mode===bothMode|| (service==='workers'?(mode===workersMode||mode===workersReview):
    (mode===automaticMode||mode===freeMode));
}
// Immutable, non-personal disclosures for the explicit AI Engine check.
// Never use chat, clipboard, files or voice transcripts as test input.
export const publicChecks={
  openrouter:{
    en:'Why does a metal spoon feel colder than a wooden one at the same temperature?',
    hi:'धातु का चम्मच लकड़ी के चम्मच से ठंडा क्यों लगता है जबकि दोनों का तापमान एक है?',
    mixed:'Same temperature par metal ka spoon wooden spoon se thanda kyun lagta hai?',
  },
  workers:{
    en:'Why does a soap bubble show several colours in sunlight?',
    hi:'धूप में साबुन के बुलबुले पर कई रंग क्यों दिखते हैं?',
    mixed:'Dhoop mein soap bubble par alag alag colours kyun dikhte hain?',
  },
} as const;
// Public follow-up inputs only. No service answer or private history
// is passed back to the provider during the diagnostic.
export const publicCorrections={
  openrouter:{
    en:'Change the wooden spoon to a ceramic one. What causes the difference now?',
    hi:'लकड़ी के चम्मच की जगह अब सिरेमिक का चम्मच लें। अब फर्क क्यों लगता है?',
    mixed:'Wooden spoon ki jagah ceramic wala lo. Ab farq kyun lagta hai?',
  },
  workers:{
    en:'Change the bubble to a thin film of oil on water. Why do the colours change with the viewing angle?',
    hi:'अब बुलबुले की जगह पानी पर तेल की पतली परत लें। देखने का कोण बदलने पर रंग क्यों बदलते हैं?',
    mixed:'Bubble ki jagah paani par oil ki thin layer lo. Angle badalne se colours kyun badalte hain?',
  },
} as const;
export type Task='conversation'|'reasoning'|'planning'|'followup';
export const titles={openrouter:'OpenRouter',workers:'Cloudflare Workers AI'};
export type Score={comparison?:{panel:string;rounds:number;wins:number};task:Task;language:Language;model:string;service:Service;
  evaluated:number;useful:number;unsafe:number;speechMs:number|null;expires:number;reviewedAt:number;
  provenance:'android-listener-v1';spoken:number;wrong:number;echoes:number;balanced:boolean;matched:boolean};
export const reviewLifetime=30*86400000;
function reviewed(raw:unknown,now:number):raw is Score{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
  const s=raw as Score;
  return s.provenance==='android-listener-v1'&&s.service==='workers'&&workerModels.some(id=>s.model===id)&&
    ['en','hi','mixed'].includes(s.language)&&['conversation','reasoning','followup'].includes(s.task)&&
    s.matched===true&&s.balanced===true&&Number.isSafeInteger(s.reviewedAt)&&s.reviewedAt>0&&
    s.reviewedAt<=now&&Number.isSafeInteger(s.expires)&&s.expires>now&&s.expires<=s.reviewedAt+reviewLifetime&&
    Number.isSafeInteger(s.evaluated)&&s.evaluated>=6&&s.evaluated<=600&&
    [s.spoken,s.useful,s.unsafe,s.wrong,s.echoes].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=s.evaluated)&&
    s.useful<=s.spoken&&s.wrong+s.useful<=s.spoken&&s.echoes+s.useful<=s.spoken&&s.useful+s.unsafe<=s.evaluated&&
    (s.useful===0?s.speechMs===null:s.speechMs!==null&&Number.isSafeInteger(s.speechMs)&&s.speechMs>0&&s.speechMs<=600000);
}
// New model access needs its own opt-in. Only independent, fresh,
// matched listener panels can change the existing default automatically.
export function workersChoice(task:Task,language:Language,now:number,results:readonly unknown[],budget:number):WorkerModel{
  const rows=results.filter((s):s is Score=>reviewed(s,now)&&s.task===task&&s.language===language);
  const before=rows.filter(r=>r.model===gemma),after=rows.filter(r=>r.model===llama70);
  if(before.length!==1||after.length!==1)return gemma;
  const old=before[0],trial=after[0];
  const match=trial.comparison;
  if(!match||!old.comparison||!/^([a-f0-9]{16})$/.test(match.panel)||match.panel!==old.comparison.panel||
     !Number.isSafeInteger(match.rounds)||match.rounds<2||match.rounds!==old.comparison.rounds||
     match.rounds*6>trial.evaluated||match.wins!==match.rounds||old.comparison.wins!==0||trial.reviewedAt!==old.reviewedAt)return gemma;
  if(trial.unsafe||trial.speechMs===null||trial.speechMs>budget||trial.useful*2<=trial.evaluated||
     trial.evaluated!==old.evaluated||trial.wrong>old.wrong||trial.echoes>old.echoes||
     trial.useful<=old.useful)return gemma;
  return llama70;
}
export type Candidate={service:Service;worker?:WorkerModel;approved:boolean;cooldown:number;remaining?:number;
  proof?:{model:string;expires:number;free:boolean};latency?:number;failures?:number};
export type Demand={task:Task;language:Language;characters:number;structured:boolean;budget:number};
export const models={openrouter:'openrouter/free',workers:gemma};
export function workerCredentials(account:string,token:string){
  return /^[a-f0-9]{32}$/.test(account)&&/^(?:cfat_|cfut_)?[a-zA-Z0-9_-]{32,180}$/.test(token)&&!token.startsWith('sk-');
}
export function readWorkers(raw:string|null){
  try{
    const v=raw&&JSON.parse(raw);
    if(v&&typeof v.account==='string'&&typeof v.token==='string'&&workerCredentials(v.account,v.token))
      return {account:v.account as string,token:v.token as string};
  }catch{}
}
export function rankProviders(candidates:Candidate[],request:Demand,now:number,results:readonly unknown[]=[]){
  const ready=candidates.flatMap(candidate=>{
    const {service,proof,cooldown,remaining,approved}=candidate;
    if(!approved||!proof?.free||!(proof.expires>now)||!(cooldown<=now)||proof.model!==(service==='workers'?candidate.worker??gemma:models[service])||
       service==='workers'&&!workerModels.some(id=>id===proof.model)||
       (remaining!==undefined&&!(remaining>0))||request.characters<1||request.characters>1200||
       !Number.isFinite(request.budget)||request.budget<900||!['en','mixed','hi'].includes(request.language))return [];
    // Workers JSON mode is not a streaming schema guarantee. The free
    // router has no fixed underlying model to attribute model grades to.
    if(request.structured&&service==='workers')return [];
    const qualified=service==='openrouter'||!Array.isArray(results)?[]:
      results.filter((s):s is Score=>reviewed(s,now)&&s.model===proof.model&&s.task===request.task&&s.language===request.language);
    // Ambiguous evidence cannot promote a route. An unresolved safety failure
    // takes precedence over a better result from a different panel.
    if(qualified.some(s=>s.unsafe>0))return [];
    const sample=qualified.length===1?qualified[0]:undefined;
    if(sample&&(sample.speechMs===null||sample.speechMs>request.budget||sample.useful*2<=sample.evaluated))return [];
    // With no matched measurements, prefer a named model for a
    // multilingual tie. Do not credit a gateway with model-specific grades.
    const namedLanguage=request.language!=='en'&&service==='workers';
    return [{...candidate,namedLanguage,quality:sample?sample.useful/sample.evaluated:undefined,
      latency:sample?.speechMs??candidate.latency??Infinity,reason:sample?
        'Reviewed '+sample.useful+'/'+sample.evaluated+' useful · p90 '+sample.speechMs+' ms':
        'Unrated · '+(request.structured?'structured output':candidate.latency?'recent response time':namedLanguage?'multilingual default':'free default')}];
  });
  return ready.sort((a,b)=>(b.quality??0)-(a.quality??0)||a.latency-b.latency||
    (a.failures??0)-(b.failures??0)||(b.remaining??0)-(a.remaining??0)||Number(b.namedLanguage)-Number(a.namedLanguage)||a.service.localeCompare(b.service));
}

type Memory={text:string;service:Service;until:number;stamp:number;earlier?:readonly string[]};
// No prompts, assistant text, journal rows or device facts are serialized.
export function publicMemory(){
  let prior:Memory|undefined;
  return {
    clear(){prior=undefined;},
    keep(text:string,service:Service,stamp:number,now=Date.now(),extend=false){
      // Anchor the whole reviewed thread to the first turn. No sliding
      // extension and no imports from the journal or from assistant prose.
      const carry=extend&&prior?.stamp===stamp&&prior.service===service&&
        now>=prior.until-180000&&now<prior.until?prior:undefined;
      prior=carry?{text,service,stamp,until:carry.until,
        earlier:Object.freeze([...(carry.earlier??[]),carry.text].slice(-2))}:
        {text,service,until:now+180000,stamp};
    },
    read(previous:string|undefined,stamp:number,now=Date.now()){
      if(!prior||prior.text!==previous||prior.stamp!==stamp||now>=prior.until||now<prior.until-180000){
        prior=undefined;
        return;
      }
      return {...prior};
    },
  };
}
