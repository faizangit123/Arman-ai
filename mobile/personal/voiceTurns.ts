import {spokenIntent} from './spokenIntent.ts';
export type VoiceMode = 'off' | 'wake' | 'talk';
export const followUpWindowMs = 30_000;

export function recognitionRetryDelay(androidCode:number|undefined, attempts:number):number {
  // Android ERROR_RECOGNIZER_BUSY and ERROR_SERVER_DISCONNECTED can occur
  // during a local service cold start, even with a valid offline model.
  if(androidCode!==8 && androidCode!==11)return 0;
  return [650,1500][attempts] ?? 0;
}

// Only reassemble prefixes of known reads. Never splice fragments into an
// approval, a recipient, or dictated text. Short-lived history is per voice turn.
const followUpReads=[
  'aur where is it','or where is it','what time is it','where is it','where is the meeting','when does it start','what time does it start',
  'what is on the agenda','read my notes','show my reminders','aur woh kahan hai','woh kahan hai',
  'aur wo kahan hai','meeting kahan hai','aur kitne baje hai','kitne baje hai','aur kab shuru hogi',
  'aur uska agenda kya hai','और वो कहाँ है','कितने बजे है','मीटिंग कहाँ है',
];
const speechWords=(text:string)=>text.toLowerCase().replace(/[,?.!।…]+/g,' ').trim().replace(/\s+/g,' ');
export function joinFollowUp(previous:string,next:string){
  const first=speechWords(previous),last=speechWords(next);
  if(!first || !last || !followUpReads.some(item=>item.startsWith(first+' ')))return next;
  const left=first.split(' '),right=last.split(' ');
  let overlap=Math.min(left.length,right.length);
  while(overlap && left.slice(-overlap).join(' ')!==right.slice(0,overlap).join(' '))overlap--;
  const joined=[...left,...right.slice(overlap)].join(' ');
  return followUpReads.some(item=>item===joined || item.startsWith(joined+' '))?joined:next;
}
export function completeFollowUp(text:string){return followUpReads.includes(speechWords(text));}

// Android can close an acoustic segment while the same recognition request is
// still running. Its next interim result then starts from the new sentence.
export type SpeechSegments={prefix:string;last:string;ended:boolean};
export function newSpeechSegments():SpeechSegments{return {prefix:'',last:'',ended:false};}
export function segmentWords(state:SpeechSegments,raw:string){
  const text=raw.trim(),current=speechWords(text),previous=speechWords(state.last);
  if(!current)return state.prefix+' '+state.last;
  if(/^(?:actually|instead|never mind|cancel|stop listening|nahi|रद्द करो)\b/i.test(text)){
    state.prefix='';state.ended=false;
  }else if(state.ended&&previous){
    const a=previous.split(' '),b=current.split(' ');
    const revised=a[0]===b[0]||previous.startsWith(current)||current.startsWith(previous);
    if(!revised){
      state.prefix=[state.prefix,state.last].filter(Boolean).join(' ').slice(0,1700);
      state.ended=false;
    }
  }
  state.last=text;
  if(state.prefix&&current.startsWith(speechWords(state.prefix)+' '))state.prefix='';
  return [state.prefix,text].filter(Boolean).join(' ');
}

// Android's English recognizer sometimes ranks "four where is it" ahead
// of "or where is it". Recover only a meeting question actually heard as
// an alternative, with the same question words and a single differing lead-in.
export function meetingHypothesis(results:{transcript:string}[],hasMeeting:boolean){
  const primary=results[0]?.transcript?.trim() ?? '';
  if(!hasMeeting || !primary)return primary;
  const ambiguous=/^(?:four|for|our)\s/.test(speechWords(primary));
  if(!ambiguous&&meetingFollowUp(spokenIntent(primary)))return primary;
  const lead=/^(?:four|for|our|or|aur|और) (.+)$/;
  const tail=lead.exec(speechWords(primary))?.[1];
  if(!tail)return primary;
  for(const result of results.slice(1)){
    const words=speechWords(result.transcript);
    if(ambiguous&&/^(?:four|for|our)\s/.test(words))continue;
    if((words===tail || lead.exec(words)?.[1]===tail) && meetingFollowUp(spokenIntent(result.transcript)))return result.transcript.trim();
  }
  return primary;
}

// Android can replace the entire interim hypothesis with the final noun
// without firing an end event. Anchor only an incomplete meeting frame.
export function meetingPrefix(previous:string,next:string){
  const frame=previous.trim().replace(/[,।.!?]+$/,'');
  return /(?:\b(?:my |the )?next|\bmeri (?:agli|agali)|अगली|नेक्स्ट)$/i.test(frame) &&
    /^(?:m(?:e(?:e(?:t(?:i(?:n(?:g)?)?)?)?)?)?|appointment|मीटिंग)(?:\s|$)/i.test(next.trim())?frame:'';
}

export function voiceTurn(mode: VoiceMode, phrase: string) {
  if (mode === 'off') return null;
  // Android's English recognizer can transcribe the spoken name “Arman” as “Armin”.
  const wake = /^(?:(?:hey[,\s]+)?(?:armaan|arman|armin)\b|(?:हे\s+)?अरमान(?=[\s,।.!?:-]|$))[\s,।.!?:-]*/i;
  const spoken = phrase.trim();
  if (!spoken || (mode === 'wake' && !wake.test(spoken))) return null;
  const text = spoken.replace(wake, '').trim();
  if (/^(?:stop listening|end (?:the )?(?:voice )?(?:session|conversation)|sunna band karo|सुनना बंद करो)[।.!?]?$/i.test(text)) {
    return {kind:'end' as const};
  }
  return text ? {kind:'command' as const, text} : {kind:'wake' as const};
}

// The bare noun may just be the tail of an interrupted request. Offer a
// briefing without touching the calendar until the user says what they need.
export function meetingQuestion(text:string){
  const words=speechWords(text).replace(/[’']/g,'');
  if(/^(?:meeting|appointment|मीटिंग)$/.test(words))return 'clarify';
  const match=/^(?:(?:please )?(where(?: is|s)|when(?: is|s)|what time is|what(?: is|s)|show(?: me)?|check|tell me about) )?(?:(?:my|the) )?next (?:meeting|appointment)(?: (?:scheduled for|being held|taking place))?$/.exec(words);
  if(!match)return null;
  return match[1]?.startsWith('where')?'location':/^(when|what time)/.test(match[1]??'')?'start':'summary';
}

export function meetingFollowUp(text: string) {
  // English recognizers can render the Hinglish connector "aur" as "or",
  // "for" or "four". Drop it only before a question that still has to match
  // an entire meeting follow-up below. Names and spoken numbers stay intact.
  const question = text.toLowerCase().trim().replace(/[?!.।]+$/, '').replace(/[’']/g, '')
    .replace(/^(?:(?:okay|ok|so|and|aur|और|or|for|four)[,\s]+){1,3}(?=where|when|what|which)/,'');
  if(/^(?:(?:and|so) )?(?:which room(?: is (?:it|that|the meeting) in)?|what room are we in|wheres (?:that|it) happening|where will (?:it|we) (?:be|meet)|where is (?:my |the )?next meeting)$/.test(question))return 'location';
  if(/^(?:(?:and|so) )?(?:what time again|when do we (?:meet|start)|what time are we meeting)$/.test(question))return 'start';
  if (/^(?:and )?(?:where(?: is|s) (?:it|that|the meeting|my meeting)(?: being held| taking place)?|where are we meeting|whats (?:the|its) location)$/.test(question)) return 'location';
  if (/^(?:and )?(?:when(?: is|s) (?:it|that|the meeting)|(?:what time|when) does (?:it|the meeting) (?:start|begin)|what time is (?:it|the meeting) scheduled for|what time does that start)$/.test(question)) return 'start';
  if (/^(?:and )?what(?: is|s) (?:on )?the agenda$/.test(question)) return 'agenda';
  if (/^(?:read|summarize) (?:it|(?:me )?(?:my|the|that) (?:meeting )?brief)(?: aloud)?$/.test(question)) return 'brief';
  return null;
}
// Some Android services finalize a sentence at a short pause. Keep an unfinished
// clause for the next recognition session without guessing the missing word.
export function spokenClause(before:string,heard:string):{text:string;waiting:boolean}{
  const part=heard.trim();
  const restart=/^(?:hey\s+arman|stop\b|cancel\b|never mind\b|rehne do\b|ruko\b|रहने दो|रद्द करो|actually\b|please\b|(?:can|could|would) you\b|get me\b|open\b|check\b|what\b|where\b|call\b|send\b|text\b|remind me\b)/i.test(part);
  const prefix=before.trim().replace(/[,।.…!?]+$/,'');
  let text=part;
  if(prefix && !restart){
    const left=prefix.split(/\s+/), right=part.split(/\s+/);
    let overlap=Math.min(left.length,right.length);
    while(overlap && left.slice(-overlap).join(' ').toLowerCase()!==right.slice(0,overlap).join(' ').toLowerCase())overlap--;
    text=[...left,...right.slice(overlap)].join(' ');
  }
  const waiting=/(?:\b(?:my next|my|your|the next|the|an|for my|ready for|prepare me for|saying|and then|remind me to|send (?:it )?to|meri agli|meri next|agli|agali|next)|मेरी अगली|अगली|नेक्स्ट)\s*[,।.…!?]*$/i.test(text);
  return {text,waiting};
}
