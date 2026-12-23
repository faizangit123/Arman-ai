export type NextAction = 'day' | 'meeting' | 'inbox' | 'reminders';

export const actions = {
  day:{title:'Daily briefing',sources:'calendar, notes and reminders'},
  meeting:{title:'Meeting preparation',sources:'calendar and saved material'},
  inbox:{title:'Inbox review',sources:'connected mailbox'},
  reminders:{title:'Reminder review',sources:'Android reminders'},
} as const;

function words(text:string) {
  return text.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/[,!?\.]/g,' ').replace(/\s+/g,' ').trim();
}

export function actionReply(text:string) {
  const phrase=words(text);
  if (/^(?:(?:yes|yeah|yep|sure|okay|ok)(?: please)?(?: (?:go ahead|do (?:it|that)))?|(?:please )?(?:go ahead|do that|do it|let's do (?:it|that))(?: please)?)$/.test(phrase)) return 'accept';
  if (/^(?:no(?: thanks| thank you)?|not now|skip it|never mind|nevermind|cancel)$/.test(phrase)) return 'decline';
}

// The model may propose a reviewed action, never a silent read.
export function proposedAction(goal:string):NextAction|undefined{
  if(!goal.startsWith('suggest.'))return;
  const key=goal.slice(8);
  if(Object.prototype.hasOwnProperty.call(actions,key))return key as NextAction;
}
