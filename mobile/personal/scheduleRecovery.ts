import type {NotificationRequest} from 'expo-notifications';
import {restorePeers,type ReminderDraft} from './reminderDialogue.ts';
import {editableReminder} from './reminderEdit.ts';

// No writes during recovery. Android owns the durable alarm. A review
// checkpoint can predate an accepted alarm if the process died mid-save.
export type Recovery=
  |{state:'continue';draft:ReminderDraft}
  |{state:'confirmed';draft:null;at:number;key:string}
  |{state:'inspect';draft:null};
export function reconcileSchedule(draft:ReminderDraft,rows:NotificationRequest[],now=Date.now()):Recovery{
  const inspect={state:'inspect',draft:null} as const;
  if(typeof draft.key!=='string'||!draft.key||typeof draft.body!=='string'||
      draft.at!==undefined&&!Number.isSafeInteger(draft.at))return inspect;
  if(draft.meeting)return draft.replaces?inspect:{state:'continue',draft};
  const owned=rows.filter(r=>r.identifier===draft.key||r.content.data?.repeatKey===draft.key);
  if(owned.length===0)return draft.replaces||draft.at!==undefined&&draft.at<=now?inspect:{state:'continue',draft};
  if(owned.length!==1)return inspect;
  const live=editableReminder(owned[0],now);
  if(!live||live.key!==draft.key)return inspect;
  if(live.at===draft.at&&live.body===draft.body)return {state:'confirmed',draft:null,key:live.key,at:live.at};
  const previous=draft.replaces;
  if(previous&&previous.key===live.key&&previous.body===live.body&&previous.at===live.at)
    return {state:'continue',draft};
  return inspect;
}

// Only the data needed for a fresh read survives a failed schedule
// lookup. A recovery card can never carry approval or meeting access.
export function pendingScheduleCheck(value:unknown):ReminderDraft|null{
  if(!value||typeof value!=='object')return null;
  const {key,at,body,meeting,replaces}=value as ReminderDraft;
  if(meeting||typeof key!=='string'||!/^(?:dialogue|studio|tool-reminder|note-reminder|list-reminder|note-dialogue)-\d+$/.test(key)||
      !Number.isSafeInteger(at)||typeof body!=='string'||!body.trim()||body.length>4000)return null;
  if(!replaces){
    // A failed schedule read may leave a batch item waiting across
    // several restarts. Retain its validated identity so it can move
    // back into the peer list. Never restore an approval or tool args.
    const [peer]=restorePeers([value]);
    return peer??{key,at,body};
  }
  if(replaces.key!==key||!Number.isSafeInteger(replaces.at)||typeof replaces.body!=='string'||
     !replaces.body.trim()||replaces.body.length>4000)return null;
  return {key,at,body,replaces:{key,at:replaces.at,body:replaces.body}};
}
