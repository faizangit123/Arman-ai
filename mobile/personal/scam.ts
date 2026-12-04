/** Plain-text assessment. This module has no network, storage or device permissions. */
export function scamRequest(text: string): string | undefined {
  const match = /^(?:(?:that|this) message (?:looks|seems) (?:odd|suspicious)|(?:is (?:this|that)(?: message)? a scam)|(?:check (?:this|that)(?: message)? for (?:a )?scams?))\b[\s.?!:“"'-]*(.*)$/is.exec(text.trim());
  if (!match) return undefined;
  return match[1].trim().replace(/^(?:can|could|would) you (?:please )?check (?:it|this)(?: for me)?[?!.]*$/i,'');
}

export function checkScam(text: string): string {
  if (!text.trim()) return 'Paste the message you want me to check. You can leave out names, account numbers and codes.';
  const normalized = text.normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g,'').toLowerCase();
  const reasons: string[] = [];
  const requestsSecret = /\b(?:share|send|reply with|give|enter|tell me|forward)\b[^.!?\n]{0,36}?\b(?:otp|pin|password|verification code|one[- ]time (?:code|password)|cvv|(?:six|6)[ -]digits?\s+(?:(?:that|which)\s+)?(?:we|i|they)\s+(?:just\s+)?(?:texted|sent|emailed)\s+you|(?:six|6)[ -]digit (?:login|verification|security) code)\b/g;
  for (const match of normalized.matchAll(requestsSecret)) {
    if (!/\b(?:never|do not|don['’]t|should not|must not)\s+(?:(?:ever|publicly)\s+)?$/.test(normalized.slice(0,match.index))) {
      reasons.push('It asks for a private code or password. Keep that information to yourself.');
      break;
    }
  }
  if (/\b(?:gift cards?|cryptocurrency|crypto|wire transfer)\b/.test(normalized) && /\b(?:buy|pay|send|transfer|purchase)\b/.test(normalized))
    reasons.push('It asks for payment in a form that can be difficult to recover.');
  if (/\b(?:suspended|blocked|deactivated|final warning|act now|immediately)\b/.test(normalized) && /https?:\/\/|www\.|\b(?:click|tap|pay|verify)\b/.test(normalized))
    reasons.push('It pressures you to act quickly and asks you to follow a link or take action.');
  if (/\b(?:new number|lost my phone|broke my phone)\b/.test(normalized) && /\b(?:money|transfer|pay|send funds)\b/.test(normalized))
    reasons.push('Someone using an unfamiliar number is asking for money. Call the person on their saved number.');
  if (/\b(?:prize|lottery|jackpot|reward)\b/.test(normalized) && /\b(?:fee|deposit|pay first|processing charge)\b/.test(normalized))
    reasons.push('It asks for an upfront payment to receive a prize.');
  return reasons.length ? 'This message has warning signs.\n\n'+reasons.join('\n\n')+'\n\nBefore replying, verify the request using an app or phone number you already trust.'
    : 'I didn’t spot a common warning sign in this wording. I can’t verify who sent it. If the request is unexpected, contact the sender using a number you already trust.';
}
