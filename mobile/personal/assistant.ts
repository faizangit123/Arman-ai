import * as SQLite from 'expo-sqlite';
import {isNextMeetingRequest, prepareMeeting} from './meetingPrep';
import * as Notifications from 'expo-notifications';
import {repeatingReminder} from './repeatingReminder';
import {clockReminder} from './reminderTime';

import {localChat} from './onDevice';

export const introduction = "Hi! I'm Arman, your personal AI assistant. I'm here to make your life easier. Need something done? Just tell me what you need, and I'll figure out the rest. How can I help you today?";
let database: Promise<SQLite.SQLiteDatabase> | undefined;
export function openDatabase() {
  return database ??= (async () => {
    const db = await SQLite.openDatabaseAsync('personal.db');
    await db.execAsync('CREATE TABLE IF NOT EXISTS prep_files(name TEXT PRIMARY KEY, body TEXT NOT NULL)');
    await db.execAsync('CREATE TABLE IF NOT EXISTS memory(id INTEGER PRIMARY KEY, body TEXT NOT NULL UNIQUE); CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, role TEXT NOT NULL, body TEXT NOT NULL);');
    await db.execAsync('CREATE TABLE IF NOT EXISTS phone_activity(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, task TEXT NOT NULL, outcome TEXT NOT NULL);');
    return db;
  })().catch(error => { database = undefined; throw error; });
}

export type Message = {role: 'user' | 'model'; body: string};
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
  await schedule(body,{type:Notifications.SchedulableTriggerInputTypes.DATE,date,channelId:'reminders'});
  return 'Reminder scheduled for ' + date.toLocaleString() + '.';
}
export async function remindBeforeMeeting(title:string,when:number,key:string){
  if(when<=Date.now())throw Error('That reminder time has passed. Ask for a shorter lead time.');
  if((await Notifications.getAllScheduledNotificationsAsync()).some(n=>n.content.data?.repeatKey===key))return 'That meeting reminder is already scheduled.';
  await schedule(title,{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(when),channelId:'reminders'},key);
  return 'Reminder scheduled for '+new Date(when).toLocaleString()+'.';
}
async function schedule(body:string,trigger:Notifications.SchedulableNotificationTriggerInput,repeatKey?:string) {
  await Notifications.setNotificationChannelAsync('reminders', {name:'Reminders', importance:Notifications.AndroidImportance.HIGH});
  if (!(await Notifications.requestPermissionsAsync()).granted) throw Error('Allow notifications to receive reminders.');
  const id = await Notifications.scheduleNotificationAsync({content:{title:'Arman reminder',body,data:repeatKey?{repeatKey}:{}},trigger});
  if (!(await Notifications.getAllScheduledNotificationsAsync()).some(item => item.identifier === id)) {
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
      const common={hour,minute,channelId:'reminders'};
      await schedule(body,weekday?{...common,type:Notifications.SchedulableTriggerInputTypes.WEEKLY,weekday}
        :{...common,type:Notifications.SchedulableTriggerInputTypes.DAILY},key);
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
