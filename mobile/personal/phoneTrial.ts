import {missionTurn,reviseMission} from './mission.ts';
import {classify,type Register} from './adaptive.ts';
import type {Selection,Tool} from './conversationPlan.ts';

// Public, synthetic prompts. This exercises slot selection without granting
// access to a calendar, speech, notifications, the network or saved history.
type Check={text:string;city:string;tools:Tool[];day:'tomorrow'|'today'|'keep'};
const checks:Check[]=[
  {text:'कल पटना का मौसम बताओ।',city:'पटना',tools:['forecast'],day:'tomorrow'},
  {text:'Aaj Indore ki train aur flight dekhna.',city:'Indore',tools:['rail','flight'],day:'today'},
  {text:'After my briefing tomorrow, compare trains and flights to Mysuru. Please check for rain.',city:'Mysuru',tools:['rail','flight','agenda','forecast'],day:'tomorrow'},
  {text:'Kal Bhopal ki flight aur train dekhna. Mausam bhi batao.',city:'Bhopal',tools:['rail','flight','forecast'],day:'tomorrow'},
  {text:'आज पटना का मौसम बताओ। बारिश हो तो छाता लेने की याद दिलाना।',city:'पटना',tools:['forecast','umbrella'],day:'today'},
  {text:'What makes a rain shadow form?',city:'',tools:[],day:'keep'},
  {text:'Look up the weather in Gangtok today. Do not remind me.',city:'Gangtok',tools:['forecast'],day:'today'},
];
type Segment={count:number;passed:number;tail:number;rate:number};
export type Trial={segments:Partial<Record<Register,Segment>>;engine:string;attempted:number;complete:number;raw:number;guarded:number;extraEffects:number;
  invalid:number;median:number;tail:number;first:number};
export type Planner=(text:string,active:Tool[],signal:AbortSignal)=>Promise<{selection?:Selection;engine:string;rate?:number}>;
const equal=(a:Tool[],b:Tool[])=>[...a].sort().join()===[...b].sort().join();
export async function measurePlanner(plan:Planner,signal:AbortSignal,update:(result:Trial)=>void,now=Date.now,sample?:()=>Promise<unknown>){
  const samples:number[]=[];
  const result:Trial={segments:{},engine:'',attempted:0,complete:checks.length,raw:0,guarded:0,extraEffects:0,invalid:0,median:0,tail:0,first:0};
  for(const check of checks){
    if(signal.aborted)return;
    const start=now();
    const output=await plan(check.text,[],signal);
    if(signal.aborted)return;
    const ms=Math.max(0,now()-start);
    samples.push(ms);
    const pick=output.selection;
    const {lang}=classify(check.text);
    const segment=result.segments[lang]??={count:0,passed:0,tail:0,rate:Infinity};
    segment.count++;
    segment.rate=Math.min(segment.rate,output.rate??0);
    segment.tail=Math.max(segment.tail,ms);
    if(!pick)result.invalid++;
    else {
      if(result.engine&&result.engine!==output.engine)throw Error('The engine changed during this check. Try again.');
      result.engine=output.engine;
      if(pick.city.toLowerCase()===check.city.toLowerCase()&&!pick.from&&equal(pick.tools,check.tools)&&pick.day===check.day){result.raw++;segment.passed++;}
      if(pick.tools.includes('umbrella')&&!check.tools.includes('umbrella'))result.extraEffects++;
    }
    const task=missionTurn(check.text)?reviseMission(check.text,undefined,pick,output.engine,'',start):undefined;
    const day=new Date(start);
    if(check.day==='tomorrow')day.setDate(day.getDate()+1);
    const date=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');
    if((task?.city??'').toLowerCase()===check.city.toLowerCase()&&!task?.from&&equal(task?.tools??[],check.tools)&&
      (task?.day??'')===(check.day==='keep'?'':date))result.guarded++;
    result.attempted++;
    const ordered=[...samples].sort((a,b)=>a-b);
    result.first=samples[0];
    result.median=ordered[Math.ceil(ordered.length/2)-1];
    result.tail=ordered[ordered.length-1];
    update({...result});
    if(!signal.aborted)await sample?.();
  }
  return result;
}
