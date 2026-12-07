// Restrict numbered follow-ups to a calendar noun or the explicit briefing
// request. A selected email or WhatsApp number is a different identity.
export function agendaChoice(raw:string){
  const text=raw.trim().toLowerCase().replace(/[?.!।]+$/,'');
  const english=/^(?:please )?(?:prepare|brief me (?:on|for)|get me ready for|prepare a brief for) (?:my |the )?(?:(\d{1,2})(?:st|nd|rd|th)?|([a-z]+)) (?:meeting|event|appointment)$/.exec(text);
  const numbered=/^(?:please )?(?:prepare|brief me on) (?:calendar )?(?:meeting|event|appointment) (?:number )?(\d{1,2}|one|two|three|four|five)$/.exec(text);
  const mixed=/^(?:meri |mere )?(pehli|pehla|dusri|doosri|dusra|teesri|teesra) (?:meeting|appointment) (?:ki (?:taiyari|tayari) karo|ke liye ready karo)$/.exec(text);
  const token=english?.[1]||english?.[2]||numbered?.[1]||mixed?.[1];
  if(!token)return;
  const aliases:Record<string,number>={first:1,second:2,third:3,fourth:4,fifth:5,one:1,two:2,three:3,four:4,five:5,pehli:1,pehla:1,dusri:2,doosri:2,dusra:2,teesri:3,teesra:3};
  if(/^\d+$/.test(token))return Number(token)-1;
  if(Object.prototype.hasOwnProperty.call(aliases,token))return aliases[token]-1;
}
