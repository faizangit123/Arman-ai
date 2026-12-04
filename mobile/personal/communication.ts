export type Handoff = {kind:'dial'|'sms'|'whatsapp'; recipient:string; body:string};

export function communicationRequest(text:string):Handoff | undefined {
  const goal=text.trim().replace(/^(?:(?:hey )?arman[, ]+|please |can you |could you )+/i,'');
  const call=/^(?:call|dial)\s+(.+?)[?.!]*$/i.exec(goal);
  if(call)return {kind:'dial',recipient:call[1].trim(),body:''};
  const draft=/^(?:send (?:an? )?(WhatsApp(?: message)?|SMS|text(?: message)?) to|(?:draft|compose) (?:an? )?(WhatsApp(?: message)?|SMS|text(?: message)?) to|(?:text|message))\s+(.+?)(?:\s+(?:and )?(?:tell (?:him|her|them)|saying|that)\s+|\s*:\s*)(.+)$/is.exec(goal);
  if(draft)return {kind:/whatsapp/i.test(draft[1] || draft[2] || '')?'whatsapp':'sms',recipient:draft[3].trim(),body:draft[4].trim()};
}

export function phoneNumber(value:string):string | undefined {
  const number=value.trim().replace(/[() .-]/g,'');
  return /^\+?[0-9]{6,15}$/.test(number)?number:undefined;
}
