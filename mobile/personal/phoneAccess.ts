import type {MeetingLink} from './meetingReminder';
import type {Handoff} from './communication';

export type ReminderSpec =
  | {body:string; at:number; replaces?:{key:string;at:number;body:string}; meeting?:MeetingLink; key?:string;goalId?:string}
  | {body:string; hour:number; minute:number; weekday?:number; key:string};
export type PhoneAction =
  | {kind:'occurrence';id:string;start:number}
  | {kind:'meetingLead';source:string;minutes:number;previousKey?:string}
  | {kind:'inspectMeeting';key:string|null;field:'summary'|'location'|'start'|'agenda'|'brief'}
  | {kind:'agenda';offset:number}
  | {kind:'meeting'|'day'|'reads'|'camera'|'priority'|'mailAlerts'|'floating'|'callReview'|'smsReview'|'previews'|'important'}
  | {kind:'latestReply'; body:string}
  | {kind:'lookup'; name:string}
  | {kind:'recipient'; request:Handoff}
  | {kind:'workbook'; range:string}
  | {kind:'reminder'; reminder:ReminderSpec};
export type AccessName='Calendar'|'Contacts'|'Camera'|'Notifications'|'Phone'|'SMS'|'Display over other apps'|'Notification access';
export type BlockedAction={access:AccessName; action:PhoneAction};
export class PhoneAccessNeeded extends Error {
  readonly pending:BlockedAction;
  constructor(pending:BlockedAction){
    super('Allow '+pending.access+' in Android settings and return here to continue.');
    this.pending=pending;
  }
}
