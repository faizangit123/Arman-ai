import {Buffer} from 'buffer';
import {emailAddress} from './communication.ts';

export type Provider='google'|'outlook';
export type MailAccount={provider:Provider;id:string;address:string};
export type MailItem={id:string;thread:string;subject:string;sender:string;replyTo:string;snippet:string;important:boolean;messageId?:string;participants?:string[]};
export type MailFile={name:string;bytes:string};
export const gmail='https://gmail.googleapis.com/gmail/v1/users/me';
export const graph='https://graph.microsoft.com/v1.0/me';

type GraphAddress={emailAddress?:{address?:string}};
type GmailPart={mimeType?:string;filename?:string;headers?:{name:string;value:string}[];body?:{data?:string};parts?:GmailPart[]};
export function plainGmailText(root:GmailPart):string{
  const paragraphs:string[]=[];
  let remaining=12000;
  function visit(part:GmailPart,depth:number){
    if(!part || !remaining || depth>12 || part.filename || part.headers?.some(h=>h.name.toLowerCase()==='content-disposition' && /^attachment/i.test(h.value)))return;
    if(part.mimeType==='text/plain' && part.body?.data){
      const encoded=part.body.data.slice(0,Math.ceil(remaining/3)*4).replace(/-/g,'+').replace(/_/g,'/');
      const text=Buffer.from(encoded,'base64').toString('utf8').trim().slice(0,remaining);
      if(text){paragraphs.push(text);remaining-=text.length;}
    }else if(part.mimeType?.startsWith('multipart/'))part.parts?.forEach(child=>visit(child,depth+1));
  }
  visit(root,0);return paragraphs.join('\n');
}
export type GraphMessage={id?:string;conversationId?:string;isDraft?:boolean;sentDateTime?:string;receivedDateTime?:string;
  from?:GraphAddress;toRecipients?:GraphAddress[];ccRecipients?:GraphAddress[];bccRecipients?:GraphAddress[]};
const addressList=(items:GraphAddress[]=[])=>items.map(x=>x.emailAddress?.address?.toLowerCase() ?? '').sort();
export function verifyOutlookDraft(d:GraphMessage,to:string,cc:string[]){
  if(!d?.id || !d.conversationId || d.isDraft!==true || !Array.isArray(d.ccRecipients) || !Array.isArray(d.bccRecipients) ||
    JSON.stringify(addressList(d.toRecipients))!==JSON.stringify([to.toLowerCase()]) ||
    JSON.stringify(addressList(d.ccRecipients))!==JSON.stringify(cc.map(x=>x.toLowerCase()).sort()) || d.bccRecipients?.length)
    throw Error('The Outlook draft recipients could not be verified. Check Drafts before continuing.');
  return {message:d.id,thread:d.conversationId};
}
export function outlookReplyInPage(sent:GraphMessage,items:GraphMessage[],thread:string,id:string,owner:string,recipient:string){
  const since=Date.parse(sent.sentDateTime || '');
  if(sent.id!==id || sent.conversationId!==thread || sent.isDraft!==false || !Number.isFinite(since) ||
    sent.from?.emailAddress?.address?.toLowerCase()!==owner.toLowerCase() || !addressList(sent.toRecipients).includes(recipient.toLowerCase()))
    throw Error('The original Outlook send could not be verified. Check Sent.');
  for(const m of items){
    if(m.id===id || m.isDraft===true || m.conversationId!==thread)continue;
    const at=Date.parse(m.receivedDateTime || '');
    if(!m.id || m.isDraft!==false || !Number.isFinite(at) || !m.from?.emailAddress?.address)throw Error('Outlook returned an incomplete thread.');
    const sender=m.from.emailAddress.address.toLowerCase();
    if(at>since && sender!==owner.toLowerCase() && sender===recipient.toLowerCase())return true;
  }
  return false;
}

export function inboxGoal(text:string){
  const t=text.toLowerCase();
  if(!/\b(?:mail|emails?|inbox)\b/.test(t) || !/\b(?:check|read|review|scan|find|look|summarize)\b/.test(t) ||
    !/\b(?:draft|prepare|suggest|write|compose)\b.{0,28}\b(?:reply|response)\b/.test(t))return;
  const monitor=/\b(?:remind|monitor|follow[ -]?up|check)\b.{0,40}\b(?:respond|reply|answer)\b/.test(t.split(/\b(?:reply|response)\b/,2)[1] || '') || /\bif (?:they|the recipient) (?:don.t|do not) (?:respond|reply|answer)/.test(t);
  const interval=/(?:in|after|within) (\d+|one|two|three) (days?|hours?)\b/.exec(t);
  const hours=interval?(Number(interval[1]) || ({one:1,two:2,three:3} as Record<string,number>)[interval[1]])*(interval[2].startsWith('day')?24:1):48;
  return {important:/important|priority|urgent/.test(t),monitor,hours};
}
export function replyCandidates(items:MailItem[]){
  return items.filter(m=>m.replyTo && !/^(?:no[._-]?reply|do[._-]?not[._-]?reply)@/i.test(m.replyTo) &&
    /\?|please|can you|could you|let me know|confirm|your (?:input|feedback|availability)/i.test(m.subject+' '+m.snippet));
}

export function mailAddress(value:string){
  const match=/<([^<>]+)>$/.exec(value.trim());
  return emailAddress(match?match[1]:value.trim());
}
type GmailThreadMessage={id?:string;internalDate?:string;labelIds?:string[];payload?:{headers?:{name:string;value:string}[]}};
export function receivedGmailReply(data:{id?:string;messages?:GmailThreadMessage[]},thread:string,original:string,destination:string){
  const messages=data?.messages || [];
  const sent=messages.find(m=>m.id===original && m.labelIds?.includes('SENT'));
  const timestamp=(m:GmailThreadMessage)=>m.internalDate && /^\d+$/.test(m.internalDate)?Number(m.internalDate):NaN;
  if(data?.id!==thread || !sent || !Number.isFinite(timestamp(sent)))throw Error('The original message is unavailable. Check your Gmail thread.');
  let incomplete=false;
  for(const message of messages){
    if(message.id===original || message.labelIds?.some(label=>label==='SENT' || label==='DRAFT'))continue;
    const time=timestamp(message);
    if(Number.isFinite(time) && time<timestamp(sent))continue;
    const from=mailAddress(gmailItem(message).sender);
    if(!message.id || !Number.isFinite(time) || !from){incomplete=true;continue;}
    if(from.toLowerCase()===destination.toLowerCase())return true;
  }
  if(incomplete)throw Error('The provider returned an incomplete thread. Check it again later.');
  return false;
}
function addresses(header:string):string[]|undefined{
  if(!header.trim())return [];
  const items=header.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(part=>mailAddress(part.trim()));
  return items.every((a):a is string=>!!a)?items:undefined;
}
export function replyCopies(item:MailItem,account:MailAccount){
  if(!item.participants)throw Error('Could not verify all original recipients. Use a single-recipient reply.');
  const seen=new Set([account.address.toLowerCase(),item.replyTo.toLowerCase()]);
  return item.participants.filter(address=>{const id=address.toLowerCase();if(seen.has(id))return false;seen.add(id);return true;});
}
export function gmailItem(data:any):MailItem{
  const headers=Array.isArray(data.payload?.headers)?data.payload.headers:[];
  const get=(key:string):string=>String(headers.find((h:any)=>String(h.name).toLowerCase()===key)?.value || '');
  return {id:data.id,thread:data.threadId,subject:get('subject') || '(No subject)',sender:get('from'),
    replyTo:mailAddress(get('reply-to') || get('from')) || '',snippet:String(data.snippet || '').slice(0,500),
    participants:addresses([get('to'),get('cc')].filter(Boolean).join(', ')),important:Array.isArray(data.labelIds) && data.labelIds.includes('IMPORTANT'),messageId:get('message-id')};
}
export function outlookItem(data:any):MailItem{
  const sender=data.from?.emailAddress;
  return {id:data.id,thread:data.conversationId,subject:data.subject || '(No subject)',sender:sender?.name || sender?.address || '',
    replyTo:mailAddress(data.replyTo?.[0]?.emailAddress?.address || sender?.address || '') || '',
    participants:addresses([...(data.toRecipients || []),...(data.ccRecipients || [])].map(x=>x.emailAddress?.address || '?').join(', ')),
    snippet:String(data.bodyPreview || '').slice(0,500),important:data.importance==='high'};
}

export function gmailPayload(account:MailAccount,to:string,subject:string,body:string,reply?:MailItem,file?:MailFile,cc:string[]=[]){
  if(!emailAddress(to) || !emailAddress(account.address) || /[\r\n]/.test(subject))throw Error('Review the email address and subject.');
  const encode=(s:string)=>Buffer.from(s,'utf8').toString('base64');
  const fold=(s:string)=>s.match(/.{1,76}/g)?.join('\r\n') || '';
  const lines=['From: '+account.address,'To: '+to,'Subject: =?UTF-8?B?'+encode(subject)+'?=','MIME-Version: 1.0'];
  if(cc.length){if(!cc.every(emailAddress))throw Error('Review the CC addresses.');lines.push('Cc: '+cc.join(', '));}
  if(reply?.messageId && /^<[^<>\s]+@[^<>\s]+>$/.test(reply.messageId))lines.push('In-Reply-To: '+reply.messageId,'References: '+reply.messageId);
  const text=['Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',fold(encode(body))];
  if(file){
    // All content is base64 encoded, so an underscore in the boundary cannot collide.
    const boundary='arman_mail_part';
    const filename=encodeURIComponent(file.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
    lines.push('Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,...text,'--'+boundary,
      'Content-Type: application/octet-stream',"Content-Disposition: attachment; filename*=UTF-8''"+filename,
      'Content-Transfer-Encoding: base64','',fold(file.bytes),'--'+boundary+'--');
  }else lines.push(...text);
  return {raw:Buffer.from(lines.join('\r\n'),'utf8').toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),...(reply?{threadId:reply.thread}:{})};
}
export function graphPayload(to:string,subject:string,body:string,file?:MailFile,cc:string[]=[]){
  if(!emailAddress(to) || /[\r\n]/.test(subject))throw Error('Review the email address and subject.');
  if(!cc.every(emailAddress))throw Error('Review the CC addresses.');
  return {message:{subject,...(cc.length?{ccRecipients:cc.map(address=>({emailAddress:{address}}))}:{}),body:{contentType:'Text',content:body},toRecipients:[{emailAddress:{address:to}}],
    ...(file?{attachments:[{'@odata.type':'#microsoft.graph.fileAttachment',name:file.name,contentType:'application/octet-stream',contentBytes:file.bytes}]}:{})},saveToSentItems:true};
}
