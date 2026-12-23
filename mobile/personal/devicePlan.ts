export const readTools = {
  nextMeeting:'Next meeting',
  todayAgenda:'Today’s calendar',
  tomorrowAgenda:'Tomorrow’s calendar',
  reminders:'Scheduled reminders',
  notes:'Saved notes',
  commitments:'Personal commitments',
  preferences:'Saved preferences',
  clock:'Local time',
  inbox:'Unread email',
  whatsapp:'WhatsApp previews',
} as const;
export type ReadTool=keyof typeof readTools;

// Expose only the data sources explicitly requested in this turn. A model may
// order reads; it cannot introduce a recipient, grant permission or execute a write.
export function requestedReads(text:string):ReadTool[]{
  // A date authorizes a particular day's calendar. Keep it attached to its
  // source so that "tomorrow's reminders" cannot silently become today's.
  text=text.replace(/\b(?:today['’]s (?:calendar|schedule|agenda)|(?:calendar|schedule|agenda) (?:for )?today)\b/gi,'current day agenda')
    .replace(/\b(?:tomorrow['’]s (?:calendar|schedule|agenda)|(?:calendar|schedule|agenda) (?:for )?tomorrow)\b/gi,'next day agenda');
  if(!/^(?:(?:can|could|would) you |please )*(?:tell|show|give|read|check|summarize|review|list|what|when|catch me up|walk me through|bring me up to speed|brief me)\b/i.test(text) ||
     /["“”]|\b(?:don['’]t|not|except|without|ignore|instead of|unless|if|send|call|write|delete|create|set|install|open|reply|forward|schedule a|tomorrow|yesterday)\b/i.test(text))return [];
  const sources:[ReadTool,RegExp][]=[
    ['todayAgenda',/\bcurrent day agenda\b/i],['tomorrowAgenda',/\bnext day agenda\b/i],
    ['nextMeeting',/\bnext (?:meeting|appointment)\b/i],
    ['reminders',/\b(?:my |scheduled |pending |upcoming )reminders\b/i],
    ['notes',/\b(?:my |saved )notes\b/i],
    ['commitments',/\b(?:my |pending |saved )commitments\b/i],
    ['preferences',/\b(?:my |saved )preferences\b/i],
    ['clock',/\b(?:local time|current time|time (?:is it|right now))\b/i],
    ['inbox',/\bunread (?:e-?mails?|mail)\b/i],
    ['whatsapp',/\bwhatsapp (?:notification )?previews\b/i],
  ];
  const found=sources.map(([id,pattern])=>({id,index:text.search(pattern)})).filter(item=>item.index>=0);
  // A filtered or named mailbox must go through account-specific resolution.
  if(found.some(item=>item.id==='inbox' || item.id==='whatsapp')){
    // For private connected data, consume the whole request. An unparsed
    // filter or second instruction must never broaden the authorized read.
    let remaining=text.toLowerCase().replace(/^(?:(?:can|could|would) you |please )*/,'')
      .replace(/^(?:catch me up on|walk me through|bring me up to speed on|brief me on|(?:tell|show|give|read|check|summarize|review|list)(?: me)?)\s+/,'');
    for(const [,pattern] of sources)remaining=remaining.replace(pattern,' ');
    if(remaining.replace(/\b(?:my|the|and|then|also|check|show|read)\b|[\s,.!?]/g,''))return [];
  }
  return found.length>=2?found.sort((a,b)=>a.index-b.index).map(item=>item.id):[];
}
export function checkedReadPlan(raw:string,allowed:ReadTool[]):ReadTool[]{
  try {
    const value:unknown=JSON.parse(raw);
    if(value && typeof value==='object' && 'steps' in value && Array.isArray(value.steps)){
      const steps=value.steps;
      if(steps.length===allowed.length && allowed.every(id=>steps.includes(id)))return steps;
    }
  }catch{/* The owner's requested sources still give a deterministic read order. */}
  return allowed;
}

// Only normalize complete, explicit read requests. Leave dictated messages,
// filtered mailbox requests, ordering constraints and writes with their own routes.
export function briefingField(field:string):ReadTool|undefined{
    // Only remove courtesy and request framing at clause boundaries.
    // Each remaining noun phrase must match one bounded read in full.
    const source=field.trim().toLowerCase().replace(/[.!?।]+$/u,'')
      .replace(/^(?:(?:also|please|could you|would you|can you|kindly|zara|please|mujhe|ज़रा|कृपया|मुझे|साथ ही)\s+)+/iu,'')
      .replace(/^(?:tell me |show me |check |read (?:out )?|list |give me |let me know )/iu,'')
      .replace(/^(?:when (?:is|does)|what time (?:is|does)(?! it\b)|what(?:'s| is) on) (?:the |my )?/iu,'')
      .replace(/\s+(?:please|start|starts|scheduled for|bhi|bhi bata do|bhi dikhao|bhi bata dena|kab hai|kitne baje hai|कब है|कितने बजे है|(?:भी )?(?:बताओ|बता दो|दिखाओ|दिखा दो|पढ़ो|पढ़ दो|चेक करो))$/iu,'')
      .replace(/^(?:मेरी|मेरा|मेरे)\s+/u,'');
    if(/^(?:अगली|agli|next) (?:मीटिंग|बैठक|meeting|appointment)$/iu.test(source))return 'nextMeeting';
    if(/^(?:अभी )?(?:कितने बजे हैं?|क्या समय है|का समय|टाइम|समय|time)$|^abhi (?:kitne baje hain?|kya (?:time|waqt) hai)$/iu.test(source))return 'clock';
    if(/^(?:सहेजे हुए |सेव किए हुए )?(?:नोट्स|नोट)$/u.test(source))return 'notes';
    if(/^(?:रिमाइंडर|रिमाइंडर्स|अनुस्मारक)$/u.test(source))return 'reminders';
    if(/^(?:आज|कल) (?:का |की )?(?:कैलेंडर|शेड्यूल|कार्यक्रम)$/u.test(source))return source.startsWith('आज')?'todayAgenda':'tomorrowAgenda';
    const name=source.replace(/^(?:what(?: is|'s) (?:the )?|what time is it$)/,m=>m.endsWith('it')?'time':'').replace(/^(?:show|check|read|tell me|batao|dikhao|dekho) /,'')
      .replace(/^(?:mera|mere|meri|my|the) /,'').replace(/ (?:batao|dikhao|dekho|padho|check karo|bata do|bhi batao)$/,'');
    return /^(?:aaj ka (?:calendar|schedule|agenda)|today['’]s (?:calendar|schedule|agenda))$/.test(name)?'todayAgenda':
      /^(?:kal ka (?:calendar|schedule|agenda)|tomorrow['’]s (?:calendar|schedule|agenda))$/.test(name)?'tomorrowAgenda':
      /^(?:agli|next) meeting$/.test(name)?'nextMeeting':
      /^(?:saved )?notes$/.test(name)?'notes':
      /^(?:pending |scheduled )?reminders?$/.test(name)?'reminders':
      /^(?:saved )?preferences$/.test(name)?'preferences':
      /^(?:saved |pending )?commitments$/.test(name)?'commitments':
      /^(?:unread (?:emails?|mail))$/.test(name)?'inbox':
      /^whatsapp previews$/.test(name)?'whatsapp':
      /^(?:(?:current |local |abhi ka )?time|kitne baje hain?)$/.test(name)?'clock':undefined;
}

export function briefingReads(input:string):ReadTool[]{
  const text=input.trim().toLowerCase().replace(/^(?:hey )?arman[, ]+/,'')
    .replace(/[.!?।]+$/,'').replace(/^(?:please |zara |ek baar )/,'');
  if(!/\b(?:aur|batao|padho|dikhao|dekho|karo|meri|mere|aaj|kal)\b|और/.test(text))return [];
  const fields=text.split(/\s+(?:and|aur|और)\s+|,\s*/);
  if(fields.length<2||fields.some(f=>!f))return [];
  const result=new Set<ReadTool>();
  for(const field of fields){
    const key=briefingField(field);
    if(!key)return [];
    result.add(key);
  }
  return result.size>1?[...result]:[];
}

// A compound read cannot be reduced to one unrelated proposal. Apply this
// only when every clause independently identifies an authorized read and
// the entire request has been consumed. Do not inherit an object from chat.
export function explicitBriefing(text:string):ReadTool[]{
  const scoped=briefingReads(text);
  const selected=scoped.length?scoped:requestedReads(text);
  if(selected.length<2||/["“”‘’]|(?:^|\s)(?:if|except|unless|mat|don['’]t|not|without|नहीं|मत)(?=\s|$)/iu.test(text))return [];
  const input=text.trim().replace(/[.!?।]+$/,'')
    .replace(/^(?:hey )?arman[, ]+/i,'')
    .replace(/^(?:(?:please|zara|can you|could you|would you)\s+)*/i,'')
    .replace(/^(?:(?:read|list|show|check|give|tell)(?: me)?|walk me through|catch me up on)\s+/i,'');
  const fields=input.split(/\s+(?:and|aur|और|then)\s+|,\s*(?:then\s+)?/i);
  if(fields.length!==selected.length)return [];
  const mapped=fields.map(field=>briefingField(field));
  return selected.every((tool,i)=>mapped[i]===tool)?selected:[];
}
