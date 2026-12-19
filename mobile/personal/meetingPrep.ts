import {NativeModules, PermissionsAndroid, Platform} from 'react-native';
import * as Notifications from 'expo-notifications';
import type {SQLiteDatabase} from 'expo-sqlite';
import {PhoneAccessNeeded} from './phoneAccess';

const bridge = NativeModules.MeetingPrep as {
  enqueue(material: string): Promise<string>;
  enqueueOccurrence(material:string,eventId:string,begin:number):Promise<string>;
  singleEventStart(eventId:string):Promise<number|null>;
  inspectOccurrence(key:string|null):Promise<string|null>;
  verifiedMeeting(id:string):Promise<string>;
  readMeetingFacts(id: string): Promise<string | null>;
  readBrief(id: string | null): Promise<string | null>;
  briefSnapshot(id:string|null):Promise<string>;
};

export function isNextMeetingRequest(text: string) {
  return /^(?:hey arman[, ]+)?(?:please )?(?:get me ready for|help me (?:get ready|prepare) for|prepare (?:me for|a brief for)|(?:prep|brief) me (?:on|for)) (?:(?:my|the) )?next (?:meeting|appointment)(?: please)?[.!?]?$/i.test(text.trim());
}

export async function addPrepFile(db: SQLiteDatabase) {
  const {getDocumentAsync}=await import('expo-document-picker');
  const result = await getDocumentAsync({type:'text/plain', copyToCacheDirectory:true});
  if (result.canceled) return 'No file added.';
  const {uri, name} = result.assets[0];
  const {File}=await import('expo-file-system');
  const file = new File(uri);
  if (file.size > 48_000) throw Error('Choose a text file smaller than 48 KB.');
  const text = (await file.text()).trim();
  if (!text) throw Error('This file is empty.');
  await db.runAsync('INSERT OR REPLACE INTO prep_files(name,body) VALUES (?,?)', name, text);
  return 'Saved a local copy of ' + name + ' for meeting preparation.';
}

export type Occurrence={id:string;start:number};
export async function prepareMeeting(db: SQLiteDatabase, onQueued?: (id: string)=>void, permissionDialog?:(open:boolean)=>void, occurrence?:Occurrence) {
  async function request<T>(action:()=>Promise<T>) {
    permissionDialog?.(true);
    try { return await action(); } finally { permissionDialog?.(false); }
  }
  const calendar = PermissionsAndroid.PERMISSIONS.READ_CALENDAR;
  if (!(await PermissionsAndroid.check(calendar)) &&
      await request(()=>PermissionsAndroid.request(calendar)) !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new PhoneAccessNeeded({access:'Calendar',action:occurrence?{kind:'occurrence',...occurrence}:{kind:'meeting'}});
  }
  await Notifications.setNotificationChannelAsync('meeting-prep', {name:'Meeting preparation', importance:Notifications.AndroidImportance.DEFAULT});
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await request(()=>Notifications.requestPermissionsAsync());
  const channel = Number(Platform.Version) >= 26 ? await Notifications.getNotificationChannelAsync('meeting-prep') : null;
  const alerts = permission.granted && channel?.importance !== Notifications.AndroidImportance.NONE;
  const notes = await db.getAllAsync<{label:string;text:string}>("SELECT 'Saved note' AS label, substr(body,1,2000) AS text FROM memory ORDER BY id DESC LIMIT 40");
  const files = await db.getAllAsync<{label:string;text:string}>('SELECT name AS label, substr(body,1,4000) AS text FROM prep_files ORDER BY rowid DESC LIMIT 20');
  const material=JSON.stringify([...files,...notes]);
  const id = occurrence?await bridge.enqueueOccurrence(material,occurrence.id,occurrence.start):await bridge.enqueue(material);
  onQueued?.(id);
  return alerts ? 'I’ll check your calendar and notify you when the brief is ready.'
    : 'I’ll check your calendar. Notifications are off. You can open the latest meeting brief in Phone tools.';
}

export type MeetingField='summary'|'location'|'start'|'agenda'|'brief';
export function singleEventStart(id:string){return bridge.singleEventStart(id);}
export async function inspectMeeting(key:string|null) {
  if(key!==null&&!/^live:\d+:\d+$/.test(key))throw Error('Choose your meeting again.');
  const raw=await bridge.inspectOccurrence(key);
  return raw?JSON.parse(raw) as {key:string;title:string;start:number;location:string;agenda:string}:null;
}

export async function verifiedMeeting(id:string):Promise<{id:number;title:string;start:number}>{
  return JSON.parse(await bridge.verifiedMeeting(id));
}
export async function answerMeetingFollowUp(id: string, field: 'location' | 'start' | 'agenda' | 'brief') {
  const readFacts=async()=>JSON.parse(await bridge.readMeetingFacts(id) ?? 'null');
  let facts=await readFacts();
  if(facts?.pending && await waitForMeetingBrief(id))facts=await readFacts();
  if (!facts) return field === 'brief' ? readMeetingBrief(id) : 'Please ask me to prepare a fresh brief for that meeting.';
  if (field === 'brief' || !facts.start) return String(facts.message);
  if (field === 'start') return 'It starts ' + facts.start + '.';
  if (field === 'location') return facts.location ? 'It’s at ' + facts.location + '.' : 'The calendar entry doesn’t list a location.';
  return facts.agenda || 'The calendar entry doesn’t include an agenda.';
}

export async function readMeetingBrief(id: string | null = null) {
  return await bridge.readBrief(id) ?? (id ? 'This brief is no longer saved.' : 'There is no saved meeting brief yet.');
}

export async function openMeetingBrief(id:string|null=null):Promise<{id:string|null;text:string;hasEvent:boolean}>{
  return JSON.parse(await bridge.briefSnapshot(id));
}

export async function waitForMeetingBrief(id:string) {
  const deadline=Date.now()+6000;
  do {
    const brief=await bridge.readBrief(id);
    if(brief) return brief;
    await new Promise(resolve=>setTimeout(resolve,250));
  } while(Date.now()<deadline);
  return null;
}

/** Resolve both calendar reads and saved briefs against the original occurrence. */
export async function readOccurrence(source:string){
  if(source.startsWith('live:')){
    const item=await inspectMeeting(source);
    if(!item||item.key!==source||Number(source.split(':')[2])!==item.start)return null;
    return {id:source.split(':')[1],title:item.title,start:item.start};
  }
  const item=await verifiedMeeting(source);
  return item?{id:String(item.id),title:item.title,start:item.start}:null;
}
