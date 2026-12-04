export type NextAction = 'day' | 'meeting' | 'inbox' | 'reminders';

export const actions = {
  day: {title:'Brief me on my day', sources:'Calendar · Saved meeting material · Reminders', offer:'I can pull together your next meeting, related notes and files, and your scheduled reminders. Shall I?'},
  meeting: {title:'Prepare my next meeting', sources:'Calendar · Saved notes and files', offer:'I can prepare your next meeting from your calendar and the material you’ve saved. Shall I?'},
  inbox: {title:'Check my email', sources:'Mail previews or your email app', offer:'I can check your available mail previews, or open your email app if previews are off. Shall I?'},
  reminders: {title:'Read my reminders', sources:'Android reminders', offer:'I can read the reminders you’ve scheduled with me. Shall I?'},
} as const;

function words(text:string) {
  return text.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/[,!?\.]/g,' ').replace(/\s+/g,' ').trim();
}

export function actionReply(text:string) {
  const phrase=words(text);
  if (/^(?:(?:yes|yeah|yep|sure|okay|ok)(?: please)?(?: (?:go ahead|do (?:it|that)))?|(?:please )?(?:go ahead|do that|do it|let's do (?:it|that))(?: please)?)$/.test(phrase)) return 'accept';
  if (/^(?:no(?: thanks| thank you)?|not now|skip it|never mind|nevermind|cancel)$/.test(phrase)) return 'decline';
}

export function isDayBrief(text:string) {
  return /^(?:please )?(?:brief me on my day|(?:give|show|read) me (?:my |a )?(?:day|daily|morning) brief(?:ing)?|help me plan (?:my day|today)|what(?:'s| is) on (?:my schedule|my plate)(?: today)?)$/.test(words(text));
}

export function dayBriefReadout(meeting:string, reminders:string) {
  // The calendar worker puts the event name and time range on separate lines.
  const [title,range]=meeting.split('\n');
  const next=range ? 'Your next meeting is '+title+', starting '+range.split(' – ')[0]+'.' : meeting;
  const [first,...others]=reminders.split('\n');
  if(first==='No upcoming reminders.' || first==='I couldn’t read your scheduled reminders.')return next+' '+first;
  return next+' One reminder is '+first+(others.length?'. The rest are in your brief.':'.');
}

// Only an offer created by the app can be accepted. Generated chat, calendar
// descriptions and imported messages are never interpreted as action plans.
export function suggestAction(text:string):NextAction|undefined {
  const phrase=words(text);
  if (/^(?:what (?:can you do(?: for me)?|should (?:i|we) do next|do you suggest)|(?:suggest|recommend) (?:a next step|something)|can you help me plan (?:my day|today))$/.test(phrase)) return 'day';
  if (/^(?:can|could) you (?:help me (?:prepare|get ready) for|prepare me for) my next meeting$/.test(phrase)) return 'meeting';
  if (/^(?:could|can) you help me (?:check my (?:email|inbox)|catch up on (?:my )?(?:email|mail))$/.test(phrase)) return 'inbox';
  if (/^(?:could|can) you help me (?:check|review) my reminders$/.test(phrase)) return 'reminders';
}
