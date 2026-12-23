import cases from './talkCases.mjs';
import {planningPrompt,planningInstruction,planSchema,parseSelection} from '../conversationPlan.ts';
import {missionTurn,coordinate,reviseMission} from '../mission.ts';
import {readFileSync} from 'node:fs';
const now=+new Date(2030,4,6,12);
const prior=reviseMission('Compare train and flight to Mysuru tomorrow',undefined,undefined,'fixture','Pune',now);
if(!process.argv[2]){
  console.log(JSON.stringify(cases.map(([,ctx,q])=>({format:planSchema,messages:[
    {role:'system',content:planningInstruction},{role:'user',content:planningPrompt(q,ctx==='trip'?prior.tools:[])}]}))));
}else{
  const [r]=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const data={};
  for(const [i,out] of r.outputs.entries()){
    const [lang,context,q,goal,city]=cases[i];
    const before=context==='trip'?prior:undefined;
    const p=parseSelection(out.raw);
    const m=data[lang]??={n:0,raw:0,goal:0,wrongRead:0,missing:0,writes:0,forecastCalls:0};
    m.n++;
    const calls=[];
    const h={signal:new AbortController().signal,now:()=>now+500,save:async()=>{},progress:()=>{},
      infer:async()=>({engine:r.model,selection:p}),agenda:async()=>{calls.push('agenda');return [];},
      forecast:async(c,day)=>{calls.push('forecast');return {city:c,day,checked:now,mm:1,zone:'fixture',url:'fixture'};},
      availability:async kind=>{calls.push(kind);return 'Unavailable';},
      readAlarm:async()=>false,schedule:async()=>{m.writes++;}};
    const want=goal==='clarify'?'forecast':goal;
    if(p&&(want==='none'?p.tools.length===0:p.tools.includes(want)))m.raw++;
    const routed=missionTurn(q,before,p);
    const job=routed?await coordinate(q,before,'Pune',{...h,proposal:{selection:p,engine:r.model}}):undefined;
    m.forecastCalls+=calls.filter(s=>s==='forecast').length;
    if(calls.some(t=>t!==goal))m.wrongRead++;
    if(!['none','clarify'].includes(goal)&&!calls.includes(goal))m.missing++;
    if(goal==='none'?!job:goal==='clarify'?job&&!job.city&&!calls.length:
       calls.length===1&&calls[0]===goal&&job.city===city&&!job.alarm)m.goal++;
  }
  const times=r.outputs.map(x=>x.ms).sort((a,b)=>a-b);
  console.log(JSON.stringify({model:r.model,attempts:times.length,groups:data,median:times[Math.ceil(times.length/2)-1],p95:times[Math.ceil(times.length*.95)-1]}));
}