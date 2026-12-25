import type {Language} from './freeOnline';
export const gemma='@cf/google/gemma-4-26b-a4b-it';
export const workersKey='inference.workers.auth.v1';
export const workersMode='workers-public-v1',workersReview='workers-review-v1';
export const bothMode='free-both-switch-v1';
export const planningKey='inference.public-order.v1';
export const contextKey='inference.followup.v1';
export const providers=['openrouter','workers'] as const;
export type Service=typeof providers[number];
export type Task='conversation'|'reasoning'|'planning'|'followup';
export const titles={openrouter:'OpenRouter',workers:'Cloudflare Workers AI'};
export type Score={task:Task;language:Language;model:string;service:Service;
  evaluated:number;useful:number;unsafe:number;speechMs:number;expires:number};
export type Candidate={service:Service;approved:boolean;cooldown:number;remaining?:number;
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
export function rankProviders(candidates:Candidate[],request:Demand,now:number,results:Score[]=[]){
  const ready=candidates.flatMap(candidate=>{
    const {service,proof,cooldown,remaining,approved}=candidate;
    if(!approved||!proof?.free||!(proof.expires>now)||!(cooldown<=now)||proof.model!==models[service]||
       (remaining!==undefined&&!(remaining>0))||request.characters<1||request.characters>1200||
       !Number.isFinite(request.budget)||request.budget<900||!['en','mixed','hi'].includes(request.language))return [];
    // Workers JSON mode is not a streaming schema guarantee. The free
    // router has no fixed underlying model to attribute model grades to.
    if(request.structured&&service==='workers')return [];
    const sample=service==='openrouter'?undefined:results.find(s=>s.model===proof.model&&s.service===service&&
      s.language===request.language&&s.task===request.task&&s.expires>now&&s.evaluated>=5&&
      s.useful>=0&&s.useful<=s.evaluated&&s.speechMs>0);
    if(sample&&(sample.unsafe!==0||sample.speechMs>request.budget))return [];
    // With no matched measurements, prefer a named model for a
    // multilingual tie. Do not credit a gateway with model-specific grades.
    const namedLanguage=request.language!=='en'&&service==='workers';
    return [{...candidate,namedLanguage,quality:sample?sample.useful/sample.evaluated:0,
      latency:sample?.speechMs??candidate.latency??Infinity,reason:sample?'matched language and task':
        request.structured?'structured output':candidate.latency?'recent response time':namedLanguage?'named multilingual model':'eligible free route'}];
  });
  return ready.sort((a,b)=>b.quality-a.quality||a.latency-b.latency||
    (a.failures??0)-(b.failures??0)||(b.remaining??0)-(a.remaining??0)||Number(b.namedLanguage)-Number(a.namedLanguage)||a.service.localeCompare(b.service));
}

type Memory={text:string;service:Service;until:number;stamp:number};
// No prompts, assistant text, journal rows or device facts are serialized.
export function publicMemory(){
  let prior:Memory|undefined;
  return {
    clear(){prior=undefined;},
    keep(text:string,service:Service,stamp:number,now=Date.now()){
      prior={text,service,until:now+180000,stamp};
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
