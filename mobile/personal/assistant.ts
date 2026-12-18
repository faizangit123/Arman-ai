import type {SQLiteDatabase} from 'expo-sqlite';
import {matchingAlert,reviewedTime,validateAlert} from './meetingReminder';
import {isNextMeetingRequest, prepareMeeting,readOccurrence} from './meetingPrep';
import * as Notifications from 'expo-notifications';
import {repeatingReminder} from './repeatingReminder';
import {clockReminder} from './reminderTime';
import {PhoneAccessNeeded,type ReminderSpec} from './phoneAccess';

import {localChat} from './onDevice';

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

export type Message = {role: 'user' | 'model'; body: string; at?:number; receipt?:{task:string;outcome:string;listId?:number;goalId?:string;deskKey?:string;routineId?:number;proposal?:import('./deviceCall').DeviceCall}};
export async function messages(): Promise<Message[]> {
  const db = await openDatabase();
  return db.getAllAsync('SELECT role,body FROM (SELECT * FROM chat ORDER BY id DESC LIMIT 60) ORDER BY id');
}

export async function remember(body: string) {
  const text = body.trim();
  if (!text || text.length > 4000) throw Error('Enter a note of up to 4,000 characters.');
  const db = await openDatabase();
  await db.runAsync('INSERT OR IGNORE INTO memory(body) VALUES (?)', text);
  if (!await db.getFirstAsync('SELECT id FROM memory WHERE body=?', text)) throw Error('Could not verify the saved note.');
  return 'Saved in your phone memory.';
}
export async function recall() {
  const db = await openDatabase();
  const notes = await db.getAllAsync<{body:string}>('SELECT body FROM memory ORDER BY id DESC LIMIT 30');
  return notes.map(note => note.body).join('\n') || 'Your phone memory is empty.';
}

export async function remind(body: string, date: Date) {
  if (!body.trim() || !Number.isFinite(+date) || +date <= Date.now()) throw Error('Choose a future reminder time.');
  await scheduleReminder({body,at:+date});
  return 'Reminder scheduled for ' + date.toLocaleString() + '.';
}
export async function remindBeforeMeeting(title:string,when:number,key:string){
  if(when<=Date.now())throw Error('That reminder time has passed. Ask for a shorter lead time.');
  if((await Notifications.getAllScheduledNotificationsAsync()).some(n=>n.content.data?.repeatKey===key))return 'That meeting reminder is already scheduled.';
  await scheduleReminder({body:title,at:when,key});
  return 'Reminder scheduled for '+new Date(when).toLocaleString()+'.';
}
// Sequential check and write prevents two overlapping approvals creating two alerts.
let scheduleQueue=Promise.resolve();
export function scheduleReminder(spec:ReminderSpec):Promise<void>{
  const result=scheduleQueue.then(()=>commitReminder(spec));
  scheduleQueue=result.catch(()=>{});
  return result;
}
async function commitReminder(spec:ReminderSpec) {
  if('at' in spec && spec.at<=Date.now())throw Error('The original reminder time has passed. Please choose a new time.');
  await Notifications.setNotificationChannelAsync('reminders', {name:'Reminders', importance:Notifications.AndroidImportance.HIGH});
  let access=await Notifications.getPermissionsAsync();
  if(!access.granted&&access.canAskAgain)access=await Notifications.requestPermissionsAsync();
  if(!access.granted)throw new PhoneAccessNeeded({access:'Notifications',action:{kind:'reminder',reminder:spec}});
  const reviewed='at' in spec&&spec.meeting?reviewedTime(spec.meeting,spec.at):undefined;
  const existing=spec.key?await Notifications.getAllScheduledNotificationsAsync():[];
  if(reviewed){
    if(spec.key!==reviewed.key||spec.body!==reviewed.body)
      throw Error('A different reminder was reviewed. Check your meeting again.');
    await validateAlert(reviewed.meeting,reviewed.at,readOccurrence);
    if(matchingAlert(existing,reviewed))return;
  }else if(spec.key&&existing.some(r=>r.content.data?.repeatKey===spec.key))return;
  if('at' in spec&&spec.at<=Date.now())throw Error('That time has passed. Choose a future reminder time.');
  const channelId='reminders';
  const types=Notifications.SchedulableTriggerInputTypes;
  const trigger:Notifications.SchedulableNotificationTriggerInput='at' in spec?{type:types.DATE,date:new Date(spec.at),channelId}
    :spec.weekday?{type:types.WEEKLY,weekday:spec.weekday,hour:spec.hour,minute:spec.minute,channelId}
    :{type:types.DAILY,hour:spec.hour,minute:spec.minute,channelId};
  const timing='at' in spec?{at:spec.at}:{hour:spec.hour,minute:spec.minute,...(spec.weekday?{weekday:spec.weekday}:{})};
  const id = await Notifications.scheduleNotificationAsync({...(spec.key?{identifier:spec.key}:{}),content:{title:'Arman reminder',body:spec.body,data:{...timing,...(spec.key?{repeatKey:spec.key}:{}),...('goalId' in spec&&spec.goalId?{goalId:spec.goalId}:{})}},trigger});
  const result=await Notifications.getAllScheduledNotificationsAsync();
  if (reviewed ? id!==reviewed.key||!matchingAlert(result,reviewed) : !result.some(item=>item.identifier===id)) {
    throw Error('Android did not confirm the reminder schedule.');
  }
}

export async function conversation(text: string, history: Message[], confirm:(summary:string)=>Promise<boolean>, onMeetingQueued?:(id:string)=>void, permissionDialog?:(open:boolean)=>void, onText?:(text:string)=>void) {
  if (/^(?:hey[, ]+)?(?:arman[, ]+)?what can you (?:do|help (?:me )?with)(?: for me)?[?!. ]*$/i.test(text)) return 'I can prepare your next meeting, save a note, set reminders, look up contacts, and help you review a message. What would you like to start with?';
  if (/^what time is it\??$/i.test(text)) return new Date().toLocaleTimeString();
  if (/^read my notes[.!?]?$/i.test(text)) return recall();
  const note = /^remember (?:that )?(.+)$/is.exec(text);
  if (note) return remember(note[1]);
  if (isNextMeetingRequest(text)) return prepareMeeting(await openDatabase(),onMeetingQueued,permissionDialog);
  if (/^remind me\b/i.test(text)) {
    const repeat=repeatingReminder(text);
    if(repeat){
      const {weekday,hour,minute,body,label}=repeat;
      const key=JSON.stringify([weekday,hour,minute,body.toLowerCase()]);
      const current=await Notifications.getAllScheduledNotificationsAsync();
      if(current.some(item=>item.content.data?.repeatKey===key))return 'That recurring reminder is already scheduled.';
      if(!await confirm('Remind you '+label+'?\n'+body))return 'Reminder cancelled.';
      await scheduleReminder({body,hour,minute,weekday,key});
      return 'Recurring reminder scheduled '+label+'.';
    }
    const relative = /^remind me in (\d{1,4}) (minutes?|hours?|days?) to (.+)$/i.exec(text);
    const tomorrow = /^remind me to (.+?) tomorrow at (\d{1,2})(?::(\d{2}))?\s*(am|pm)[.!?]?$/i.exec(text);
    let due: Date | undefined, body='';
    if(relative && Number(relative[1])>0) {
      due=new Date(Date.now()+Number(relative[1])*(relative[2].toLowerCase().startsWith('day')?86400000:relative[2].toLowerCase().startsWith('hour')?3600000:60000));body=relative[3];
    } else if(tomorrow && +tomorrow[2]>=1 && +tomorrow[2]<=12 && +(tomorrow[3] || 0)<60) {
      due=new Date();due.setDate(due.getDate()+1);due.setHours(+tomorrow[2]%12+(tomorrow[4].toLowerCase()==='pm'?12:0),+(tomorrow[3] || 0),0,0);body=tomorrow[1];
    }
    if(!due){const local=clockReminder(text);if(local){due=local.due;body=local.body;}}
    if(!due) return 'When should I remind you, and what should the reminder say?';
    if(!await confirm('Schedule for '+due.toLocaleString()+'?\n'+body)) return 'Reminder kept off your schedule.';
    return remind(body,due);
  }
  return localChat(text,history,onText);
}
