export type VoiceMode = 'off' | 'wake' | 'talk';
export const followUpWindowMs = 30_000;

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

export function meetingFollowUp(text: string) {
  const question = text.toLowerCase().trim().replace(/[?!.]+$/, '').replace(/[’']/g, '');
  if (/^(?:and )?(?:where(?: is|s) (?:it|that|the meeting|my meeting)(?: being held| taking place)?|where are we meeting|whats (?:the|its) location)$/.test(question)) return 'location';
  if (/^(?:and )?(?:when(?: is|s) (?:it|that|the meeting)|(?:what time|when) does (?:it|the meeting) (?:start|begin)|what time is (?:it|the meeting) scheduled for)$/.test(question)) return 'start';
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
