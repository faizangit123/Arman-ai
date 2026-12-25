import {outboundLimits} from './deviceLimits.ts';
import {discussionOnly,quotedRequest} from './meaning.ts';
import type {MailItem} from './mailProtocol';

export type Handoff = {kind:'dial'|'call'|'sms'|'whatsapp'|'email'; recipient:string; body:string; draftOnly?:true;goalId?:string};

export function communicationRequest(text:string):Handoff | undefined {
  if(outboundLimits(text)||quotedRequest(text)||discussionOnly(text))return;
  const goal=text.trim().replace(/^(?:(?:hey )?arman[, ]+|please |can you |could you )+/i,'');
  // A verb-final imperative binds its dative argument. A phone noun
  // alone, an embedded question or a past action is not a request.
  const imperative=/^(?:zara |कृपया )?([\p{L}\p{M}\p{N}+'’-]+(?: [\p{L}\p{M}\p{N}'’-]+){0,3}) (?:ko|को) (?:call|phone|कॉल|फ़?ोन) (?:karo|kar do|lagao|laga do|करो|कर दो|कीजिए|लगाओ|लगा दो)[.!।]*$/iu.exec(goal);
  if(imperative)return {kind:'call',recipient:imperative[1],body:''};
  const call=/^(call|dial)\s+(.+?)[?.!]*$/i.exec(goal);
  if(call)return {kind:call[1].toLowerCase()==='call'?'call':'dial',recipient:call[2].trim(),body:''};
  const contact=/^(?:give (.+?) a (?:phone )?call|(?:ring|phone) (.+?)|put me (?:in touch with|through to) (.+?))[?.!]*$/i.exec(goal);
  if(contact)return {kind:'call',recipient:(contact[1] || contact[2] || contact[3]).trim(),body:''};
  const email=/^(?:(?:send|write|draft|compose) (?:an? )?(?:e-?mail|mail) to|e-?mail)\s+(.+?)(?:\s+(?:saying|that|about|to say)\s+|\s*:\s*)(.+)$/is.exec(goal);
  if(email)return {kind:'email',recipient:email[1].trim(),body:email[2].trim()};
  const draft=/^(?:send (?:an? )?(WhatsApp(?: message)?|SMS|text(?: message)?) to|(?:draft|compose) (?:an? )?(WhatsApp(?: message)?|SMS|text(?: message)?) to|(?:text|message))\s+(.+?)(?:\s+(?:and )?(?:tell (?:him|her|them)|saying|that)\s+|\s*:\s*)(.+)$/is.exec(goal);
  if(draft)return {kind:/whatsapp/i.test(draft[1] || draft[2] || '')?'whatsapp':'sms',recipient:draft[3].trim(),body:draft[4].trim(),...(draft[2]?{draftOnly:true as const}:{})};
}

export const emailAddress=(value:string)=>/^[^\s@,;<>:?&\r\n]+@[^\s@,;<>:?&\r\n]+\.[^\s@,;<>:?&\r\n]+$/.test(value)?value:undefined;
export type Destination={name:string;address:string};
export type Review={request:Handoff;destination:Destination;subject:string;mailAccount?:string;fromAddress?:string;sendAt?:number;watchHours?:number;cc?:string[];forward?:boolean;replyToMessage?:MailItem;notificationKey?:string;attachment?:{uri:string;name:string;size:number;digest:string}};

function normalized(value:string){
  return value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
// A one-character insertion, substitution or deletion may suggest a person.
// Even a single suggestion is shown with its full destination before execution.
function near(a:string,b:string){
  if(a.length<4 || b.length<4 || Math.abs(a.length-b.length)>1)return false;
  let i=0,j=0,edits=0;
  while(i<a.length && j<b.length){
    if(a[i]===b[j]){i++;j++;continue;}
    if(++edits>1)return false;
    if(a.length>=b.length)i++;
    if(b.length>=a.length)j++;
  }
  return edits+a.length-i+b.length-j<=1;
}
export function contactChoices(query:string,people:Destination[]){
  const name=normalized(query.replace(/^my\s+/i,''));
  const ranked=people.map(person=>{
    const full=normalized(person.name),parts=full.split(' ');
    const rank=full===name?0:parts.includes(name)?1:near(full,name)||parts.some(part=>near(part,name))?2:3;
    return {person,rank};
  });
  const best=ranked.reduce((min,row)=>Math.min(min,row.rank),3);
  return best===3?[]:ranked.filter(row=>row.rank===best)
    .map(row=>row.person).filter((p,i,rows)=>rows.findIndex(row=>row.address===p.address && row.name===p.name)===i);
}

export function reviewCommand(text:string){
  const phrase=text.trim().replace(/[.!?]+$/,'');
  if(/^(?:cancel(?: (?:it|that|(?:the|that|this) (?:call|draft|message|email)))?|never mind|no thanks)$/i.test(phrase))return {kind:'cancel'} as const;
  if(/^(?:(?:yes|perfect|okay|ok)[, ]+)?(?:send (?:it|the (?:message|email))|call (?:now|them|him|her)|place the call|open (?:the )?(?:draft|dialer)|go ahead|do that|confirm)$/i.test(phrase))return {kind:'approve'} as const;
  if(/^(?:yes|yeah|yep|sure)$/i.test(phrase))return {kind:'yes'} as const;
  if(/^(?:read (?:it|that|the (?:draft|message|email))(?: (?:aloud|back|to me))?|read aloud)$/i.test(phrase))return {kind:'read'} as const;
  const edit=/^(?:change|replace|set) (?:the )?(subject|body|message)(?: (?:to|with)|:)\s+([\s\S]+)$/i.exec(text.trim());
  if(edit)return {kind:'edit',field:edit[1].toLowerCase()==='subject'?'subject':'body',value:edit[2].trim()} as const;
}

export function phoneNumber(value:string):string | undefined {
  const number=value.trim().replace(/[() .-]/g,'');
  return /^\+?[0-9]{6,15}$/.test(number)?number:undefined;
}
