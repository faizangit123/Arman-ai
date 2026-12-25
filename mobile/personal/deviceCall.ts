import {discussionOnly,quotedRequest} from './meaning.ts';

// A refusal is a constraint, never a device instruction. Only unquoted
// clauses can authorize the independent local reads considered by App.
const negative=/(?:\b(?:do\s+not|don['’]?t|never|avoid|without|stop|no|not\s+to|mat|mana|nahi+n?|na)\b|(?:^|\s)(?:मत|ना|नहीं|न|मना)(?=$|[\s।,.!]))/iu;
const voiceCall=/\b(?:call(?:s|ing)?|dial(?:ling|ing)?|ring(?:ing)?|telephone|(?:never|not|don['’]?t|avoid)\s+phon(?:e|ing)|phone\s+(?:mat|na|nahi|kar|laga)|fone)\b|कॉल|काल\s+कर|डायल|(?:फ़?ोन|घंटी)\s+(?:(?:भी|किसी को|मत|ना|नहीं|न)\s+)*(?:कर|लगा|मिल)/iu;
// In subject-object-verb order the recipient and case marker may
// intervene between a phone noun and a negated light verb. Apply this
// only as a veto within the same clause, never as positive call intent.
function prohibitsCall(clause:string){
  if(!negative.test(clause))return false;
  if(voiceCall.test(clause))return true;
  const words=clause.toLowerCase().match(/[\p{L}\p{M}]+/gu)??[];
  const phone=words.findIndex(w=>/^(?:phone|fone|फ़?ोन)$/u.test(w));
  if(phone<0)return false;
  const predicate=words.slice(phone+1,phone+10).join(' ');
  return /(?:^|\s)(?:lag[a-z]*|mil[a-z]*|kar[a-z]*|लगा\S*|मिला\S*|कर\S*)(?:\s|$)/u.test(predicate);
}
const disclose=/\b(?:shar(?:e|ing)|send(?:ing)?|forward\w*|post(?:ing)?|upload\w*|disclos\w*|reveal\w*|giv(?:e|ing)|tell|pass|message|text|email|bhej\w*|dena|deni|bata\w*)\b|भेज|बता|देना|देनी|दें|शेयर|साझा|पोस्ट|अपलोड|दिखा|मैसेज/iu;
const privateObject=/\b(?:address|phone|number|location|password|account|details|contact|private|pata|mobile|jaankari|data|information|anyone|anybody|kisi)\b|पता|पते|नं(?:बर|॰)|नम्बर|जानकारी|पासवर्ड|खाता|लोकेशन|संपर्क|किसी|विवरण/iu;
// A positive instruction about confidentiality is as binding as a negative.
// A descriptive noun phrase ("my private notes") alone isn't an instruction.
const protectedField=/\b(?:number|address|phone|email|contact|location|details|data|information|password|identity|name|mobile|pata|naam|jaa?nkaa?ri|no\.?|sampark|it|this)\b|नंबर|नम्बर|पता|पते|जानकारी|नाम|ईमेल|लोकेशन|संपर्क|विवरण|इसे|यह बात/iu;
const restricted=/\b(?:private|confidential|secret|undisclosed|to yourself|between (?:us|you and me|me and you)|niji|gupt|apn[ey] (?:hi )?(?:tak|paas|pas)|khud (?:hi )?(?:tak|ke paas)|hamare beech)\b|निजी|गोपनीय|गुप्त|अपने (?:ही )?(?:तक|पास)|खुद (?:तक|के पास)|हमारे बीच|आपस में/iu;
const preserve=/\b(?:keep|keeping|stay|stays|remain|remains|leave|hold|treat|want|need|should|must|rakh\w*|rahe\w*)\b|रख|रहे|रहना/iu;
// Store field categories only. Never pass a protected value, contact
// name or destination to the wording model or public research.
const privacyFields=[
  ['contact',/\b(?:contacts?|sampark)\b|संपर्क/iu],
  ['address',/\b(?:address|pata)\b|पता|पते/iu],
  ['number',/\b(?:number|mobile)\b|नं(?:बर|॰)|नम्बर/iu],
  ['location',/\blocation\b|लोकेशन/iu],
  ['identity',/\b(?:identity|name|naam)\b|नाम/iu],
] as const;
export type PrivacyField=typeof privacyFields[number][0];
// A confidentiality boundary can be relational, without a negative verb.
// Resolve the whole relation before splitting coordinated prohibitions.
const speakerBoundary=/(?:\b(?:h[au]m(?:a{1,2}r[ey])?|aapas|mere\s+(?:aur|or)\s+(?:aap|tum|tere|tumhare|aapke))(?:\s+(?:hi|dono[n]?|ke|ki|mein|bas|sirf)){0,4}\s+b(?:ee|i)ch\b|\bbetween\s+(?:the\s+)?(?:two\s+of\s+us|us\s+(?:two|both))\b|(?:हम(?:ारे)?|आपस|मेरे और (?:आप|तुम|तुम्हारे|तेरे))(?:\s+(?:ही|दोनों|के|की|में|बस|सिर्फ)){0,4}\s+बीच)/iu;
const confidential=(s:string)=>protectedField.test(s)&&(speakerBoundary.test(s)||restricted.test(s)&&(preserve.test(s)||
  /between (?:us|you and me|me and you)|(?:is|are) (?:private|confidential|secret)|हमारे बीच|निजी है|गोपनीय है/iu.test(s)));
// Resolve grammatical attachment without granting capability access.
// This is a lower bound on definite prohibitions. Ambiguous references
// still veto every outbound tool and never enter public retrieval.
function directedVeto(clause:string){
  const marker=negative.exec(clause);
  if(!marker)return false;
  const left=clause.slice(0,marker.index).trim();
  const right=clause.slice(marker.index+marker[0].length).trim();
  const before=voiceCall.test(left)||prohibitsCall(clause)&&
    /(?:^|\s)(?:phone|fone|फ़?ोन)(?=\s|$)/iu.test(left);
  if(/^(?:phone|fone)\b/iu.test(right)&&prohibitsCall(clause))return true;
  const after=voiceCall.exec(right);
  // Negative operator governing the communication predicate, or a
  // negative light verb after its object in head-final languages.
  if(after&&(!right.slice(0,after.index).trim()||/^(?:ever\s+)?(?:make|place|start|dial|return|receive|take)\b/iu.test(right)))return true;
  return before&&(!right||/^(?:kar|lag|mil|कर|लगा|मिल)/iu.test(right)||
    /(?:^|\s)(?:mat|मत|ना|न|never|stop)$/iu.test(marker[0].trim()));
}
// Strip bounded, unit-bearing quantities only for the sensitivity
// test. Retain the original constraint in the private question. Never
// consume digits adjacent to identifiers, separators or another number.
const privatePassage=(text:string)=>{
  const normalized=text.normalize('NFKC').replace(/[०-९]/gu,d=>String(d.charCodeAt(0)-2406));
  if((normalized.match(/[0-9]+/gu)??[]).length>1)return true;
  return sensitivePassage.test(normalized.replace(/(^|\s)[1-9]\d{0,2}\s*(?:seconds?|minutes?|hours?|mins?|hrs?|ghante?|minat|सेकंड|मिनट|घंटे|घंटा)(?=$|[\s,.!?।])/iu,'$1'));
};
const sensitivePassage=/[\p{N}\p{Cf}@:/\\“”"‘’]/u;
const explicitContact=(s:string)=>privateObject.test(s)||restricted.test(s)||disclose.test(s)||confidential(s);

export function outboundLimits(input:string){
  const text=input.normalize('NFC').replace(/[\u200b-\u200f\ufeff]/gu,'').replace(/[“"][^”"]*[”"]|‘[^’]*’/gu,' ').trim();
  if(!negative.test(text)&&!confidential(text))return;
  const sentences=text.split(/[.!?।。！？\n]+/u).map(s=>s.trim()).filter(Boolean);
  // A quotation or hypothetical cannot erase a separate real veto.
  const mention=(s:string)=>quotedRequest(s)||discussionOnly(s)||
    /^(?:if |suppose |what if |अगर |यदि |agar )/iu.test(s);
  if(mention(text)&&!sentences.some(s=>!mention(s)&&(confidential(s)||
    negative.test(s)&&(prohibitsCall(s)||disclose.test(s)))))return;
  let call=false,sharing=confidential(text);
  const independent:string[]=[];
  // Scope protected categories to the clauses that actually restrict
  // disclosure. Never copy a value, name or unrelated advice subject.
  const privateClauses:string[]=[];
  const transfers=/\b(?:shar(?:e|ing)|send(?:ing)?|forward\w*|disclos\w*|post(?:ing)?|upload\w*|reveal\w*|messages?|texts?|emails?|sms|whatsapp|bhej\w*)\b|साझा|भेज|शेयर|मैसेज|संदेश/iu;
  const reveals=(clause:string)=>transfers.test(clause)||disclose.test(clause)&&privateObject.test(clause);
  for(const clause of text.split(/\s*(?:[,;।!?]+|\b(?:and|but|or|aur|lekin|magar)\b|(?:^|\s)(?:और|लेकिन|मगर|या)(?=\s))\s*/iu)){
    if(!clause.trim())continue;
    if(confidential(clause)||negative.test(clause)&&reveals(clause))privateClauses.push(clause);
    if(confidential(clause)&&!negative.test(clause))continue;
    if(!negative.test(clause)){independent.push(clause.trim());continue;}
    call||=prohibitsCall(clause);
    sharing||=reveals(clause);
  }
  if(!call&&!sharing)return;
  // A coordinated object can inherit negation. It cannot confer consent.
  if(voiceCall.test(text))call=true;
  // Bind a trailing verb to its own object, not to a phone/contact
  // mentioned in a different clause (e.g. an independent clock read).
  sharing||=independent.some(reveals);
  const remaining=independent.filter(c=>!voiceCall.test(c)&&!reveals(c));
  // A coordinated negative may extend across "and" or "or". Only a
  // separate contrasting request can authorize a private local count.
  const parts=text.split(/\s+(?:but|lekin|magar|लेकिन|मगर|परंतु)\s+/iu);
  const denied=(part:string)=>negative.test(part)||confidential(part);
  const positive=parts.length===2&&parts.filter(denied).length===1?
    parts.find(c=>!denied(c))?.replace(/^[,; ]+|[,.!?;। ]+$/gu,''):undefined;
  // A boundary between speakers may itself contain a conjunction.
  const protectedScope=privateClauses.length?privateClauses.join(' '):confidential(text)?text:'';
  const fields=sharing?privacyFields.filter(([,pattern])=>pattern.test(protectedScope)).map(([field])=>field):[];
  // A separable question can be considered by the local advice-only
  // decoder. No destination, private fact or vetoed clause accompanies
  // it. Never let the remainder re-enter planning or the journal.
  // A resource constraint may itself be a negative sentence. Pass
  // one contiguous, entirely nonsensitive span, or nothing. Picking
  // just the question risks losing a limit on the proposed method.
  // Contrast may separate a genuine prohibition from the next
  // question without a full stop. Never detach across a conjunction
  // that could extend the prohibition, or split an unresolved object.
  const segments=sentences.flatMap(sentence=>{
    const clauses=sentence.split(/\s*(?:;|[—–]|\s+(?:but|lekin|magar|लेकिन|मगर)\s+)\s*/iu).filter(Boolean);
    return clauses.length===2&&clauses.some(s=>directedVeto(s)||confidential(s))?clauses:[sentence];
  });
  const excluded=segments.map(s=>directedVeto(s)||confidential(s)||negative.test(s)&&reveals(s));
  const first=excluded.indexOf(false),last=excluded.lastIndexOf(false);
  const separate=first<0?[]:segments.slice(first,last+1);
  const detached=excluded.includes(true)&&!excluded.slice(first,last+1).includes(true)&&
    separate.length>0&&separate.every(s=>!explicitContact(s)&&!privatePassage(s)&&
      !voiceCall.test(s)&&!prohibitsCall(s)&&!transfers.test(s));
  const localRequest=positive&&remaining.some(c=>c.replace(/[,.!?;। ]+$/gu,'')===positive)?positive:undefined;
  const adviceRequest=detached&&!privatePassage(input)&&!(localRequest&&independentCount(localRequest))&&text.length<=640?
    separate.join('. '):undefined;
  return {call,sharing,...adviceRequest?{adviceRequest}:{},...fields.length?{fields}:{},independent:remaining,
    localRequest};
}

// A broad veto can join a description to an unrelated negative
// sentence. This gate only permits a second, local reading of intent.
// It never changes the veto, strips a clause or grants an action.
export function callContextCandidate(input:string){
  if(input.length>640||privatePassage(input))return false;
  const limits=outboundLimits(input);
  if(!limits?.call||limits.sharing||limits.localRequest)return false;
  const text=input.normalize('NFC');
  if(explicitContact(text))return false;
  const parts=text.split(/[.!?।。！？,;\n]+/u).map(s=>s.trim()).filter(Boolean);
  return parts.some(part=>voiceCall.test(part))&&parts.some(part=>negative.test(part))&&
    !parts.some(directedVeto);
}

export function independentCount(text:string){
  // A complete count clause only. No filtered subjects, recipient,
  // content request, notification access prompt or inferred account.
  const clause=text.normalize('NFC').trim().toLowerCase().replace(/\s+/gu,' ')
    .replace(/^(?:please |just |zara |मुझे |कृपया )/u,'');
  const subject=/^(?:(?:tell me )?how many (?:of )?(?:my )?(?:saved |scheduled )?(notes|reminders)(?: do i have| are there)?|count (?:my )?(?:saved |scheduled )?(notes|reminders))$/u.exec(clause);
  if(subject)return (subject[1]||subject[2])==='notes'?'notes':'reminders';
  const local=/^(?:mere |मेरे )?(?:kitne|कितने) (notes|reminders|नोट्स|रिमाइंडर|रिमाइंडर्स) (?:hain?|हैं|है)$/u.exec(clause);
  if(local)return /^(?:notes|नोट्स)$/u.test(local[1])?'notes':'reminders';
}
export const actions={call:'Call a contact',sms:'Draft a text message',whatsapp:'Draft a WhatsApp message',email:'Draft an email',
  app:'Open an installed app',store:'Find an app in Google Play',maps:'Open directions',note:'Save a note',none:'Continue the conversation'} as const;
type Kind=keyof typeof actions;
export type DeviceCall={kind:Exclude<Kind,'none'>;target:string;body:string};
export function canInterpret(text:string){
  return !outboundLimits(text)&&!quotedRequest(text)&&!discussionOnly(text)&&text.length<=750&&!/["“”]|\b(?:never|without|don't|do not|if|unless|instead|why|how to|how do|how can|should i)\b/i.test(text)&&
    /contact|ring|phone|call|message|text|whatsapp|email|mail|sms|app|store|launch|navigate|direction|note|remember|kholo|bhej|likh|bula|khol|raasta|yaad rakh|भेज|खोल|फ़ोन|फोन|कॉल|लिख|रास्ता/i.test(text);
}
export function groundedCall(raw:string,request:string):DeviceCall|undefined{
  try{
    if(outboundLimits(request)||quotedRequest(request)||discussionOnly(request))return;
    const v=JSON.parse(raw);
    if(v?.tool==='call'&&(!voiceCall.test(request)||negative.test(request)))return;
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
