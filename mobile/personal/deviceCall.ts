export const actions={call:'Call a contact',sms:'Draft a text message',whatsapp:'Draft a WhatsApp message',email:'Draft an email',
  app:'Open an installed app',store:'Find an app in Google Play',maps:'Open directions',note:'Save a note',none:'Continue the conversation'} as const;
type Kind=keyof typeof actions;
export type DeviceCall={kind:Exclude<Kind,'none'>;target:string;body:string};
export function canInterpret(text:string){
  return text.length<=750&&!/["“”]|\b(?:never|without|don't|do not|if|unless|instead|why|how to|how do|how can|should i)\b/i.test(text)&&
    /contact|ring|phone|call|message|text|whatsapp|email|mail|sms|app|store|launch|navigate|direction|note|remember|kholo|bhej|likh|bula|khol|raasta|yaad rakh|भेज|खोल|फ़ोन|फोन|कॉल|लिख|रास्ता/i.test(text);
}
export function groundedCall(raw:string,request:string):DeviceCall|undefined{
  try{
    const v=JSON.parse(raw);
    if(!Object.prototype.hasOwnProperty.call(actions,v.tool)||v.tool==='none'||typeof v.target!=='string'||typeof v.body!=='string')return;
    const target=v.target.trim(),body=v.body.trim(),source=request.toLocaleLowerCase();
    if(!target||target.length>150||body.length>600||!source.includes(target.toLocaleLowerCase())||(body&&!source.includes(body.toLocaleLowerCase())))return;
    if(['sms','whatsapp','email'].includes(v.tool)&&!body)return;
    return {kind:v.tool,target,body};
  }catch{return;}
}
export function callText(c:DeviceCall){
  switch(c.kind){
    case 'call':return 'Call '+c.target;
    case 'sms':return 'Send SMS to '+c.target+': '+c.body;
    case 'email':return 'Draft an email to '+c.target+': '+c.body;
    case 'whatsapp':return 'Send WhatsApp message to '+c.target+': '+c.body;
    case 'app':return 'Open '+c.target;
    case 'store':return 'Search Play Store for '+c.target;
    case 'maps':return 'Search Google Maps for '+c.target;
    case 'note':return 'Make a note that '+c.target;
  }
}
