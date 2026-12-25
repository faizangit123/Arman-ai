import {discussionOnly,quotedRequest} from './meaning.ts';
import {outboundLimits} from './deviceLimits.ts';
import {communicationRequest} from './communication.ts';
import {deviceIntent} from './deviceIntent.ts';
export * from './deviceLimits.ts';

export const actions={call:'Call a contact',sms:'Draft a text message',whatsapp:'Draft a WhatsApp message',email:'Draft an email',
  app:'Open an installed app',store:'Find an app in Google Play',maps:'Open directions',note:'Save a note',none:'Continue the conversation'} as const;
type Kind=keyof typeof actions;
export type DeviceCall={kind:Exclude<Kind,'none'>;target:string;body:string};
// A device proposal can request review of one existing operation only.
// Never construct an operation from a model's target, history or a
// substring in the message body. Preserve the user's exact argument.
export function requestedDevice(request:string):DeviceCall|undefined{
  if(!request.trim()||request.length>750||outboundLimits(request)||quotedRequest(request)||discussionOnly(request))return;
  const contact=communicationRequest(request);
  if(contact){
    const {kind,recipient:target,body}=contact;
    if(kind==='dial'||!target||target.length>150||body.length>600||
       (kind==='call'?!!body:!body)||/[\r\n;]|[?？]|(?:^|\s)(?:and|then|aur|और)(?=\s)/iu.test(target))return;
    return {kind,target,body};
  }
  const open=deviceIntent(request);
  if(open&&(open.kind==='maps'||open.kind==='app'||open.kind==='store')&&open.value&&
      request.toLowerCase().includes(open.value.toLowerCase()))
    return {kind:open.kind,target:open.value,body:''};
  const note=noteArgument(request);
  if(note&&note.length<=150)return {kind:'note',target:note,body:''};
}
export function noteArgument(text:string){
  return /^(?:remember(?: that)?|(?:make|write|save|take) a note (?:that|saying)|note down)\s+(.+)$/i.exec(text.trim())?.[1]?.trim();
}
export const canInterpret=(text:string)=>!!requestedDevice(text);
export function groundedCall(raw:string,request:string):DeviceCall|undefined{
  try{
    const expected=requestedDevice(request),v=JSON.parse(raw);
    if(!expected||!v||Object.keys(v).length!==3||v.tool!==expected.kind||
       typeof v.target!=='string'||typeof v.body!=='string'||
       v.target.trim().toLowerCase()!==expected.target.toLowerCase()||v.body.trim()!==expected.body)return;
    return expected;
  }catch{return;}
}
