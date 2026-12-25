import type {SQLiteDatabase} from 'expo-sqlite';
import {matchingAlert,reviewedTime,validateAlert} from './meetingReminder';
import {readOccurrence} from './meetingPrep';
import * as Notifications from 'expo-notifications';
import {PhoneAccessNeeded,type ReminderSpec} from './phoneAccess';



let database: Promise<SQLiteDatabase> | undefined;
export function openDatabase() {
  return database ??= (async () => {
    const {openDatabaseAsync}=await import('expo-sqlite');
    const db = await openDatabaseAsync('personal.db');
    await db.execAsync(`CREATE TABLE IF NOT EXISTS prep_files(name TEXT PRIMARY KEY, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS memory(id INTEGER PRIMARY KEY, body TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, role TEXT NOT NULL, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS phone_activity(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, task TEXT NOT NULL, outcome TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS personal_lists(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,name_key TEXT NOT NULL UNIQUE,touched INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS meeting_lists(event_id TEXT NOT NULL,starts INTEGER NOT NULL,list_id INTEGER NOT NULL UNIQUE,PRIMARY KEY(event_id,starts));
      CREATE TABLE IF NOT EXISTS personal_list_items(id INTEGER PRIMARY KEY AUTOINCREMENT,list_id INTEGER NOT NULL,body TEXT NOT NULL,body_key TEXT NOT NULL,done INTEGER NOT NULL DEFAULT 0,UNIQUE(list_id,body_key));
      CREATE TABLE IF NOT EXISTS personal_list_focus(slot INTEGER PRIMARY KEY,list_id INTEGER NOT NULL);`);
    return db;
  })().catch(error => { database = undefined; throw error; });
}

export type Message = {engine?:string;listenerScope?:string;listenerOnly?:boolean;partialResult?:boolean;validUntil?:number;interfaceOnly?:boolean;role: 'user' | 'model'; body: string; at?:number; receipt?:{task:string;outcome:string;engine?:string;listId?:number;goalId?:string;deskKey?:string;routineId?:number;proposal?:import('./deviceCall').DeviceCall}};
export async function messages(): Promise<Message[]> {
  const db = await openDatabase();
  return db.getAllAsync('SELECT role,body FROM (SELECT * FROM chat ORDER BY id DESC LIMIT 60) ORDER BY id');
}

export async function remember(body: string,current:()=>boolean=()=>true) {
  const text = body.trim();
  if (!text || text.length > 4000) throw Error('Enter a note of up to 4,000 characters.');
  const db = await openDatabase();
  if(!current())throw Error('Note interrupted.');
  await db.runAsync('INSERT OR IGNORE INTO memory(body) VALUES (?)', text);
  if (!await db.getFirstAsync('SELECT id FROM memory WHERE body=?', text)) throw Error('Could not verify the saved note.');
  return {verified:true as const};
}
export async function readNoteCount(){
  const db=await openDatabase();
  const result=await db.getFirstAsync<{count:number}>('SELECT COUNT(*) AS count FROM memory');
  if(!result||!Number.isSafeInteger(result.count)||result.count<0)throw Error('No note count receipt');
  return result.count;
}
export async function readNoteRows() {
  const db = await openDatabase();
  return db.getAllAsync<{body:string}>('SELECT body FROM memory ORDER BY id DESC LIMIT 30');
}
export async function recall() {
  return (await readNoteRows()).map(note=>note.body).join('\n') || 'Your phone memory is empty.';
}

export async function remind(body: string, date: Date) {
  if (!body.trim() || !Number.isFinite(+date) || +date <= Date.now()) throw Error('Choose a future reminder time.');
  await scheduleReminder({body,at:+date});
  return 'Reminder scheduled for ' + date.toLocaleString() + '.';
}
export async function remindBeforeMeeting(title:string,when:number,key:string){
  if(when<=Date.now())throw Error('That reminder time has passed. Ask for a shorter lead time.');
  // The serialized writer verifies the body and time as well as the key.
  await scheduleReminder({body:title,at:when,key});
  return 'Reminder scheduled for '+new Date(when).toLocaleString()+'.';
}
// Sequential check and write prevents two overlapping approvals creating two alerts.
let scheduleQueue=Promise.resolve();
export function scheduleReminder(spec:ReminderSpec,current:()=>boolean=()=>true):Promise<void>{
  // A later edit must never mutate the reminder being committed behind
  // another permission dialog. Freeze both the approved and prior versions.
  const approved:ReminderSpec='at' in spec?{...spec,
    ...spec.meeting?{meeting:{...spec.meeting}}:{},
    ...spec.replaces?{replaces:{...spec.replaces}}:{}}:{...spec};
  const result=scheduleQueue.then(()=>commitReminder(approved,current));
  scheduleQueue=result.catch(()=>{});
  return result;
}
function sameSchedule(row:Notifications.NotificationRequest,spec:ReminderSpec){
  const data=row.content.data;
  if(!data||row.content.body!==spec.body||data.repeatKey!==spec.key)return false;
  if(spec.key&&row.identifier!==spec.key)return false;
  if('at' in spec){
    const trigger=row.trigger as {type?:string;value?:number;repeats?:boolean}|null;
    if(trigger?.type!=='date'||trigger.value!==spec.at||trigger.repeats===true)return false;
  }
  return 'at' in spec?data.at===spec.at&&data.goalId===spec.goalId:
    data.hour===spec.hour&&data.minute===spec.minute&&data.weekday===spec.weekday;
}
async function commitReminder(spec:ReminderSpec,current:()=>boolean) {
  if(!current())throw Error('Reminder request interrupted.');
  if('at' in spec && spec.at<=Date.now())throw Error('The original reminder time has passed. Please choose a new time.');
  await Notifications.setNotificationChannelAsync('reminders', {name:'Reminders', importance:Notifications.AndroidImportance.HIGH});
  let access=await Notifications.getPermissionsAsync();
  if(!current())throw Error('Reminder request interrupted.');
  if(!access.granted&&access.canAskAgain)access=await Notifications.requestPermissionsAsync();
  if(!current())throw Error('Reminder request interrupted.');
  if(!access.granted)throw new PhoneAccessNeeded({access:'Notifications',action:{kind:'reminder',reminder:spec}});
  const priorReview='at' in spec?spec.replaces:undefined;
  if(priorReview&&(!('at' in spec)||spec.meeting||spec.goalId||!spec.key||priorReview.key!==spec.key||
      !/^(?:dialogue|studio|tool-reminder|note-reminder|list-reminder|note-dialogue)-\d+$/.test(spec.key)))
    throw Error('Reminder owner conflict');
  const reviewed='at' in spec&&spec.meeting?reviewedTime(spec.meeting,spec.at):undefined;
  const existing=spec.key?await Notifications.getAllScheduledNotificationsAsync():[];
  if(!current())throw Error('Reminder request interrupted.');
  if(reviewed){
    if(spec.key!==reviewed.key||spec.body!==reviewed.body)
      throw Error('A different reminder was reviewed. Check your meeting again.');
    await validateAlert(reviewed.meeting,reviewed.at,readOccurrence);
    if(!current())throw Error('Reminder request interrupted.');
    if(matchingAlert(existing,reviewed))return;
  }else if(spec.key){
    const prior=existing.filter(r=>r.identifier===spec.key||r.content.data?.repeatKey===spec.key);
    if(priorReview){
      // Reuse the Android identifier, so the pending intent replaces
      // its own alarm. Never cancel first or recreate a missing record.
      const row=prior[0],trigger=row?.trigger as {type?:string;value?:number}|null;
      if(prior.length!==1||row.identifier!==spec.key||trigger?.type!=='date'||
         trigger.value!==row.content.data?.at)throw Error('Reminder identity conflict');
      if(sameSchedule(row,spec))return;
      if(!sameSchedule(row,priorReview)||priorReview.at<=Date.now())throw Error('Reminder changed before approval');
    }else if(prior.length){
      if(prior.length!==1||!sameSchedule(prior[0],spec))throw Error('Reminder identity conflict');
      return;
    }
  }
  if('at' in spec&&spec.at<=Date.now())throw Error('That time has passed. Choose a future reminder time.');
  const channelId='reminders';
  const types=Notifications.SchedulableTriggerInputTypes;
  const trigger:Notifications.SchedulableNotificationTriggerInput='at' in spec?{type:types.DATE,date:new Date(spec.at),channelId}
    :spec.weekday?{type:types.WEEKLY,weekday:spec.weekday,hour:spec.hour,minute:spec.minute,channelId}
    :{type:types.DAILY,hour:spec.hour,minute:spec.minute,channelId};
  const timing='at' in spec?{at:spec.at}:{hour:spec.hour,minute:spec.minute,...(spec.weekday?{weekday:spec.weekday}:{})};
  if(!current())throw Error('Reminder request interrupted.');
  const id = await Notifications.scheduleNotificationAsync({...(spec.key?{identifier:spec.key}:{}),content:{title:'Arman reminder',body:spec.body,data:{...timing,...(spec.key?{repeatKey:spec.key}:{}),...('goalId' in spec&&spec.goalId?{goalId:spec.goalId}:{})}},trigger});
  const result=await Notifications.getAllScheduledNotificationsAsync();
  // A late write still belongs to Android. Reconciliation will inspect
  // that identifier on return, never repeat it just to obtain a receipt.
  if(!current())throw Error('Reminder request interrupted.');
  const matching=result.filter(item=>item.identifier===id||!!spec.key&&item.content.data?.repeatKey===spec.key);
  if((spec.key&&id!==spec.key)||matching.length!==1||matching[0].identifier!==id||
    (reviewed?!matchingAlert(result,reviewed):!sameSchedule(matching[0],spec))){
    throw Error('Android did not confirm the reminder schedule.');
  }
}
