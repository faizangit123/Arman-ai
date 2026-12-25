import type {NotificationRequest} from 'expo-notifications';
import type {ReminderDraft} from './reminderDialogue';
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
  if(owned.length===0)return draft.replaces?inspect:{state:'continue',draft};
  if(owned.length!==1)return inspect;
  const live=editableReminder(owned[0],now);
  if(!live||live.key!==draft.key)return inspect;
  if(live.at===draft.at&&live.body===draft.body)return {state:'confirmed',draft:null,key:live.key,at:live.at};
  const previous=draft.replaces;
  if(previous&&previous.key===live.key&&previous.body===live.body&&previous.at===live.at)
    return {state:'continue',draft};
  return inspect;
}
