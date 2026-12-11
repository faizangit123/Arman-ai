import {AppRegistry,NativeModules,PermissionsAndroid} from 'react-native';
import * as Notifications from 'expo-notifications';
import {openDatabase} from './assistant';
import {listFacts} from './factStore';
import {mailJobs} from './mailJobs';
import {goalHistory,recoverAvailableGoals} from './goalRunner';
import {labels,stateOf,type Goal} from './goalPlan';
import type {Appointment} from './DayAgenda';

const worker=NativeModules.ArmanMailWork;
const hour=3600000;
export type DeskItem={key:string;title:string;detail:string;group:'Needs attention'|'Coming up'|'In progress'|'Completed';rank:number;at:number;goal?:string;meeting?:Appointment;memory?:boolean;reminder?:boolean;mailId?:number};
export type Desk={items:DeskItem[];issues:string[];checked:number};
const clock=(at:number)=>new Date(at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
const when=(at:number)=>new Date(at).toLocaleDateString(undefined,{weekday:'short'})+' '+clock(at);
export function goalItem(goal:Goal):DeskItem|undefined{
  if(goal.cancelled)return;
  const status=stateOf(goal);
  const waiting=goal.nodes.find(n=>n.state==='review'||n.state==='blocked');
  const current=goal.nodes.find(n=>n.state==='running'||n.state==='queued');
  const finished=goal.nodes.filter(n=>n.state==='done');
  const at=Math.max(goal.created,...finished.map(n=>n.finished??0));
  const detail=!goal.reviewedPlan?'Review the proposed data sources':current?labels[current.tool]:waiting?waiting.text:
    finished.filter(n=>['save','remind','draft'].includes(n.tool)).map(n=>n.text).join(' · ')||finished.length+' steps verified';
  const group=status.startsWith('Completed')?'Completed':status==='In progress'?'In progress':'Needs attention';
  return {key:'goal-'+goal.id+'-'+status,title:goal.request,detail:detail.slice(0,240),group,rank:group==='Needs attention'?75:group==='In progress'?55:5,at,goal:goal.id};
}
export async function readDesk():Promise<Desk>{
  const now=Date.now(),items:DeskItem[]=[],issues:string[]=[];
  async function source(label:string,read:()=>Promise<void>){
    try{await read();}catch{issues.push(label+' unavailable');}
  }
  await Promise.all([
    source('Goals',async()=>{for(const g of await goalHistory()){const item=goalItem(g);if(item)items.push(item);}}),
    source('Mail tasks',async()=>{
      for(const job of (await mailJobs()).slice(0,24)){
        if(job.state==='cancelled')continue;
        const group=job.state==='submitted'||job.state==='reply received'?'Completed':job.state==='waiting'?'Coming up':job.state==='checking'?'In progress':'Needs attention';
        const at=job.nextCheck??job.due;
        items.push({key:'mail-'+job.id+'-'+job.state,title:job.review.subject||'Email task',group,at,mailId:job.id,
          rank:group==='Needs attention'?78:group==='Completed'?5:52,detail:(job.kind==='send'?'Scheduled email':'Reply check')+' · '+job.state+(job.state==='waiting'?' · '+when(at):'')+(job.detail?' · '+job.detail:'')});
      }
    }),
    source('Calendar',async()=>{
      if(!await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALENDAR)){issues.push('Calendar access is off');return;}
      const rows:Appointment[]=(await NativeModules.ArmanApps.dayAgenda(now,now+24*hour));
      const timed=rows.filter(e=>!e.allDay&&e.end>now).sort((a,b)=>a.start-b.start);
      for(const event of timed.slice(0,12)){
        const overlaps=timed.filter(other=>other!==event&&other.start<event.end&&other.end>event.start);
        const imminent=event.start<=now+hour;
        items.push({key:'event-'+event.id+'-'+event.start+'-'+event.end+'-'+overlaps.map(e=>e.id).join('-'),title:event.title,
          detail:when(event.start)+'–'+clock(event.end)+(event.place?' · '+event.place:'')+(overlaps.length?' · Overlaps '+overlaps.map(e=>e.title).join(', '):''),
          group:overlaps.length?'Needs attention':'Coming up',rank:overlaps.length?92:imminent?85:50,at:event.start,meeting:event});
      }
    }),
    source('Commitments',async()=>{
      for(const f of await listFacts()){
        if(f.kind!=='commitment'||!f.due||f.due>now+24*hour)continue;
        items.push({key:'commitment-'+f.id+'-'+f.due,title:f.value,detail:(f.due<now?'Past due · ':'Due ')+when(f.due),
          group:f.due<now+hour?'Needs attention':'Coming up',rank:f.due<now?90:65,at:f.due,memory:true});
      }
    }),
    source('Reminders',async()=>{
      for(const r of await Notifications.getAllScheduledNotificationsAsync()){
        const at=Number(r.content.data?.at);
        if(r.content.title!=='Arman reminder'||!Number.isFinite(at)||at<now||at>now+24*hour)continue;
        items.push({key:'reminder-'+r.identifier,title:r.content.body??'Reminder',detail:'Android reminder · '+when(at),group:'Coming up',rank:60,at,reminder:true});
      }
    }),
  ]);
  items.sort((a,b)=>b.rank-a.rank||(a.group==='Completed'?b.at-a.at:a.at-b.at)||a.key.localeCompare(b.key));
  return {items,issues,checked:now};
}
export function readout(desk:Desk){
  const groups=['Needs attention','In progress','Coming up','Completed'] as const;
  const lines=groups.flatMap(group=>{
    const matches=desk.items.filter(row=>row.group===group);
    return matches.length?[group+' ('+matches.length+'). '+matches.slice(0,2).map(row=>row.title+'. '+row.detail).join('. ')]:[];
  });
  return [...(lines.length?lines:['No current goals, timed events, commitments or reminders were found.']),...desk.issues].join('\n');
}
export const watchEnabled=():Promise<boolean>=>worker.watchEnabled();
export async function setWatch(enabled:boolean){
  if(enabled&&!(await Notifications.requestPermissionsAsync()).granted)throw Error('Allow Android notifications to receive follow-ups. You can still read your overview.');
  const actual:boolean=await worker.setWatch(enabled);
  if(actual!==enabled)throw Error('Android did not confirm the follow-up schedule.');
  return actual;
}
async function watchStore(){
  const db=await openDatabase();
  await db.execAsync('CREATE TABLE IF NOT EXISTS desk_watch(slot INTEGER PRIMARY KEY CHECK(slot=1),checked INTEGER NOT NULL,brief TEXT NOT NULL); CREATE TABLE IF NOT EXISTS desk_alerts(item TEXT PRIMARY KEY,issued INTEGER NOT NULL);');
  return db;
}
export async function lastWatch(){
  return (await watchStore()).getFirstAsync<{checked:number;brief:string}>('SELECT checked,brief FROM desk_watch WHERE slot=1');
}
async function inspect(){
  if(!await watchEnabled())return;
  await recoverAvailableGoals();
  const desk=await readDesk(),db=await watchStore();
  if(!await watchEnabled())return;
  await db.runAsync('INSERT OR REPLACE INTO desk_watch(slot,checked,brief) VALUES(1,?,?)',desk.checked,readout(desk));
  const now=Date.now();
  await db.runAsync('DELETE FROM desk_alerts WHERE issued<?',now-7*24*hour);
  if(!(await Notifications.getPermissionsAsync()).granted||!(await NativeModules.ArmanApps.presenceStatus()).eligible)return;
  if(await db.getFirstAsync('SELECT item FROM desk_alerts WHERE issued>? LIMIT 1',now-hour))return;
  for(const item of desk.items.filter(row=>row.group==='Needs attention'||(row.meeting&&row.at<=now+hour))){
    const claim=await db.runAsync('INSERT OR IGNORE INTO desk_alerts(item,issued) VALUES(?,?)',item.key,now);
    if(!claim.changes)continue;
    try{
      if(!await watchEnabled()){await db.runAsync('DELETE FROM desk_alerts WHERE item=?',item.key);return;}
      await Notifications.scheduleNotificationAsync({identifier:'arman-watch-'+item.key,content:{title:'Arman follow-up',body:'Your personal overview has an item to review.',data:{armanDesk:true}},trigger:null});
    }catch(e){await db.runAsync('DELETE FROM desk_alerts WHERE item=?',item.key);throw e;}
    break;
  }
}
let scanning:Promise<void>|undefined;
export function inspectWatch(){return scanning??=(inspect().finally(()=>{scanning=undefined;}));}
AppRegistry.registerHeadlessTask('ArmanPersonalWatch',()=>async({token}:{token:string})=>{
  try{await inspectWatch();worker.finish(token,false);}catch{worker.finish(token,true);}
});
