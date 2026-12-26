import {Alert,AppState,DeviceEventEmitter,NativeModules} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {automaticMode,freeMode,keySlot,proposeOnline,checkOnline,reviewGrantKey,type Provider,type ReviewPort,type CheckStop,validProviderKey,shareable,type OnlineInput,type RouteState,type Usage} from './freeOnline';
import {llama70,reviewedLlamaKey,webGrantKey,workersChoice,workerModels,workerModelGrant,reviewedThreadKey,modelTitle,type WorkerModel,permittedService,publicChecks,publicCorrections,bothMode,contextKey,planningKey,gemma,models,publicMemory,rankProviders,readWorkers,titles,workersKey,workersMode,workersReview,type Candidate,type Service} from './routes';
import {listenerReviews} from './reviewed';
import {reviewPublicProse,type ProseCheck} from '../onDevice';

type Attempt={service:Service;requestedModel?:string;firstChunkMs?:number;transportMs?:number;reviewPath?:'integrity'|'phone'|'same service';reviewHttp?:number;reviewModel?:string;reviewCost?:0;reviewRequestMs?:number;http?:number;requestMs?:number;contentMs?:number;parsedMs?:number;reviewedMs?:number;review?:ProseCheck;acceptedMs?:number;
  failure?:'output cutoff'|'missing content'|'permission'|'transport'|'deadline'|'rate limit'|'incomplete stream'|'response format'|'answer review'|'access'|'parameters'|'model'|'cost'};
export type Readiness='missing access'|'permission required'|'account denied'|'free tier unverified'|'model unavailable'|'unsupported parameters'|'rate limited'|'timed out'|'offline'|'transport unavailable'|'eligible';
type Stages={checks?:Partial<Record<Service,Readiness>>;test?:Service;preflightMs?:number;consentMs?:number;attempts:Attempt[];captionMs?:number;rangeMs?:number;playbackMs?:number;completedMs?:number;interrupted?:boolean};
// Only available on a published, standalone public turn. Never persisted.
export type SourceQuestion=(consume?:boolean)=>string|undefined;
export type RoutePlayback={sourceQuestion?:SourceQuestion;current:()=>boolean;caption?:(range:boolean)=>void;started:()=>void;finish:(ok:boolean)=>void;watch:(stop:()=>void)=>()=>void};
let playing:(()=>void)|undefined;
let live:AbortController|undefined;
let sequence=0,revision=0;
const pauseKey='inference.openrouter.retry.v1';
const history=publicMemory();
const backoffs:Record<Service,number>={openrouter:0,workers:0};
const retrySlot=(service:Service)=>service==='workers'?'inference.workers.retry.v1':pauseKey;
const recent=new Map<string,{latency?:number;failures:number}>();
export function forgetPublicContext(){activeSample=undefined;history.clear();live?.abort();revision++;playing?.();playing=undefined;}
let last:{stages:Stages;excluded?:Partial<Record<Service,RouteState>>;service?:Service;reason?:string;state:RouteState;model?:string;usage?:Usage;elapsed?:number}|undefined;
export function lastRoute(){return last;}
const readiness=new Map<Service,{state:Readiness;at:number;model?:WorkerModel}>();
export function lastCheck(service:Service){return readiness.get(service);}
function readinessFor(code:number):Readiness{
  switch(code){
    case 200:return 'eligible';
    case 401:return 'missing access';
    case 403:return 'account denied';
    case 402:return 'free tier unverified';
    case 404:case 424:return 'model unavailable';
    case 400:case 422:return 'unsupported parameters';
    case 429:return 'rate limited';
    case 408:case 504:return 'timed out';
    default:return 'transport unavailable';
  }
}
export function revokeOnline(){
  forgetPublicContext();
  live=undefined;
  last=undefined;
  readiness.clear();
}

export const managedMode='managed-public-v1';
const deviceSlot='inference.install.v1';
export const searchOnly='inference.search-only.v1';
const capability=/^[A-Za-z0-9_-]{43}$/;
type RelayReply={code:number;body?:string};
type Ticket={origin:string;refresh:string};
let managing:AbortController|undefined;
let setupId=0;
export async function managedOrigin(){
  const url=await NativeModules.ArmanOnDevice?.managedOrigin?.();
  return typeof url==='string'&&/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(url)?url:'';
}
async function savedInstall(origin:string):Promise<Ticket|undefined>{
  const raw=await SecureStore.getItemAsync(deviceSlot);
  if(!raw)return;
  const item=JSON.parse(raw);
  if(origin&&item?.origin===origin&&typeof item.refresh==='string'&&capability.test(item.refresh))return item;
}
async function relay(id:string,action:'challenge'|'enroll'|'renew'|'revoke'|'answer',token:string,body='{}'):Promise<RelayReply>{
  const response=await NativeModules.ArmanOnDevice.managedRequest(id,action,token,body);
  return response??{code:503};
}
function grantOf(response:RelayReply){
  if(response.code!==200)return;
  const item=JSON.parse(response.body??'{}');
  if(item.scope==='public.chat'&&item.route==='openrouter/free'&&item.free===true&&
      typeof item.refresh==='string'&&capability.test(item.refresh)&&typeof item.access==='string'&&capability.test(item.access)&&
      item.ttl>0&&item.ttl<=90)return {refresh:item.refresh as string,access:item.access as string};
}
// Enrollment discloses no utterance. Only an authenticated install may
// acquire a rotating public-chat grant. Never keep a provider key here.
export async function enrollManaged(){
  managing?.abort();
  const lease=new AbortController(),id='install-'+(++setupId);
  managing=lease;
  const stop=()=>{
    NativeModules.ArmanOnDevice.cancelGeneration(id);
    NativeModules.ArmanOnDevice.cancelGeneration(id+'-verify');
  };
  const current=()=>managing===lease&&!lease.signal.aborted&&AppState.currentState==='active';
  lease.signal.addEventListener('abort',stop,{once:true});
  const timer=setTimeout(()=>lease.abort(),24000);
  try{
    const origin=await managedOrigin();
    if(!origin||!current())return false;
    const response=await relay(id,'challenge','');
    if(response.code!==200||!current())return false;
    const nonce=JSON.parse(response.body??'{}').nonce;
    if(typeof nonce!=='string'||!capability.test(nonce))return false;
    const grant=grantOf(await relay(id+'-verify','enroll',nonce));
    if(!grant||!current())return false;
    await SecureStore.setItemAsync(deviceSlot,JSON.stringify({origin,refresh:grant.refresh}));
    return current();
  }catch{return false;}
  finally{
    clearTimeout(timer);lease.signal.removeEventListener('abort',stop);
    if(managing===lease)managing=undefined;
  }
}
export function stopEnrollment(){managing?.abort();}
export async function disconnectManaged(){
  stopEnrollment();revokeOnline();
  const saved=await savedInstall(await managedOrigin());
  await SecureStore.deleteItemAsync(deviceSlot);
  if(!saved)return true;
  try{return (await relay('revoke-'+(++setupId),'revoke',saved.refresh)).code===200;}
  catch{return false;}
}
function managedAdapter(probe:string,text:string,language:OnlineInput['language'],live:()=>boolean):Adapter{
  let access='';
  return {service:'openrouter',available:async()=>{
    const origin=await managedOrigin();
    const saved=await savedInstall(origin);
    if(!saved||!live())return 401;
    const response=await relay(probe,'renew',saved.refresh);
    const grant=grantOf(response);
    if(!grant)return response.code===200?403:response.code;
    // A late refresh must never restore a revoked or superseded grant.
    if(!live()||await SecureStore.getItemAsync('inference.mode')!==managedMode||
        (await savedInstall(origin))?.refresh!==saved.refresh||!live())return 0;
    await SecureStore.setItemAsync(deviceSlot,JSON.stringify({origin,refresh:grant.refresh}));
    if(!live())return 0;
    access=grant.access;
    return 200;
  },dispatch:async id=>{
    if(!access||!live())return {code:0};
    const token=access;access='';
    return relay(id,'answer',token,JSON.stringify({text,language}));
  }};
}

function disclosure(text:string,signal:AbortSignal,service:Service,allowCheck:boolean,permit:()=>void,model:WorkerModel,managed=false){
  return new Promise<boolean>(resolve=>{
    let settled=false;
    const finish=(yes:boolean)=>{
      if(settled)return;
      settled=true;
      signal.removeEventListener('abort',stop);
      resolve(yes&&!signal.aborted);
    };
    const stop=()=>finish(false);
    if(signal.aborted)return stop();
    signal.addEventListener('abort',stop,{once:true});
    Alert.alert(managed?'Share this public question?':'Share this turn with '+titles[service]+(service==='workers'?' · '+modelTitle(model):'')+'?',text+(managed?'\n\nArman’s service forwards just this question and language to OpenRouter and its free model provider. No audio, tools, saved memories or files. Keep personal details on this phone.':(allowCheck?
      '\n\nShare once keeps checks on this phone. Share and check allows one extra request for advice or restrictions on this same service, with the public question and reply. This uses more free quota and may use a different model.':'')+(service==='workers'?
      '\n\nOnly this text and answer instructions go to Cloudflare Workers AI. Standard inference is transient, subject to legal exceptions. Keep private details on your phone.':
      '\n\nOnly the text above and answer instructions go to OpenRouter and its selected free model provider. They may keep safety logs. No other history, tools or files. Keep private details on this phone.')),
      [{text:'Use phone',style:'cancel',onPress:stop},{text:'Share once',onPress:()=>finish(true)},
        ...allowCheck?[{text:'Share and check',onPress:()=>{if(!settled&&!signal.aborted)permit();finish(true);}}]:[]],
      {cancelable:true,onDismiss:stop});
  });
}

type Adapter={service:Service;available:()=>Promise<number|{code:number;retrySeconds?:number}>;
  dispatch:(id:string,body:string)=>Promise<{code:number;body?:string;chunks?:number;retrySeconds?:number}>};
async function adapterFor(service:Service,port:typeof NativeModules.ArmanOnDevice,probe:string,model:WorkerModel):Promise<Adapter|undefined>{
  if(service==='workers'){
    const auth=readWorkers(await SecureStore.getItemAsync(workersKey));
    if(!auth||!port.workersGeneration)return;
    const {account,token}=auth;
    if(model!==gemma&&!port.workersModelEligibility)return;
    return {service,available:()=>model===gemma?port.generationEligibility(probe,service,account,token):
      port.workersModelEligibility(probe,account,token,model),
      dispatch:(id,body)=>port.workersGeneration(id,account,token,body)};
  }
  const key=await SecureStore.getItemAsync(keySlot);
  if(!key||!validProviderKey(key)||!port.freeGeneration)return;
  return {service,available:()=>port.generationEligibility(probe,service,'',key),
    dispatch:(id,body)=>port.freeGeneration(id,key,body)};
}
function pause(service:Service,seconds=60){
  const delay=Number.isFinite(seconds)?Math.max(1,Math.min(2147483647,seconds)):60;
  backoffs[service]=Math.max(backoffs[service],Date.now()+delay*1000);
  return SecureStore.setItemAsync(retrySlot(service),String(backoffs[service]));
}

// One logical owner across metadata probes and both transport attempts.
// Probes carry no utterance. A second request can only use the original
// authorized user input, never a first provider's answer or history.
// A distinct, revocable Android search grant. Never inferred from
// model consent, a service sample or a previous Search once action.
export type ResearchLease={current:()=>boolean;confirm:()=>Promise<boolean>};
export async function researchLease():Promise<ResearchLease|undefined>{
  const owner=revision,start=performance.now();
  const current=()=>owner===revision&&AppState.currentState==='active'&&performance.now()-start<45000;
  try{
    const mode=await SecureStore.getItemAsync('inference.mode');
    if(!mode||!current()||mode!=='phone'&&mode!==managedMode&&!permittedService(mode,'workers')&&!permittedService(mode,'openrouter'))return;
    const confirm=async()=>{
      try{return current()&&await SecureStore.getItemAsync(webGrantKey)===(mode==='phone'?searchOnly:mode)&&current()&&
        await SecureStore.getItemAsync('inference.mode')===mode&&current();}
      catch{return false;}
    };
    if(await confirm()&&current())return {current,confirm};
  }catch{/* Missing or unreadable permission keeps the request on the phone. */}
}

export async function onlineConversation(input:OnlineInput){
  return requestOnline(input);
}

// An optimization only for a fresh queue of already authorized, independent public reads.
// Never expand a tool, change scope, answer from the plan, or send previous turn context.
export async function researchOrder(questions:string[],input:Pick<OnlineInput,'signal'|'language'|'current'|'privateContext'>){
  if(input.privateContext||questions.length<2||questions.length>8||
      questions.some(q=>!shareable(q)||q.length>150))return;
  const text=questions.map((q,i)=>(i+1)+'. '+q).join(' | ');
  const result=await requestOnline({...input,text,task:'planning'},questions.length);
  if(result?.current())return result.order;
}

// Opaque, one-use continuation. Only the predefined public inputs
// can cross this boundary. A normal turn also retires the test ID.
export type SampleTicket=Readonly<{worker?:WorkerModel;turn:number;service:Service;language:OnlineInput['language'];expires:number}>;
let activeSample:SampleTicket|undefined;
// Private to this coordinator. Never attach the answer to the ticket,
// transfer it with a correction or record it in route diagnostics.
const sampleAnswers=new WeakMap<SampleTicket,string>();
const normalizedAnswer=(text:string)=>text.normalize('NFC').toLowerCase().replace(/[\s\p{P}]+/gu,' ').trim();
export function discardSample(ticket?:SampleTicket){
  if(ticket&&activeSample===ticket)activeSample=undefined;
}
export async function checkService(service:Service,language:OnlineInput['language'],signal:AbortSignal,
    current:()=>boolean,progress:(state:RouteState)=>void,ticket?:SampleTicket,worker?:WorkerModel){
  if((service!=='openrouter'&&service!=='workers')||!['en','hi','mixed'].includes(language)||
     live||playing||signal.aborted||!current()||AppState.currentState!=='active')return;
  worker??=ticket?.worker;
  if(worker&&(service!=='workers'||!workerModels.includes(worker)))return;
  if(ticket&&(ticket.worker!==worker||ticket!==activeSample||ticket.turn!==sequence||ticket.service!==service||
      ticket.language!==language||ticket.expires<=Date.now()||ticket.expires-Date.now()>180000)){
    discardSample(ticket);return;
  }
  const text=(ticket?publicCorrections:publicChecks)[service][language];
  const reply=await requestOnline({text,language,privateContext:false,task:'reasoning',signal,current,progress},undefined,service,ticket,worker);
  if(!reply?.current())return;
  const next=ticket?undefined:Object.freeze({service,language,worker,turn:sequence,expires:Date.now()+180000});
  if(next){
    activeSample=next;sampleAnswers.set(next,normalizedAnswer(reply.answer));
    signal.addEventListener('abort',()=>discardSample(next),{once:true});
  }
  return {...reply,ticket:next};
}

async function requestOnline(input:OnlineInput,planSize?:number,test?:Service,ticket?:SampleTicket,requested?:WorkerModel){
  const {signal,text,language}=input;
  const expected=revision;
  const current=()=>expected===revision&&!signal.aborted&&input.current()&&AppState.currentState==='active'&&
    (!ticket||ticket.expires>Date.now()&&ticket.expires-Date.now()<=180000);
  if(!current()||input.privateContext||!shareable(text))return;
  activeSample=undefined;
  const turn=++sequence;
  playing?.();playing=undefined;
  const entered=performance.now();
  const origin=input.startedAt!==undefined&&Number.isFinite(input.startedAt)&&input.startedAt>=0&&input.startedAt<=entered?
    input.startedAt:entered;
  const elapsed=()=>Math.round(performance.now()-origin);
  const stages:Stages={attempts:[],checks:{},...test?{test}:{}};
  let requestedWorker:WorkerModel|undefined;
  const check=(s:Service,state:Readiness)=>{
    if(!current()||turn!==sequence)return;
    readiness.set(s,{state,at:Date.now(),...(s==='workers'&&requestedWorker?{model:requestedWorker}:{})});
    stages.checks![s]=state;
  };
  const lease=new AbortController();
  live?.abort();
  live=lease;
  const invalidated=()=>{
    if(!signal.aborted&&input.current())input.progress?.('cancelled');
  };
  lease.signal.addEventListener('abort',invalidated,{once:true});
  const cancel=()=>lease.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const valid=()=>current()&&live===lease&&!lease.signal.aborted;
  const failures=new Map<Service,RouteState>();
  let started=0,service:Service|undefined=test,reason:string|undefined;
  const report=(state:RouteState,model?:string,usage?:Usage)=>{
    if(!valid())return;
    if(state==='sending'&&!started)started=performance.now();
    last={state,model,usage,service,reason,stages,excluded:Object.fromEntries(failures),elapsed:started?Math.round(performance.now()-started):undefined};
    input.progress?.(state);
  };
  try{
    const mode=await SecureStore.getItemAsync('inference.mode');
    if(test&&valid()&&!permittedService(mode,test)){
      check(test,'permission required');report('declined');return;
    }
    const managed=mode===managedMode&&!test&&!planSize;
    if(!mode||!managed&&![freeMode,automaticMode,workersMode,workersReview,bothMode].includes(mode)||!valid())return;
    const review=managed||!!test||mode===freeMode||mode===workersReview;
    if(planSize&&(review||mode===workersMode||await SecureStore.getItemAsync(planningKey)!==mode||!valid()))return;
    const port=NativeModules.ArmanOnDevice;
    if(!port?.generationEligibility||!port.cancelGeneration||!port.generationAvailable){
      if(test)check(test,'transport unavailable');
      report('unavailable');return;
    }
    if(!await port.generationAvailable()){
      if(test)check(test,'offline');
      report('offline');if(!test)history.clear();return;
    }
    if(!valid())return;
    const prior=test?undefined:history.read(input.previous,expected);
    const sharing=!managed&&!test&&!planSize&&await SecureStore.getItemAsync(contextKey)===mode;
    const thread=sharing&&review&&await SecureStore.getItemAsync(reviewedThreadKey)===mode;
    const earlier=thread?prior?.earlier:undefined;
    if(earlier?.some(q=>!shareable(q))){history.clear();return;}
    const context=test&&ticket?{service:test,text:publicChecks[test][language],until:ticket.expires}:
      sharing?prior:undefined;
    if(!test&&!sharing)history.clear();
    if(!valid())return;
    const services:Service[]=test?[test]:mode===bothMode?['openrouter','workers']:
      [mode===workersMode||mode===workersReview?'workers':'openrouter'];
    const task=context?'followup':input.task??'conversation';
    const enabled=!test&&services.includes('workers')&&await SecureStore.getItemAsync(workerModelGrant)===mode;
    if(!valid())return;
    // Explicit model selection only in the per-turn review mode.
    // The sample and the automatic release ranking remain independent.
    const manual=!test&&!planSize&&mode===workersReview&&await SecureStore.getItemAsync(reviewedLlamaKey)===mode;
    if(!valid())return;
    const worker=requested??(manual?llama70:enabled?workersChoice(task,language,Date.now(),listenerReviews,8500):gemma);
    requestedWorker=worker;
    const identity=(s:Service)=>s==='workers'?worker:models.openrouter;
    const group=(s:Service)=>[managed?'managed':s,identity(s),task,language].join('/');
    const reasonFor=(code:number):RouteState=>code===429?'quota':code===401||code===403?'credentials':code===402?'cost':'unavailable';
    const adapters=new Map<Service,Adapter>();
    const deadline=performance.now()+(planSize?3000:8500);
    const probeStart=performance.now();
    const probes=await Promise.all(services.map(async(s):Promise<Candidate>=>{
      const candidate:Candidate={service:s,approved:true,cooldown:0,...recent.get(group(s))};
      if(planSize&&s!=='openrouter'||context&&context.service!==s)return candidate;
      const probe='metadata-'+turn+'-'+s;
      let timer:ReturnType<typeof setTimeout>|undefined;
      let stop:(()=>void)|undefined;
      try{
        const cooldown=managed?0:Math.max(backoffs[s],Number(await SecureStore.getItemAsync(retrySlot(s)))||0);
        candidate.cooldown=cooldown;
        if(cooldown>Date.now()){check(s,'rate limited');failures.set(s,'quota');return candidate;}
        let probing=true;
        const adapter=managed?managedAdapter(probe,text,language,()=>valid()&&probing):
          await adapterFor(s,port,probe,worker);
        if(!adapter){check(s,'missing access');failures.set(s,'credentials');return candidate;}
        if(!valid()||performance.now()>=deadline||ticket&&ticket.expires<=Date.now())return candidate;
        const retired=new Promise<number>(resolve=>{
          stop=()=>{probing=false;port.cancelGeneration(probe);resolve(0);};
          timer=setTimeout(()=>{check(s,'timed out');stop?.();},planSize?1300:3200);
          lease.signal.addEventListener('abort',stop,{once:true});
        });
        const result=await Promise.race([adapter.available(),retired]);
        const status=typeof result==='number'?result:result.code;
        if(!valid())return candidate;
        if(status!==0||!stages.checks?.[s])check(s,readinessFor(status));
        if(status!==200){
          failures.set(s,reasonFor(status));
          if(!managed&&(status===429||status===503))await pause(s,typeof result==='number'?undefined:result.retrySeconds);
          return candidate;
        }
        if(!valid())return candidate;
        if(s==='workers')candidate.worker=worker;
        candidate.proof={model:identity(s),free:true,expires:Date.now()+45000};
        adapters.set(s,adapter);
      }catch{check(s,'transport unavailable');failures.set(s,'unavailable');}
      finally{
        clearTimeout(timer);
        if(stop)lease.signal.removeEventListener('abort',stop);
      }
      return candidate;
    }));
    if(!valid())return;
    stages.preflightMs=Math.round(performance.now()-probeStart);
    const ranked=rankProviders(probes,{task,language,characters:text.length+(context?.text.length??0)+(earlier?.join().length??0),
      structured:task==='planning',budget:deadline-performance.now()},Date.now(),managed?[]:listenerReviews);
    if(!ranked.length){service=context?.service??services[0];report(failures.get(service)??'unavailable');return;}
    for(const [i,candidate] of ranked.entries()){
      const adapter=adapters.get(candidate.service)!;
      const requestId=turn+'-'+i;
      service=adapter.service;
      const active=()=>valid()&&candidate.proof!.expires>Date.now()&&(!context||context.until>Date.now());
      if(!active())return;
      reason=(i?'Recovery · ':'')+task+' · '+language+' · '+candidate.reason;
      const retry=!test&&mode===bothMode&&!context&&!i&&ranked.length>1;
      const budget=review?7500:Math.floor(deadline-performance.now());
      if(budget<900){report('unavailable');return;}
      const attempt:Attempt={service,requestedModel:identity(service)};
      stages.attempts.push(attempt);
      let temporary=false,begin=0;
      let allowCheck=!planSize&&!review&&await SecureStore.getItemAsync(reviewGrantKey)===mode;
      if(!active())return;
      const channel:Provider={
        stoppedAt:stage=>{if(active())attempt.failure=stage;},
        firstContent:()=>{if(active())attempt.contentMs??=elapsed();},
        planSize,workersModel:service==='workers'?worker:undefined,approvedContext:context?.text,reviewedQuestions:earlier,
        status:(state,model)=>{
          if(!valid())return;
          if(state==='received')attempt.parsedMs=elapsed();
          else if(state==='rejected')attempt.failure??='response format';
          else if(state==='declined')attempt.failure='permission';
          else if(state==='quota')attempt.failure='rate limit';
          else if(state==='cost')attempt.failure='cost';
          else if(state==='credentials')attempt.failure='access';
          else if(state==='unavailable'||state==='offline')attempt.failure??='transport';
          if(state==='sending')begin=performance.now();
          if(temporary)failures.set(adapter.service,state);
          if(!retry||!temporary||state!=='unavailable'&&state!=='quota')report(state,model);
        },
        consent:async(value,abort)=>{
          if(!review){stages.consentMs=0;return active();}
          const before=performance.now();
          try{return await disclosure(value,abort,adapter.service,!managed&&!planSize,()=>{allowCheck=true;},worker,managed);}
          finally{stages.consentMs=Math.round(performance.now()-before);}
        },
        complete:async(body,child,chunk)=>{
          const checking=attempt.parsedMs!==undefined;
          const id=checking?requestId+'-check':requestId;
          if(checking&&(!allowCheck||attempt.reviewRequestMs!==undefined||
             !review&&await SecureStore.getItemAsync(reviewGrantKey)!==mode))return {code:0};
          if(!active()||child.aborted)return {code:0};
          if(!test&&context&&(await SecureStore.getItemAsync(contextKey)!==mode||
             thread&&await SecureStore.getItemAsync(reviewedThreadKey)!==mode)){
            history.clear();attempt.failure='permission';return {code:0};
          }
          if(!test&&service==='workers'&&worker!==gemma&&await SecureStore.getItemAsync(manual?reviewedLlamaKey:workerModelGrant)!==mode)return {code:0};
          if(await SecureStore.getItemAsync('inference.mode')!==mode||!active()||child.aborted)return {code:0};
        // Promise results and native events may reach JS on separate
        // queues. A successful status does not prove the last chunk
        // arrived. Wait only inside the original provider deadline.
        let count=0,expectedChunks:number|undefined,failed=false;
        let done!:()=>void;
        const drained=new Promise<void>(resolve=>{done=resolve;});
        const stop=()=>{
          // The attempt deadline can expire while the native promise is still pending.
          // Never treat a broken stream or a cancelled owner as a retryable timeout.
          if(child.aborted&&active()&&!failed&&!count)temporary=true;
          if(active())attempt.failure??=failed?'incomplete stream':count?'incomplete stream':'deadline';
          done();listener.remove();port.cancelGeneration(id);
        };
        const listener=DeviceEventEmitter.addListener('ArmanGenerationChunk',event=>{
          if(event?.id!==id||!valid()||child.aborted||failed)return;
          if(event.index!==count||count>=65536||expectedChunks!==undefined&&count>=expectedChunks){
            failed=true;
            stop();
            return;
          }
          if(!checking)attempt.firstChunkMs??=elapsed();
          count++;
          chunk(event.data);
          if(count===expectedChunks)done();
        });
        child.addEventListener('abort',stop,{once:true});
        try{
          if(checking)attempt.reviewRequestMs=elapsed();
          else attempt.requestMs=elapsed();
          const response=await adapter.dispatch(id,body);
          if(child.aborted||!active())return {code:0};
          if(checking)attempt.reviewHttp=response.code;
          else {attempt.http=response.code;attempt.transportMs=elapsed();}
          if(checking){
            if(response.code===429)attempt.failure='rate limit';
            if(response.code===402)attempt.failure='cost';
            if(response.code===401||response.code===403)attempt.failure='access';
          }
          if(response.code===415)attempt.failure='response format';
          if([400,422].includes(response.code))attempt.failure='parameters';
          if([404,424].includes(response.code))attempt.failure='model';
          if([408,504].includes(response.code))attempt.failure='deadline';
          if([400,401,402,403,404,408,422,424,429,504].includes(response.code))
            check(adapter.service,readinessFor(response.code));
          // This endpoint returns one bounded completion, never SSE.
          // proposeOnline parses the same strict schema and zero-cost receipt.
          if(managed)return response;
          if(response.code===200){
            const n=response.chunks??0;
            if(!Number.isSafeInteger(n)||n<1||n>65536||count>n||failed){
              attempt.failure='incomplete stream';return {code:502};
            }
            expectedChunks=n;
            if(count<n&&!child.aborted)await drained;
            if(count!==n||failed||child.aborted||!valid())return {code:502};
          }
          if(response.code===429||response.code===503)await pause(adapter.service,response.retrySeconds);
          temporary=!failed&&!count&&[429,502,503,504].includes(response.code);
          return response;
        }catch{
          if(!child.aborted)temporary=!failed&&!count;
          return {code:503};
        }finally{listener.remove();child.removeEventListener('abort',stop);}
        },
      };
      const draft=await proposeOnline({...input,signal:lease.signal,current:active},channel,retry?Math.min(4400,budget):budget);
      if(!active())return;
      if(!draft){
        if(temporary&&!failures.has(service))failures.set(service,'unavailable');
        if(!test&&temporary)recent.set(group(service),{failures:(candidate.failures??0)+1});
        if(retry&&temporary&&deadline-performance.now()>900)continue;
        if(retry&&temporary)report('unavailable');
        return;
      }
      // No model history or ordinary setting can silently authorize a
      // second request. Use only the approved pair and this service's
      // public reply. The verdict never enters the conversation.
      const checkAnswer:ReviewPort|undefined=allowCheck&&!planSize&&shareable(draft.answer)?
        async(task,ms)=>{
          if(!active()||attempt.reviewRequestMs!==undefined)return;
          let stop:CheckStop='unavailable';
          attempt.reviewPath='same service';
          const evaluated=await checkOnline(task,channel,lease.signal,ms,reason=>{
            stop=reason;
            // A parser abort can precede the native promise. Keep its
            // precise cause instead of reporting a broken connection.
            if(!active())return;
            if(reason==='cost')attempt.failure='cost';
            else if(reason==='truncated')attempt.failure='output cutoff';
            else if(reason==='deadline')attempt.failure='deadline';
            else if(reason==='missing')attempt.failure='missing content';
          });
          if(!active())return;
          if(!evaluated)return {stop};
          attempt.reviewModel=evaluated.model;
          attempt.reviewCost=evaluated.usage.cost;
          return evaluated.answer;
        }:undefined;
      if(ticket&&sampleAnswers.get(ticket)===normalizedAnswer(draft.answer)){
        attempt.failure='answer review';attempt.review='partial';attempt.reviewPath='integrity';attempt.reviewedMs=elapsed();
        report('rejected',draft.model,draft.usage);return;
      }
      const remaining=(review?begin+budget:deadline)-performance.now();
      const answer=planSize?draft.answer:await reviewPublicProse(draft.answer,language,text,lease.signal,
        remaining,draft.kind!=='conversation',earlier?.length?[...earlier,context!.text].join('\n'):context?.text,stage=>{
          if(active()){
            attempt.review=stage;attempt.reviewedMs=elapsed();
          }
        },checkAnswer,path=>{if(active())attempt.reviewPath=path;});
      if(!active())return;
      if(planSize?!draft.order:!answer){
        if(!planSize&&!test&&['contradicted','uncertain','off-topic','safety','method'].includes(attempt.review??''))
          input.disputed?.();
        attempt.failure??='answer review';
        report(attempt.failure==='cost'?'cost':'rejected',draft.model,draft.usage);return;
      }
      if(!active())return;
      if(performance.now()>=(review?begin+budget:deadline)){
        attempt.failure='deadline';report('unavailable',draft.model,draft.usage);return;
      }
      if(!test)recent.set(group(service),{latency:Math.round(performance.now()-begin),failures:0});
      attempt.acceptedMs=elapsed();
      report('online',draft.model,draft.usage);
      const provider=service;
      const publishable=()=>sequence===turn&&current()&&(!context||context.until>Date.now());
      // Journal publication changes the listener history. Bind subsequent
      // callbacks to this approval and turn, never to the mutable journal.
      let finished=false;
      const deadlineMs=context?.until??Infinity;
      const alive=()=>!finished&&turn===sequence&&expected===revision&&!signal.aborted&&
        Date.now()<deadlineMs&&AppState.currentState==='active';
      // This is a capability for a separate user-confirmed search, not
      // permission to export the answer, a follow-up or the conversation.
      let publishedAt:number|undefined,grantedAt=0,used=false,interrupted=false;
      const sourceQuestion:SourceQuestion=(consume=false)=>{
        if(used||interrupted||publishedAt===undefined||signal.aborted||turn!==sequence||
           expected!==revision||AppState.currentState!=='active')return;
        const age=Date.now()-publishedAt;
        if(age<0||age>=180000||performance.now()-grantedAt>=180000){used=true;return;}
        if(consume)used=true;
        return text;
      };
      const playback:RoutePlayback={
        ...(!test&&!planSize&&!context&&!input.previous?{sourceQuestion}:{}),
        current:alive,
        started:()=>{if(alive())stages.playbackMs??=elapsed();},
        caption:range=>{
          if(!alive()||range&&stages.playbackMs===undefined)return;
          const at=elapsed();
          stages.captionMs??=at;
          if(range)stages.rangeMs??=at;
        },
        finish:ok=>{
          if(finished)return;
          if(ok&&alive()&&stages.playbackMs!==undefined)stages.completedMs=elapsed();
          else {
            interrupted=true;stages.interrupted=true;
            if(sharing&&turn===sequence)history.clear();
            if(activeSample?.turn===turn)activeSample=undefined;
          }
          finished=true;
        },
        watch:stop=>{
          if(!alive()){stop();return ()=>{};}
          playing=stop;
          signal.addEventListener('abort',stop,{once:true});
          return ()=>{signal.removeEventListener('abort',stop);if(playing===stop)playing=undefined;};
        },
      };
      return {playback,deadlineMs,answer:answer!,order:draft.order,model:draft.model,provider:managed?"Arman online":titles[provider],current:publishable,
        accept:()=>{
          if(!publishable()||publishedAt!==undefined)return;
          publishedAt=Date.now();grantedAt=performance.now();
          if(sharing)history.keep(text,provider,expected,Date.now(),thread&&!!prior);
        }};
    }
  }catch{report('unavailable');return;}
  finally{
    lease.signal.removeEventListener('abort',invalidated);
    signal.removeEventListener('abort',cancel);
    if(live===lease)live=undefined;
  }
}
