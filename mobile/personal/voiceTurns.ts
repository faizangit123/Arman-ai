export type VoiceMode = 'off' | 'wake' | 'talk';
export const followUpWindowMs = 30_000;

export function voiceTurn(mode: VoiceMode, phrase: string) {
  if (mode === 'off') return null;
  // Android's English recognizer can transcribe the spoken name “Arman” as “Armin”.
  const wake = /^(?:(?:hey[,\s]+)?(?:armaan|arman|armin)\b|(?:हे\s+)?अरमान(?=[\s,।.!?:-]|$))[\s,।.!?:-]*/i;
  const spoken = phrase.trim();
  if (!spoken || (mode === 'wake' && !wake.test(spoken))) return null;
  const text = spoken.replace(wake, '').trim();
  if (/^(?:stop listening|end (?:the )?(?:voice )?(?:session|conversation))[.!?]?$/i.test(text)) {
    return {kind:'end' as const};
  }
  return text ? {kind:'command' as const, text} : {kind:'wake' as const};
}

export function meetingFollowUp(text: string) {
  const question = text.toLowerCase().trim().replace(/[?!.]+$/, '').replace(/[’']/g, '');
  if (/^(?:and )?where(?: is|s) (?:it|that|the meeting|my meeting)(?: being held| taking place)?$/.test(question)) return 'location';
  if (/^(?:and )?(?:when(?: is|s) (?:it|that|the meeting)|(?:what time|when) does (?:it|the meeting) (?:start|begin)|what time is (?:it|the meeting) scheduled for)$/.test(question)) return 'start';
  if (/^(?:and )?what(?: is|s) (?:on )?the agenda$/.test(question)) return 'agenda';
  if (/^(?:read|summarize) (?:it|(?:me )?(?:my|the|that) (?:meeting )?brief)(?: aloud)?$/.test(question)) return 'brief';
  return null;
}
