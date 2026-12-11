import * as SecureStore from 'expo-secure-store';
import {NativeModules} from 'react-native';
import {plainGmailText,receivedGmailReply,verifyOutlookDraft,outlookReplyInPage,gmail,graph,gmailItem,outlookItem,gmailPayload,graphPayload,type MailAccount,type MailItem,type MailFile,type Provider} from './mailProtocol';
import type {Review} from './communication';

type Grant={access:string;refresh?:string;expires?:number};
const auth=NativeModules.ArmanMail;
const key='mail.accounts.v1';
type Saved={accounts:MailAccount[];selected:string|null};
export const outlookConfigured=Boolean(auth?.outlookConfigured);
export async function mailboxes():Promise<Saved>{
  const saved=await SecureStore.getItemAsync(key);
  return saved?JSON.parse(saved):{accounts:[],selected:null};
}
export function accountKey(a:MailAccount){return a.provider+'.'+encodeURIComponent(a.id);}
const refreshKey=(id:string)=>'mail.refresh.'+Array.from(id).map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
let mutation=Promise.resolve();
function change(work:(state:Saved)=>Promise<Saved>){
  const next=mutation.then(async()=>{const result=await work(await mailboxes());await SecureStore.setItemAsync(key,JSON.stringify(result));return result;});
  mutation=next.then(()=>{},()=>{});return next;
}
const cached=new Map<string,Grant>();
const pending=new Map<string,Promise<string>>();
async function api(url:string,access:string,method='GET',body?:unknown){
  if(![graph,gmail].some(base=>url===base || url.startsWith(base+'/') || url.startsWith(base+'?')))throw Error('Invalid mail service address.');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
  let response:Response;
  try{
    response=await fetch(url,{method,headers:{Authorization:'Bearer '+access,...(url.startsWith(graph)?{Prefer:'IdType="ImmutableId"'}:{}),...(body?{'Content-Type':'application/json'}:{})},
      ...(body?{body:JSON.stringify(body)}:{}),signal:controller.signal,redirect:'error'});
  }catch{throw Error(method==='GET'?'Could not reach the mail provider.':'Mail submission is unconfirmed. Check Sent before trying again.');}
  finally{clearTimeout(timer);}
  if(!response.ok)throw Error(response.status===401 || response.status===403?'The mail provider denied access. Reconnect this account.':
    response.status===429?'The mail provider is busy. Try again later.':method!=='GET' && response.status>=500?'Mail submission is unconfirmed. Check Sent before trying again.':'Mail provider returned HTTP '+response.status+'.');
  if(response.status===202 || response.status===204)return {status:response.status,data:null};
  try{return {status:response.status,data:await response.json()};}
  catch{throw Error(method==='GET'?'Could not read the mail provider response.':'Mail submission is unconfirmed. Check Sent before trying again.');}
}
async function identity(provider:Provider,grant:Grant):Promise<MailAccount>{
  const {data}=await api(provider==='google'?gmail+'/profile':graph+'?$select=id,mail,userPrincipalName',grant.access);
  const address=String(provider==='google'?data.emailAddress:data.mail || data.userPrincipalName || '').trim();
  const id=provider==='google'?address.toLowerCase():String(data.id || '');
  if(!id || !address.includes('@'))throw Error('The provider did not verify this mailbox.');
  return {provider,id,address};
}
export async function connectMailbox(provider:Provider){
  const grant:Grant=await auth.authorize(provider,'',true);
  const a=await identity(provider,grant), id=accountKey(a);
  return change(async s=>{
    if(provider==='outlook'){
      if(!grant.refresh)throw Error('Outlook did not authorize offline access.');
      await SecureStore.setItemAsync(refreshKey(id),grant.refresh);
    }
    cached.set(id,{...grant,expires:grant.expires || Date.now()+300000});
    return {accounts:[...s.accounts.filter(x=>accountKey(x)!==id),a],selected:id};
  });
}
export function selectMailbox(id:string|null){
  return change(async s=>{if(id && !s.accounts.some(a=>accountKey(a)===id))throw Error('Select a connected account.');return {...s,selected:id};});
}
export async function disconnectMailbox(id:string){
  const result=await change(async s=>{cached.delete(id);await SecureStore.deleteItemAsync(refreshKey(id));return {accounts:s.accounts.filter(a=>accountKey(a)!==id),selected:s.selected===id?null:s.selected};});
  return result;
}
export async function selectedMailbox(){
  const s=await mailboxes();return s.accounts.find(a=>accountKey(a)===s.selected);
}
async function access(a:MailAccount,interactive=true){
  const id=accountKey(a);
  if(!(await mailboxes()).accounts.some(x=>accountKey(x)===id))throw Error('This mailbox is disconnected.');
  const existing=cached.get(id);
  if(existing?.expires && existing.expires>Date.now()+60000)return existing.access;
  let request=pending.get(id);
  if(!request){
    request=(async()=>{
      const previous=a.provider==='outlook'?await SecureStore.getItemAsync(refreshKey(id)):null;
      if(a.provider==='outlook' && !previous)throw Error('Reconnect your Outlook account.');
      const grant:Grant=a.provider==='google'?await auth.authorize('google',a.address,interactive):await auth.refreshOutlook(previous);
      if(accountKey(await identity(a.provider,grant))!==id)throw Error('The provider returned a different account. Reconnect before continuing.');
      await change(async s=>{
        if(!s.accounts.some(x=>accountKey(x)===id))throw Error('This mailbox is disconnected.');
        if(grant.refresh)await SecureStore.setItemAsync(refreshKey(id),grant.refresh);
        cached.set(id,{...grant,expires:grant.expires || Date.now()+300000});return s;
      });
      return grant.access;
    })().finally(()=>pending.delete(id));
    pending.set(id,request);
  }
  return request;
}
export async function checkSentFolder(review:Review){
  const account=await selectedMailbox();
  if(!account||accountKey(account)!==review.mailAccount)throw Error('Select the original sending account to check its Sent folder.');
  const token=await access(account);
  const address=review.destination.address.toLowerCase(),subject=review.subject.trim().toLowerCase();
  let times:number[];
  if(account.provider==='google'){
    const {data}=await api(gmail+'/messages?labelIds=SENT&maxResults=12&q='+encodeURIComponent('to:'+address),token);
    const rows=await Promise.all((data.messages??[]).map(async (item:{id:string})=>{
      const url=gmail+'/messages/'+encodeURIComponent(item.id)+'?format=metadata&metadataHeaders=Subject';
      const row=(await api(url,token)).data;
      const header=row.payload?.headers?.find((h:{name:string})=>h.name.toLowerCase()==='subject');
      return String(header?.value??'').trim().toLowerCase()===subject?Number(row.internalDate):0;
    }));
    times=rows.filter((stamp:number)=>stamp>0);
  }else{
    const {data}=await api(graph+'/mailFolders/sentitems/messages?$top=30&$orderby=sentDateTime%20desc&$select=subject,toRecipients,sentDateTime',token);
    times=data.value.filter((m:{subject:string;toRecipients:{emailAddress:{address:string}}[]})=>
      (m.subject??'').trim().toLowerCase()===subject && m.toRecipients.some(r=>r.emailAddress.address.toLowerCase()===address)
    ).map((m:{sentDateTime:string})=>Date.parse(m.sentDateTime)).filter(Number.isFinite);
  }
  if((await mailboxes()).selected!==review.mailAccount)throw Error('Mailbox selection changed. Check again in the original account.');
  return times.length?'Sent contains a matching subject and recipient dated '+new Date(Math.max(...times)).toLocaleString()+'. Review the copy in your mail app before sending again.':
    'No matching copy appeared in the recent Sent results. Submission remains unconfirmed.';
}

export async function readMail(a:MailAccount,query='',important=false,interactive=true):Promise<MailItem[]>{
  const token=await access(a,interactive);
  if(a.provider==='google'){
    const q=query.trim() || ('in:inbox is:unread'+(important?' is:important':''));
    const {data}=await api(gmail+'/messages?maxResults=8&q='+encodeURIComponent(q),token);
    return Promise.all((data.messages || []).slice(0,8).map(async(m:{id:string})=>{
      const fields='&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Reply-To&metadataHeaders=Message-ID&metadataHeaders=To&metadataHeaders=Cc';
      return gmailItem((await api(gmail+'/messages/'+encodeURIComponent(m.id)+'?format=metadata'+fields,token)).data);
    }));
  }
  const filter=query?'$search='+encodeURIComponent('"'+query.replace(/["\\]/g,' ')+'"'):'$filter='+encodeURIComponent('isRead eq false'+(important?" and importance eq 'high'":''));
  const base=query?graph+'/messages':graph+'/mailFolders/inbox/messages';
  const {data}=await api(base+'?$top=8&'+filter+'&$select=id,conversationId,subject,from,replyTo,toRecipients,ccRecipients,bodyPreview,importance',token);
  return data.value.map(outlookItem);
}
export async function readReplyStatus(review:Review,thread:string,original:string){
  const a=await selectedMailbox();
  if(!a || accountKey(a)!==review.mailAccount)throw Error('Select the original account to check for a reply.');
  if(a.provider==='outlook'){
    const token=await access(a,false);
    const fields='id,conversationId,isDraft,from,toRecipients,sentDateTime,receivedDateTime';
    const sent=(await api(graph+'/messages/'+encodeURIComponent(original)+'?$select='+fields,token)).data;
    const filter=encodeURIComponent("conversationId eq '"+thread.replace(/'/g,"''")+"'");
    let url=graph+'/messages?$top=50&$select='+fields+'&$filter='+filter;
    for(let page=0;page<10;page++){
      const {data}=await api(url,token);
      if(!Array.isArray(data?.value))throw Error('Outlook returned an incomplete thread.');
      if(outlookReplyInPage(sent,data.value,thread,original,a.address,review.destination.address))return true;
      url=data['@odata.nextLink'];
      if(!url)return false;
      if(!url.startsWith(graph+'/messages?'))throw Error('Unexpected Outlook continuation address.');
    }
    throw Error('The Outlook thread exceeds the mobile check limit. Review it in Outlook.');
  }
  const {data}=await api(gmail+'/threads/'+encodeURIComponent(thread)+'?format=metadata&metadataHeaders=From',await access(a,false));
  return receivedGmailReply(data,thread,original,review.destination.address);
}
export async function readThread(a:MailAccount,item:MailItem):Promise<MailItem[]>{
  const token=await access(a);
  if(a.provider==='google'){
    const {data}=await api(gmail+'/threads/'+encodeURIComponent(item.thread)+'?format=metadata',token);
    return data.messages.slice(-8).map(gmailItem);
  }
  const clause="conversationId eq '"+item.thread.replace(/'/g,"''")+"'";
  const {data}=await api(graph+'/messages?$top=8&$filter='+encodeURIComponent(clause)+'&$select=id,conversationId,subject,from,replyTo,toRecipients,ccRecipients,bodyPreview,importance',token);
  return data.value.map(outlookItem);
}
export async function readMailText(account:MailAccount,item:MailItem){
  if((await mailboxes()).selected!==accountKey(account))throw Error('The selected mailbox changed. Check your inbox again.');
  if(account.provider==='google'){
    const {data}=await api(gmail+'/messages/'+encodeURIComponent(item.id)+'?format=full&fields=id,threadId,snippet,payload',await access(account));
    if(data?.id!==item.id || data.threadId!==item.thread)throw Error('The selected email could not be verified.');
    const body=plainGmailText(data.payload);
    if(body)return {text:body,label:'Message text'};
  }
  return {text:item.snippet,label:'Provider preview'};
}
export async function sendMail(review:Review,interactive=true):Promise<{text:string;thread?:string;message?:string}>{
  const state=await mailboxes();
  const a=state.accounts.find(x=>accountKey(x)===review.mailAccount);
  if(!a || state.selected!==review.mailAccount)throw Error('The sending account changed. Review a new draft before sending.');
  const token=await access(a,interactive);
  let file:MailFile|undefined;
  if(review.attachment){
    const {name,uri,digest,size}=review.attachment;
    if(size>2*1024*1024)throw Error('For a direct send choose a file of at most 2 MB, or open your email app.');
    file={name,bytes:await NativeModules.ArmanApps.mailAttachment(uri,digest)};
  }
  const {address}=review.destination, {body}=review.request;
  async function submit(url:string,payload:unknown){
    if((await mailboxes()).selected!==review.mailAccount)throw Error('The sending account changed. Review a new draft before sending.');
    return api(url,token,'POST',payload);
  }
  if(a.provider==='google'){
    if(review.forward && review.replyToMessage){
      if(file)throw Error('This forward already includes the original message as an attachment.');
      const raw=(await api(gmail+'/messages/'+encodeURIComponent(review.replyToMessage.id)+'?format=raw',token)).data.raw;
      if(typeof raw!=='string' || !raw || raw.length>2750000)throw Error('The original email is unavailable or too large to forward directly.');
      const base=raw.replace(/-/g,'+').replace(/_/g,'/');
      file={name:'forwarded.eml',bytes:base.padEnd(Math.ceil(base.length/4)*4,'=')};
    }
    const {data}=await submit(gmail+'/messages/send',gmailPayload(a,address,review.subject,body,review.forward?undefined:review.replyToMessage,file,review.cc));
    if(!data?.id)throw Error('Gmail returned no message receipt. Check Sent before trying again.');
    return {text:'Gmail accepted your email to '+address+'.',thread:data.threadId,message:data.id};
  }
  if(review.watchHours){
    const origin=review.replyToMessage;
    if(origin && !review.forward && origin.replyTo!==address)throw Error('Review the original reply address.');
    const payload=graphPayload(address,review.subject,body,file,review.cc).message;
    const route=origin?'/messages/'+encodeURIComponent(origin.id)+(review.forward?'/createForward':review.cc?.length?'/createReplyAll':'/createReply'):'/messages';
    let data;
    try{({data}=await submit(graph+route,origin?{message:payload}:payload));}
    catch(error){
      if(error instanceof Error && /unconfirmed/i.test(error.message))throw Error('Outlook could not confirm draft creation. Check Drafts. No send was requested.');
      throw error;
    }
    const ref=verifyOutlookDraft(data,address,review.cc || []);
    const {status}=await submit(graph+'/messages/'+encodeURIComponent(ref.message)+'/send',undefined);
    if(status!==202)throw Error('Outlook did not confirm acceptance. Check Sent.');
    return {text:'Outlook accepted your email to '+address+'.',...ref};
  }
  if(review.replyToMessage){
    const original=review.replyToMessage;
    if(!review.forward && original.replyTo!==address)throw Error('Review the original reply address.');
    // Reply directly in the provider thread. The reply body and recipients are explicitly reviewed.
    const payload=graphPayload(address,review.subject,body,file,review.cc);
    const {status}=await submit(graph+'/messages/'+encodeURIComponent(original.id)+(review.forward?'/forward':review.cc?.length?'/replyAll':'/reply'),{message:payload.message});
    if(status!==202)throw Error('Outlook did not confirm acceptance. Check Sent.');
  } else {
    const {status}=await submit(graph+'/sendMail',graphPayload(address,review.subject,body,file,review.cc));
    if(status!==202)throw Error('Outlook did not confirm acceptance. Check Sent.');
  }
  return {text:'Outlook accepted your email to '+address+'.'};
}
