import type {Review} from './communication';

export function isThreadReply(r:Review){
  return r.request.kind==='email' && !!r.replyToMessage && !r.forward && !r.notificationKey;
}
export function replyAction(r:Review){
  return !r.mailAccount?'Open draft':r.sendAt?'Schedule email':'Send email';
}
export function maySubmit(r:Review,current:Review|null,busy:boolean,now=Date.now()){
  if(current!==r||busy||!isThreadReply(r)||!r.destination.address.trim())return false;
  if(!r.request.body.trim()||r.request.body.length>4000||r.subject.length>200||/[\r\n]/.test(r.subject))return false;
  if(r.sendAt!==undefined&&(!r.mailAccount||!Number.isFinite(r.sendAt)||r.sendAt<=now))return false;
  return true;
}
