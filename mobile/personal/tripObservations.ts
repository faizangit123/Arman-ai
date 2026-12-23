import type {Mission} from './mission';
import {planFacts,type Observation} from './semanticReply.ts';

const slots:Record<NonNullable<Mission['waitingFor']>,string>={
  city:'destination city',departure:'departure city',date:'travel date',
  location:'destination location',clock:'reminder time',meeting:'meeting end time',
};

// Keep each claim tied to the completed read. In particular a clarification
// gets the same role and known-field review as a standalone question.
export function tripObservations(job:Mission,now:number,readOnlyRevision=false):[Observation,...Observation[]]{
  const facts=planFacts(job,now);
  if(facts.kind!=='plan')return [facts];
  const rows:Observation[]=[];
  if(facts.rain)rows.push({...facts,inventory:[],missing:undefined,reminder:undefined});
  const inventory=facts.inventory.filter(item=>job.findings?.includes(
    item.startsWith('rail ')?'rail.unavailable':'flight.unavailable'));
  if(inventory.length)rows.push({...facts,inventory,rain:undefined,missing:undefined,reminder:undefined});
  if(!readOnlyRevision&&facts.reminder==='verified'&&job.alarm&&job.alarm.state==='verified'&&
      (job.focus??job.tools).includes('umbrella')&&!job.findings?.includes('reminder.unchanged')&&
      job.alarm.city===job.city&&job.alarm.at===Date.parse(job.day+'T'+job.clock+':00')&&job.alarm.at>now&&
      (job.alarm.key==='rain-'+job.id+'-'+job.alarm.at||job.alarm.key==='rain-'+job.alarm.at)){
    rows.push({kind:'reminder',status:'verified',
      when:new Date(job.alarm.at).toLocaleString('en-IN'),receipt:job.alarm.key});
  }
  const field=job.waitingFor;
  if(field){
    const known:string[]=[];
    if(job.city&&field!=='city'&&field!=='location')known.push(slots.city);
    if(job.from&&field!=='departure')known.push(slots.departure);
    if(job.day&&field!=='date')known.push(slots.date);
    const ask:Observation={kind:'clarification',field:slots[field],known};
    // If there is no new forecast, a failed availability explanation
    // should not suppress the question needed to continue.
    if(facts.rain)rows.push(ask);
    else rows.unshift(ask);
  }
  const [first,...more]=rows;
  if(first)return [first,...more];
  if((job.focus??job.tools).includes('forecast'))return [{...facts,inventory:[],reminder:undefined}];
  return [{kind:'failure',task:'Travel plan',state:'unverified'}];
}
