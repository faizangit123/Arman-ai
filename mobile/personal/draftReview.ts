import {emailAddress,type Review} from './communication.ts';

export type ReviewChannel='call'|'dialer'|'email'|'SMS'|'WhatsApp';
export type DraftObservation={kind:'draft';channel:ReviewChannel;target:string;
  stage:'review'|'app review'|'schedule review'|'dismissed';when?:string};

export function draftObservation(draft:Review,directSms:boolean,dismissed=false):DraftObservation{
  const {kind,draftOnly}=draft.request;
  const channel=kind==='whatsapp'?'WhatsApp':kind==='sms'?'SMS':kind==='dial'?'dialer':kind;
  const app=kind==='dial'||kind==='call'&&draftOnly||kind==='email'&&!draft.mailAccount||
    kind==='sms'&&(!directSms||draftOnly)||kind==='whatsapp'&&!draft.notificationKey;
  return {kind:'draft',channel,target:draft.destination.name.trim()||draft.destination.address,
    stage:dismissed?'dismissed':app?'app review':draft.sendAt?'schedule review':'review',
    when:!dismissed&&draft.sendAt?new Date(draft.sendAt).toLocaleString():undefined};
}

export function matchesReview(draft:Review,current:Review|null,now=Date.now()){
  if(current!==draft||!draft.destination.address.trim()||draft.request.body.length>4000||
    draft.subject.length>200||/[\r\n]/.test(draft.subject))return false;
  if(!['call','dial'].includes(draft.request.kind)&&!draft.request.body.trim())return false;
  if(draft.request.kind==='email'&&!emailAddress(draft.destination.address))return false;
  return draft.sendAt===undefined||draft.request.kind==='email'&&!!draft.mailAccount&&Number.isFinite(draft.sendAt)&&draft.sendAt>now;
}

// Never carry forward the prior thread, attachment, schedule, goal approval,
// account aliases or CC list. Only the explicitly reviewed addressee remains.
export function followUpTarget(prior:Review,mailbox:string){
  const target=emailAddress(prior.destination.address);
  if(!mailbox||mailbox!==prior.mailAccount||prior.request.kind!=='email'||!target||
    !prior.subject.trim()||prior.subject.length>200||/[\r\n]/.test(prior.subject))return;
  return {mailAccount:mailbox,fromAddress:prior.fromAddress,destination:{...prior.destination},
    subject:prior.subject,request:{kind:'email',recipient:target,body:''}} satisfies Review;
}

export function sameFollowUp(a:Review,b:Review){
  return a.mailAccount===b.mailAccount&&a.fromAddress===b.fromAddress&&a.request.kind===b.request.kind&&
    a.destination.address===b.destination.address&&a.destination.name===b.destination.name&&a.subject===b.subject;
}

export function draftAnchors(text:string){
  return (text.match(/https?:\/\/[^\s]+|[^\s@]+@[^\s@]+|\p{N}+(?:[.:/-]\p{N}+)*|[$₹€£%]/gu)??[]).sort();
}

export function preservesDraft(before:string,after:string){
  return !!after.trim()&&after.length<=4000&&JSON.stringify(draftAnchors(before))===JSON.stringify(draftAnchors(after));
}

// A proposal to review is not permission to contact someone. Bind explicit
// final authorization to the visible channel, retaining the tapped option.
export function reviewApproval(draft:Review,input:string){
  const value=input.trim().replace(/[.!?]+$/,'').replace(/^(?:yes|perfect|okay|ok)[, ]+/i,'');
  const kind=draft.request.kind;
  if(kind==='call'||kind==='dial'){
    if(/^open (?:the )?dialer$/i.test(value))return 'composer';
    if(/^call (?:now|them|him|her)$|^place the call$/i.test(value))
      return draft.request.draftOnly||kind==='dial'?'composer':'direct';
    return;
  }
  if(/^open (?:the )?draft$/i.test(value)&&!draft.notificationKey)return 'composer';
  if(/^send it$/i.test(value)||kind==='email'&&/^send the email$/i.test(value)||
     kind!=='email'&&/^send the message$/i.test(value))return 'direct';
}
