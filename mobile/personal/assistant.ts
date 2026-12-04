import * as SQLite from 'expo-sqlite';
import {reminderTime} from './reminderTime';
import {isNextMeetingRequest, prepareMeeting} from './meetingPrep';
import * as Notifications from 'expo-notifications';

import {localChat} from './onDevice';

export const introduction = "Hi! I'm Arman, your personal AI assistant. I'm here to make your life easier. Need something done? Just tell me what you need, and I'll figure out the rest. How can I help you today?";
let database: Promise<SQLite.SQLiteDatabase> | undefined;
export function openDatabase() {
  return database ??= (async () => {
    const db = await SQLite.openDatabaseAsync('personal.db');
    await db.execAsync('CREATE TABLE IF NOT EXISTS prep_files(name TEXT PRIMARY KEY, body TEXT NOT NULL)');
    await db.execAsync('CREATE TABLE IF NOT EXISTS memory(id INTEGER PRIMARY KEY, body TEXT NOT NULL UNIQUE); CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, role TEXT NOT NULL, body TEXT NOT NULL);');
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
  await Notifications.setNotificationChannelAsync('reminders', {name:'Reminders', importance:Notifications.AndroidImportance.HIGH});
  if (!(await Notifications.requestPermissionsAsync()).granted) throw Error('Allow notifications to receive reminders.');
  const id = await Notifications.scheduleNotificationAsync({content:{title:'Arman reminder',body},trigger:{
    type:Notifications.SchedulableTriggerInputTypes.DATE, date, channelId:'reminders'
  }});
  if (!(await Notifications.getAllScheduledNotificationsAsync()).some(item => item.identifier === id)) {
    throw Error('Android did not confirm the reminder schedule.');
  }
  return 'Reminder scheduled for ' + date.toLocaleString() + '.';
}

export async function conversation(text: string, history: Message[], confirm:(summary:string)=>Promise<boolean>, onMeetingQueued?:(id:string)=>void, permissionDialog?:(open:boolean)=>void, onText?:(text:string)=>void) {
  if (/^(?:hey[, ]+)?(?:arman[, ]+)?what can you (?:do|help (?:me )?with)(?: for me)?[?!. ]*$/i.test(text)) return 'I can help you think something through, draft a message, remember a note, check a suspicious text, or get you ready for your next meeting. What would you like to start with?';
  if (/^what time is it\??$/i.test(text)) return new Date().toLocaleTimeString();
  if (/^read my notes[.!?]?$/i.test(text)) return recall();
  const note = /^remember (?:that )?(.+)$/is.exec(text);
  if (note) return remember(note[1]);
  if (isNextMeetingRequest(text)) return prepareMeeting(await openDatabase(),onMeetingQueued,permissionDialog);
  if (/^remind me\b/i.test(text)) {
    const relative = /^remind me in (\d{1,4}) (minutes?|hours?|days?) to (.+)$/i.exec(text);
    const tomorrow = /^remind me to (.+?) tomorrow at (\d{1,2})(?::(\d{2}))?\s*(am|pm)[.!?]?$/i.exec(text);
    let due: Date | undefined, body='';
    if(relative && Number(relative[1])>0) {
      due=new Date(Date.now()+Number(relative[1])*(relative[2].toLowerCase().startsWith('day')?86400000:relative[2].toLowerCase().startsWith('hour')?3600000:60000));body=relative[3];
    } else if(tomorrow && +tomorrow[2]>=1 && +tomorrow[2]<=12 && +(tomorrow[3] || 0)<60) {
      due=new Date();due.setDate(due.getDate()+1);due.setHours(+tomorrow[2]%12+(tomorrow[4].toLowerCase()==='pm'?12:0),+(tomorrow[3] || 0),0,0);body=tomorrow[1];
    }
    if(!due) return 'When should I remind you? Try “Remind me in 10 minutes to stretch” or “Remind me to call Mom tomorrow at 9 am.”';
    if(!await confirm('Schedule for '+due.toLocaleString()+'?\n'+body)) return 'Reminder kept off your schedule.';
    return remind(body,due);
  }
  return localChat(text,history,onText);
}
