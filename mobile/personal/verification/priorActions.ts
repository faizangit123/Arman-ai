// Frozen comparison for the prior behavior, excluded from application imports.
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

// Rank examples for ambiguous requests on the phone. A match proposes an
// existing typed action; only the user's next affirmative turn executes it.
const examples:Record<NextAction,string[]>={
  meeting:['get prepared before my next appointment','get me up to speed ahead of my meeting','help me prepare for my upcoming meeting'],
  day:['help me organize my day','help me plan the day ahead','walk me through what is on my plate today'],
  reminders:['catch me up on my pending reminders','what reminders do I still have outstanding','which reminders did I set'],
  inbox:['bring me up to speed on my inbox','help me catch up on my unread mail','is there anything waiting in my inbox'],
};
const ignore=new Set('a an and are at be before can could did do for from have help i in is it me my of on please the there through to up what which with would you'.split(' '));
function intentWords(text:string){
  return new Set(words(text).split(' ').map(t=>({appointment:'meeting',appointments:'meeting',meetings:'meeting',email:'mail',emails:'mail',organise:'organize',reminder:'reminders',prepared:'prepare'}[t]??t)).filter(t=>t && !ignore.has(t)));
}
const catalog=(Object.keys(examples) as NextAction[]).flatMap(tool=>examples[tool].map(example=>({tool,tokens:intentWords(example)})));
export function relatedAction(text:string):NextAction|undefined{
  if(text.length>200 || /["“”]|\b(?:not|never|don't|except|without|if|instead|explain|example|translate|write|delete|send|forward|reply|schedule|cancel|remind me)\b/i.test(text))return;
  const requested=intentWords(text);
  if(requested.size<2)return;
  const scores=new Map<NextAction,number>();
  for(const {tool,tokens} of catalog){
    // Require a named domain as well as contextual overlap to avoid routing a
    // generic “bring me up to speed” to someone's private inbox.
    const domain={meeting:['meeting'],day:['day','today','plate'],reminders:['reminders'],inbox:['inbox','mail']}[tool];
    if(!domain.some(token=>requested.has(token)))continue;
    const matched=[...tokens].filter(token=>requested.has(token)).length;
    if(matched<2)continue;
    const score=2*matched/(requested.size+tokens.size);
    scores.set(tool,Math.max(score,scores.get(tool)??0));
  }
  const ranked=[...scores].sort((a,b)=>b[1]-a[1]);
  if(ranked[0] && ranked[0][1]>=.64 && ranked[0][1]-(ranked[1]?.[1]??0)>=.18)return ranked[0][0];
}
