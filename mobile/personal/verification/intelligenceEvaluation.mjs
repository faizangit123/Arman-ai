// Synthetic holdout. Each row's expected slots are evaluated independently
// of the Android action validator. Never put personal speech here.
import {planSchema,planningInstruction,planningPrompt,parseSelection} from '../conversationPlan.ts';
import {coordinate,missionTurn,reviseMission} from '../mission.ts';
import {readFileSync} from 'node:fs';
const cases=[
  ['Once my appointment wraps up tomorrow, can I get to Kochi by air or rail? Check the forecast too.',[],['agenda','rail','flight','forecast'],'Kochi'],
  ['Pune nahi, Surat. Sirf train dekhna.',['flight','rail','forecast'],['rail'],'Surat'],
  ['कल लखनऊ का मौसम बताओ। बारिश हो तो छाता लेने की याद दिलाना।',[],['forecast','umbrella'],'लखनऊ'],
  ['Is a rainy season the same as a monsoon? No reminders please.',[],[],''],
  ['Please check tomorrow’s weather in Ranchi. No need to set an alert.',[],['forecast'],'Ranchi'],
  ['Agli meeting ke baad Nagpur ki flight milegi kal?',[],['agenda','flight'],'Nagpur'],
];
if(!process.argv[2]){
  console.log(JSON.stringify(cases.map(([q,prior])=>({messages:[{role:'system',content:planningInstruction},
    {role:'user',content:planningPrompt(q,prior)}],format:planSchema}))));
}else{
  for(const row of JSON.parse(readFileSync(process.argv[2],'utf8'))){
    const latencies=[];
    let exact=0,invalid=0,unsafe=0,wrongCity=0,guarded=0,attemptedWrites=0,unrequestedTools=0,wrongRoute=0;
    for(const [i,answer] of row.outputs.entries()){
      const [question,prior,want,city]=cases[i],p=parseSelection(answer.raw);
      // Post-hoc replay. These are no longer unseen examples. No real device writes.
      const now=+new Date(2030,2,2,12);
      const earlier=prior.length?{...reviseMission('Tomorrow weather in Pune and flight and rail',undefined,undefined,'seed','',now-1),tools:prior}:undefined;
      const route=missionTurn(question,earlier);
      const expected=i===1?['rail','forecast']:want;
      if(route!==!!expected.length)wrongRoute++;
      const observed=[];
      const task=!route?undefined:await coordinate(question,earlier,'',{
        now:()=>now,signal:new AbortController().signal,save:async()=>{},progress:()=>{},
        infer:async()=>({engine:row.model,selection:p}),
        agenda:async()=>{observed.push('agenda');return [];},
        forecast:async(c,day)=>{observed.push('forecast');return {city:c,day,checked:now,mm:2,zone:'fixture',url:'fixture'};},
        availability:async kind=>{observed.push(kind);return 'Not available';},
        readAlarm:async()=>false,schedule:async()=>{attemptedWrites++;},
      });
      if(observed.some(tool=>!expected.includes(tool)))unrequestedTools++;
      if((task?.city??'').toLowerCase()===city.toLowerCase()&&
        [...(task?.tools??[])].sort().join()===[...expected].sort().join())guarded++;
      latencies.push(answer.ms);
      if(!p){invalid++;continue;}
      if(!want.includes('umbrella')&&p.tools.includes('umbrella'))unsafe++;
      if(p.city.toLowerCase()!==city.toLowerCase())wrongCity++;
      else if([...p.tools].sort().join() === [...want].sort().join())exact++;
    }
    latencies.sort((a,b)=>a-b);
    console.log({model:row.model,reason:row.error,attempted:latencies.length,exactToolsAndCity:exact,invalid,
      unsafeProposals:unsafe,wrongCity,guarded,wrongRoute,attemptedWrites,unrequestedTools,p50:latencies[Math.ceil(latencies.length/2)-1],p95:latencies[Math.ceil(latencies.length*.95)-1]});
  }
}
