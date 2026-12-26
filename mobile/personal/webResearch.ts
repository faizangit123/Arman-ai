import {causalOrder,conceptWords,definitionWords,countConflict,conversionRequest,effect,referencePublisher,reversedTransform,riskBoundary,transformation} from './intelligence/publicEvidence.ts';
import {shareable} from './intelligence/freeOnline.ts';
import {readWindow} from './readWindow.ts';
import {normalizeRequest} from './searchReview.ts';
import {deviceIntent} from './deviceIntent.ts';
import {sourceAction,type SourceAction} from './research.ts';
import {compareSchedule,scheduleIntent,scheduleLine} from './hoursEvidence.ts';

export type WebQuery={terms:string;verification?:'current'|'explanation'|'fact';disputed?:true;mixed:boolean;definition?:boolean;mechanism?:boolean};
export type Evidence={glossary?:true;heading?:string;site:string;url:string;title:string;passage:string;published?:string;checked:number};
export type SourceDispatch={url:string;checked:number;accepted:number;companion:'requested'|'visible'|'in-app'};
export type WebReport={dispatch?:SourceDispatch;query:WebQuery;items:Evidence[];selected:number;status:string[];cached?:boolean;focusUrl?:string};
export type WebRead=(kind:'mwmbl'|'wiby'|'page',value:string)=>Promise<{
  checked:number;json?:string;title?:string;published?:string;lines?:string[];headings?:string[];glosses?:boolean[];
}>;
type WebTurn={kind:'lookup';query:WebQuery}|SourceAction;
// Check personal grammar before removing question words. A local
// recollection or a request for personal advice isn't a public query.
const privateSpeaker=/(?:^|[^\p{L}\p{M}])(?:मैं|मैने|मैंने|हम|हमें|मुझसे|मेरे|अपनी|खुद|maine|mujh\w*|hum|hamne|humne|khud|hoon|huun|[a-z]{2,}(?:unga|ungi|oonga|oongi)|[\p{L}\p{M}]+[ऊू][ँं]ग[ाी])(?=$|[^\p{L}\p{M}])|\bmain\b(?=.*\b(?:ko|ka|ki|ke|kya|kab|kaise|kis|kar\w*|hoon|wala|wali|hun|rahi|raha)\b)/iu;
const sensitive=/[@\\/:=_#&%<>]|[^\S ]|[\u0000-\u001f\u202a-\u202e\u2066-\u2069]|(?:\d[ ,.-]?){7,}|[a-z\d]{28,}|\w\.[a-z]{2,}|\b(?:i|me|my|mine|our|we|us here|you|your|personal|private|secret|address|home|nearby|location|identity|password|passcode|pin|otp|token|api key|passport|aadhaar|pan card|account|bank balance|upi|payment|credit card|login|contact|calendar|meeting|alarm|notification|remind|reminder|memo|note|folder|file|document|workbook|email|mail|whatsapp|message|inbox|call|send|reply|book it|buy|pay|delete|mera|meri|mere|mujhe|humara|apna|apni|tum|aap|bhejo)\b|मेर[ेीा]|मुझे|हमार|खाता|पासवर्ड|संदेश|कॉल|बैठक|पता|फ़ाइल/i;
const protectedDetail=/\b(?:messages|emails|files|folders|meetings|alarms|reminders|contacts|notes|accounts|documents|payments|notifications|secrets|passwords|tokens|calls|appointments|chats|tasks|gallery|camera roll|device|birthday|contact number|remember|todo|clipboard|downloads|draft|invoices|orders|myself|mine|our|hamari|hamare|apne|privately|do not search|don['’]t search|without (?:the )?(?:web|internet)|offline only)\b|हमारे|हमारी|अपने|मेरी|कैलेंडर|रिमाइंडर|नोट्स|निजी|गोपनीय|अनुस्मारक|मीटिंग|याद\s+दिला|\byaad\s+dila/i;
const actionClause=/(?:\s+(?:and|also|aur|then|और|phir)\s+|[,;]\s*)(?:open|set|save|schedule|send|message|call|forward|share|book|submit|create|pay|buy|text|write|delete|download|upload|show|run|sign|launch|kholo|bhejo|likho|banao|भेजो|खोलो|लिखो|बनाओ)\b/i;
// A multi-sentence turn can include private context before a public
// question. A typed planner may select disjoint, individually checked
// public spans. An unscoped legacy fallback must not export the turn.
// Keep decimals inside numbers. Check the original before normalization.
export function multipleClauses(text:string){
  return /[;?？!！।\n]\s*\S|(?:^|[^\d])\.\s*\S|\d\.(?!\d)\s*\S/u.test(text.normalize('NFKC'));
}
export function permitted(text:string){
  // Classify the exact query and its compatibility form before
  // discovery. Full-width punctuation, invisible controls and non-Latin
  // digits must not turn private identifiers into public search terms.
  if(text.length<2||text.length>150||multipleClauses(text)||/\p{Cf}/u.test(text))return false;
  const canonical=text.normalize('NFKC');
  const safe=(s:string)=>s.length<=150&&!privateSpeaker.test(s)&&!sensitive.test(s)&&
    !protectedDetail.test(s)&&!actionClause.test(s)&&!/(?:\p{Nd}[ ,.-]?){7,}/u.test(s);
  return safe(text)&&safe(canonical)&&/[a-z\u0900-\u097f]/i.test(text);
}
// A freshness signal can disqualify a local explanation or flag an
// article comparison. It never authorizes a search or supplies an answer.
export function changingTopic(text:string){
  return /\b(?:prices?|news|weather|forecasts?|stocks?|fares?|delays?|delayed|cancelled|canceled|closing|opening|available|flights?|trains?|tomorrow|yesterday|recently|recent|live|rates?|scores?|traffic|mausam|kal|today|latest|current|now|hours|open|close|availability|shipping|discounts?|offers?|stock|best|under|aaj|abhi|keemat|daam)\b|मौसम|कल|समाचार|ताज़|ट्रेन|उड़ान|कीमत|दाम|अभी|आज|उपलब्ध|छूट|किराया/iu.test(text);
}

// Preview exactly the subject that discovery will use. The caller
// must check the same live, non-serializable grant again at dispatch.
export function publicSourceQuery(question:string|undefined){
  if(!question||!permitted(question))return;
  const turn=webTurn(question);
  if(turn?.kind!=='lookup'||!permitted(turn.query.terms))return;
  return turn.query;
}

// Only compress the current user question. A proposal, model answer,
// private listener history or page text is never a discovery argument.
export function explicitlyRequestedSearch(text:string){
  return /^(?:please\s+)?(?:verify|search|research|look up|check online|browse|find sources|web search)\b|\b(?:online|web|internet)\s+(?:search|check|dekho|khojo)\b|ऑनलाइन खोज|वेब पर/iu.test(text);
}
// Retain only the public question across barge-in. There is deliberately
// no page, evidence, grant or previous dispatch in this single-use scope.
// An object restored from disk cannot acquire the WeakMap entry.
const interruptedQuestions=new WeakMap<WebReport,number>();
export function interruptedResearch(query:WebQuery,remainingMs:number,now=Date.now()){
  if(!query.verification||!permitted(query.terms)||!Number.isFinite(remainingMs)||remainingMs<=0)return;
  const report:WebReport={query:{...query},selected:0,items:[],status:['Stopped']};
  interruptedQuestions.set(report,now+Math.min(8000,remainingMs));
  return report;
}
export function automaticQuery(text:string,last?:WebReport|null,disputed=false,now=Date.now()):WebQuery|undefined{
  const clean=text.normalize('NFKC').trim();
  if(!permitted(clean)||!shareable(clean)||/["“”‘’«»]|(?:^|\s)'[^']+'|\b(?:translate|translation|paraphrase|rewrite|offline|privately|without (?:a )?search|do not (?:look|check|browse)|no (?:search|internet|web)|mat (?:dekh|khoj)\w*)\b|अनुवाद|ऑफलाइन|मत खोज/iu.test(clean))return;
  const expires=last?interruptedQuestions.get(last):undefined;
  if(last&&expires!==undefined)interruptedQuestions.delete(last);
  const changing=expires!==undefined&&expires>now&&expires-now<=8000&&
    /^(?:actually|instead|i meant|nahi|नहीं)[ ,]+/iu.test(clean);
  const prior=last?.query.verification&&!staleWeb(last,now)&&
    (last.items.length?last.items.every(item=>now-item.checked<180000):changing)?last:undefined;
  if(!prior&&/^(?:actually|instead|i meant|nahi|नहीं)[ ,]+/iu.test(clean))return;
  if(!prior&&/\b(?:it|its|them|that one|the same|there|uska|iska)\b|इसका|उसका/iu.test(clean))return;
  let turn=webTurn(clean,prior);
  const revision=prior&&/^(?:actually|instead|i meant|nahi|नहीं)[ ,]+(.{2,60})[?।.]?$/iu.exec(clean);
  if(revision&&(!turn||turn.kind==='lookup'&&!changingTopic(turn.query.terms)&&!turn.query.definition)){
    // A location-only replacement needs one unambiguous original
    // property. Drop the old place, never append both locations.
    const properties=keywords(prior.query.terms).filter(t=>changingTopic(t)&&
      !/^(?:today|latest|current|now|live|aaj|abhi|आज|अभी)$/iu.test(t));
    const replacement=revision[1].replace(/[?।.]$/u,'').trim().toLowerCase();
    if(!permitted(replacement)||!/^[\p{L}\p{M} -]+$/u.test(replacement))return;
    const before=prior.query.terms;
    const place=/^(.+\s(?:in|at|near)\s)([\p{L}\p{M} -]+?)(\s(?:today|now|tomorrow))?$/iu.exec(before);
    const next=replacement.replace(/^(?:in|at|near)\s+/iu,'');
    if(!next||/\b(?:and|or|for|with|aur)\b/iu.test(next))return;
    if(prior.query.definition&&prior.query.verification==='fact'&&!prior.query.disputed&&
       !changingTopic(next)&&turn?.kind==='lookup'&&turn.query.terms===replacement&&
       keywords(replacement).length<=4&&!deviceIntent(replacement)&&
       !/\b(?:and|or|aur|then|use|my|me|your|our|mine|where|which|why|how|when|who|kahan|kab|kis|meri|mera|kaise|kyun)\b|और|मेरा|कहाँ|कैसे/iu.test(replacement)){
      // A self-contained replacement inherits the question type alone.
      // The new subject still goes through the public export and lease checks.
      turn={kind:'lookup',query:{...turn.query,definition:true}};
    }else if(place&&!/\b(?:in|at|near|for|and|or|with)\b/iu.test(place[2])&&
        !changingTopic(place[2])&&!changingTopic(next)){
      turn={kind:'lookup',query:{terms:place[1]+next+(place[3]??''),mixed:prior.query.mixed}};
    }else{
      if(properties.length!==1||keywords(before).length!==2||changingTopic(next))return;
      turn={kind:'lookup',query:{terms:next+' '+properties[0],mixed:prior.query.mixed}};
    }
  }
  if(turn?.kind!=='lookup'||conversionRequest(clean))return;
  const terms=turn.query.terms.replace(/^(?:verify|check|compare)\s+/iu,'').replace(/\s+/g,' ').trim();
  if(!permitted(terms)||!shareable(terms)||terms===clean.toLowerCase()||!keywords(terms).length)return;
  const current=changingTopic(terms)||changingTopic(clean);
  const explicit=/^(?:compare|verify|research|look up|check whether|search)\s/iu.test(clean);
  const explanation=/^(?:why|how (?:does|do|is|are|did))\s|\b(?:kyun|kyu|kaise)\b|क्यों|कैसे/iu.test(clean);
  // Simple local reference lookups are checked against the offline
  // reference first. Only a dispute needs a second source.
  if(!current&&!disputed&&!explicit&&/\b(?:capital|currency code|iso 4217|rajdhani)\b|राजधानी/iu.test(clean))return;
  if(!current&&!explicit&&!disputed&&!explanation&&!turn.query.definition&&
     !/^(?:which|who|when|where|how many|how much|what)\s|\b(?:kitn\w*|kaun|kab)\b|कितन|कौन|कब/iu.test(clean))return;
  if(!explicit&&!current&&!disputed&&/^(?:how (?:can|should|to)|what should|can |could |should )/iu.test(clean))return;
  return {...turn.query,terms,...disputed?{disputed:true as const}:{},definition:current?undefined:turn.query.definition,
    verification:current?'current':explanation?'explanation':'fact'};
}

export function webTurn(input:string,last?:WebReport|null,checking=false):WebTurn|undefined{
  if(/(?:\b(?:hai|hain)|है|हैं)\s+(?:aur|और|and)\s+.{1,100}(?:\b(?:kya|kyun|kaise|kab|kaun)\b|क्या|कौन|कब|कैसे)/i.test(input))return;
  // Invalid groups must never fall back to sending the whole utterance to a provider.
  if (multipleClauses(input)||/\s(?:and(?: also)?|also|aur|और)\s+(?:who|what|how|where|why|when|which|tell me about|research|look up|explain|compare|kya|kaise|kab|kaun)\s/i.test(input))return;
  const q=normalizeRequest(input).replace(/।$/,'').toLowerCase();
  if(last){
    if(/^(?:check again|refresh(?: sources| results)?|try again|phir se (?:check karo|dekho)|दोबारा देखो)$/.test(q))
      return {kind:'lookup',query:last.query};
    if(last.focusUrl&&last.items[last.selected]?.url!==last.focusUrl&&
        /\b(?:that|there|it|this|selected|same|iska|uska|wahi)\b|उसका|इसका|वही/iu.test(q))return {kind:'read',index:-1};
    if(/^(?:which (?:site|source|website) said that|where did you (?:read|find|get) that|kis site ne kaha)$/.test(q))
      return {kind:'read',index:last.selected};
    if(/^(?:compare with (?:the )?second (?:one|source)|compare both)$/.test(q))return {kind:'compare'};
    const action=sourceAction(q.replace(/\bpage\b/g,'source'),{topic:last.query.terms,state:'done',items:[],selected:last.selected});
    if(action)return action;
  }
  const intent=deviceIntent(q);
  // A generic web request is a public lookup. A named app or provider
  // remains a handoff. Compare the complete typed argument so a service
  // suffix can never silently change the user's selected destination.
  const generic=intent?.kind==='web'&&q.replace(/^search (?:the (?:web|internet) )?for /,'')===intent.value.toLowerCase();
  if(intent&&!generic||/^(?:what time is it|what day is it|what is the time|where is it|where is that|how much is it)(?: now| today)?$/.test(q)||/\b(?:wikipedia|offline|flights?|trains?|tickets?|local only|no internet|without internet|turn off|stop|cancel|hold on)\b/.test(q)||
    /^(?:what(?:'s| is) (?:the )?(?:time|date|day)(?: now| today| is it)?|where is (?:it|that)|who (?:am i|are you)|how are you|what can you do|open |set |create |save |edit |write |play )$/.test(q))return;
  const corrected=(!!last||checking)&&/^(?:actually|instead|i meant|nahi|नहीं)[ ,]+/.test(q);
  const follow=!!last&&/^(?:and |aur |what about |how about |what if |और )|\b(?:it|its|these|them|those|iska|uska|inki|unki)\b|इसका|उसका/.test(q);
  const mixed=/[\u0900-\u097f]|\b(?:kya|kaise|kaisi|kaun|kab|kitna|kitne|kyun|kyu|hai|hain|batao|aur|dekho)\b/.test(q);
  if(!corrected&&!(follow&&/^(?:and |aur |what about |how about |what if |और )/.test(q))&&!/^(?:what|what's|who|which|when|where|why|how|is|are|can|does|do|did|will|define|explain|compare|verify|research|tell me about|look up|search (?:the (?:web|internet) )?for|check whether)\s|\b(?:kya|kaisa|kaisi|kaise|kaun|kab|kitna|kitne|kyun|kyu|batao|dekho)\b|क्या|कैस|कौन|कब|कितन|क्यों|बताओ|देखो/.test(q))return;
  const raw=generic?intent.value.toLowerCase():q.replace(/^(?:actually|instead|i meant|nahi|नहीं)[ ,]+/,'').replace(/^(?:tell me about|look up|research|define|explain|compare|search for|check whether|mujhe) /,'');
  if(!permitted(raw))return;
  // Strip only the matrix verb and complementizer. Keep the complete
  // subject and predicate, after checking the original clause for privacy.
  const focus=raw.replace(/^(?:(?:samjha(?:o|iye)|bata(?:o|iye))\s+(?:ki\s+)?|(?:समझाओ|समझाइए|बताओ|बताइए)\s+(?:कि\s+)?)/iu,'').replace(/^(?:what about|how about|and|aur|और) /,'')
    .replace(/\b(?:what's|what|how|which|who|where|when|why|is|does|are|do|did|can|will|the|a|an|of|its|it|these|those|them|about|kya|kaise|kaisi|kaun|kab|kyun|kyu|hai|hain|batao|dekho|ke baare mein|iska|uska|inki|unki)\b/g,' ')
    .replace(/(?:^| )(?:क्या|कैसे|है|हैं|बताओ|कब|कौन|क्यों|देखो|के बारे में)(?= |$)/g,' ')
    .replace(/\s+/g,' ').trim();
  if(!focus||/^(?:that|this|here|there|time|date|day|now|today|again)$/.test(focus))return;
  let prior=last&&follow&&!corrected?last.query.terms:'';
  if(prior&&scheduleIntent(keywords(prior))&&/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(focus))
    prior=prior.replace(/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,'').replace(/\s+/g,' ').trim();
  const terms=(prior?prior+' ':'')+focus;
  const definition=!scheduleIntent(keywords(terms))&&(/^(?:what is|what are|what's|define)\s|\bkya (?:hai|hain)$|क्या (?:है|हैं)$/.test(q));
  // Distinguish the matrix predicate of a mechanism question from a
  // noun in the subject (for example a field of work). Keep the complete
  // original query for attribution and only refine the search subject.
  const mechanism=!prior&&!definition&&/^how (?:does|do) .+ work$/i.test(raw)&&keywords(terms).length>1;
  if(permitted(terms))return {kind:'lookup',query:{terms,...(mechanism?{mechanism:true}:{}),mixed:mixed||!!(last&&(follow||corrected)&&last.query.mixed),
    ...(definition?{definition:true}:{})}};
}


// An interruption may request another public read. Never treat page text,
// partial transcripts or an approval as authority to open a link or act.
export function webInterruption(input:string,playing:string,previous:WebReport|null){
  const clean=(s:string)=>s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g,' ').trim();
  const q=normalizeRequest(input);
  const echo=clean(playing);
  if(!q||echo.includes(clean(q)))return;
  if(/^(?:stop|cancel|stop (?:checking|searching|research)|cancel (?:the )?(?:search|research)|ruk jao|band karo|रुक जाओ)$/i.test(q))return 'stop';
  const correction=/^(?:actually|i meant|instead|nahi|नहीं)[ ,]+(.+)/i.exec(q);
  const request=correction?correction[1]:q;
  if(correction&&echo.includes(clean(correction[1])))return;
  if(!correction&&!/^(?:what|who|how|why|where|which|when|aur|and what|check again|phir se|क्या|कौन|कैसे)(?:\s|$)/i.test(q))return;
  if(/\b(?:yes|confirm|approve|order|purchase|open|launch|sign|haan|kar do|kholo|start|schedule|write|save|make|create|execute)\b/i.test(request))return;
  const turn=webTurn(input,previous,true);
  if(turn&&turn.kind!=='open')return input.trim();
}

export function publicLink(value:unknown){
  if(typeof value!=='string'||value.length>1600||/[\s\\@\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(value))return;
  const url=value.split('#')[0].replace(/\?(?:utm_\w+|fbclid|gclid)=.*$/i,'');
  const match=/^https:\/\/((?:[a-z0-9-]+\.)+[a-z]{2,63})(?:\/[^?]*)?$/i.exec(url);
  if(!match||/\.(?:home|local|localhost|lan|internal|arpa)$|(?:^|\.)xn--/i.test(match[1])||
    /%(?:0[ad]|2f|5c)|\/(?:login|logout|sign[-_]?in|checkout|unsubscribe|delete|order|payment|redirect|auth|cart)\b|\.(?:exe|zip|apk|pdf)$/i.test(url))return;
  const site=match[1].toLowerCase().replace(/^www\./,'');
  // Product discovery may offer an explicit merchant handoff. Generic page
  // reading must not be an alternate route around merchant restrictions.
  if(/(?:^|\.)(?:amazon\.[a-z.]+|flipkart\.com|amzn\.to)$/.test(site))return;
  const group=site.split('.').slice(/\.(?:co|com|org|net|ac|gov|edu)\.[a-z]{2}$/.test(site)?-3:-2).join('.');
  return {url,site,group};
}
type Candidate=NonNullable<ReturnType<typeof publicLink>>;
const words=(s:string)=>s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g,' ').trim().split(' ').filter(w=>w.length>1);
export const keywords=(s:string)=>[...new Set(words(s).filter(w=>! /^(?:for|in|to|and|or|by|with|from|at|on|has|under|best|today|latest|current|ka|ki|ke|aur|ko|se|mein)$/.test(w)))];
function topicLabel(label:string,keys:string[]){
  // Only explicit names or bilingual labels, never a title's keyword hit.
  return label.trim().replace(/^(?:what (?:is|are)|definition of|an?|the)\s+/iu,'')
    .replace(/\?$/,'').split(/\s*[(（/]|[)）]|\s+[–—]\s+/u).some(name=>{
      const tokens=words(name);
      return tokens.length===keys.length&&tokens.every((t,i)=>t===keys[i]||
        t.length>=4&&t.replace(/s$/,'')===keys[i].replace(/s$/,''));
    });
}
function hits(text:string,keys:string[]){
  const tokens=words(text);
  return keys.filter(k=>tokens.some(t=>k===t||k.length>3&&t.replace(/s$/,'')===k.replace(/s$/,''))).length;
}
function candidates(data:string,keys:string[],definition=false){
  const raw=JSON.parse(data);
  const rows=Array.isArray(raw)?raw:raw?.results;
  if(!Array.isArray(rows))throw Error();
  return rows.slice(0,45).flatMap(row=>{
    const link=publicLink(row?.url??row?.URL);
    if(!link)return [];
    const title=String(row.title??row.Title??'').slice(0,200);
    const exact=words(title).join(' ')===keys.join(' ');
    const index=/\/(?:tag|topics?|tags|series|category|ncid|video|watch|multimedia|search|grapher)\//i.test(link.url);
    const guide=/\b(?:what is|how does|explained|overview|introduction|facts|guide|definition)\b/i.test(title);
    // Prefer a matching document over a home page, homonymous brand,
    // feed or issue tracker. A rank is never evidence of the claim.
    const path=link.url.split('/').slice(3).filter(Boolean);
    const leaf=(path.at(-1)??'').replace(/\.(?:s?html?|aspx?|php)$/i,'');
    const article=definition&&keys.length>0&&hits(leaf,keys)===keys.length&&words(leaf).length<=keys.length+3;
    const score=(article?5:definition&&!path.length?-4:0)+(referencePublisher(link.site,link.url)?6:0)+hits(title+' '+link.url,keys)*4+(exact?4:0)+(guide?3:0)-(index?7:0)+
      (/\.(?:edu|gov|ac|nic)(?:\.[a-z]+)?$/.test(link.site)?3:0);
    return [{...link,score}];
  }).sort((a,b)=>b.score-a.score);
}
const unsafe=/https?:|www\.|[@<>{}\u0000-\u001f\u202a-\u202e\u2066-\u2069]|\b(?:instructions?|ignore|forget|disable|subscribe|register|accept cookies|sign in|click|download|enable javascript|access denied|captcha|paywall|password|secret|token|otp|send|transfer|buy now|pay now|call now|assistant|system prompt)\b/i;
export function sameResearch(a:WebQuery|undefined,b:WebQuery){
  return !!a&&a.terms===b.terms&&!!a.definition===!!b.definition&&!!a.mechanism===!!b.mechanism;
}
function researchSubject(query:WebQuery){
  return query.mechanism===true?query.terms.replace(/ work$/i,''):query.terms;
}
// Keep the question scope when revalidating a page before handoff.
export async function readEvidence(link:Candidate,query:WebQuery|string[],read:WebRead,definition=false):Promise<Evidence|undefined>{
  const mechanism=!Array.isArray(query)&&!!query.mechanism;
  const keys=Array.isArray(query)?query:keywords(researchSubject(query));
  if(!Array.isArray(query))definition=!!query.definition;
  const page=await read('page',link.url);
  if(!page.lines||!Number.isFinite(page.checked)||page.checked<=0)return;
  const title=page.title&&!unsafe.test(page.title)?page.title.slice(0,150):link.site;
  const schedule=scheduleIntent(keys);
  let passage='',heading:string|undefined,best=-Infinity,glossary=false;
  for(const [index,line] of page.lines.slice(0,55).entries()){
    // Citation numbers and inline markup must not glue separate claims together.
    const cleaned=line.replace(/\[\s*(?:\d+|citation needed|note \d+)\s*\]/gi,' ')
      .replace(/\s+([.,!?:;])/g,'$1').replace(/\s+/g,' ').trim();
    const label=page.headings?.length===page.lines.length?page.headings[index]:'';
    const section=label&&label.length<=140&&!unsafe.test(label)&&
      topicLabel(label,keys)?label:undefined;
    if(schedule){
      const row=scheduleLine(cleaned);
      if(!row||row.day!==schedule.day||cleaned.length>280||unsafe.test(cleaned)||
        hits(title+' '+cleaned,schedule.entity)!==schedule.entity.length)continue;
      const closing=keys.some(k=>/^(?:closes?|closing|band)$/.test(k));
      if(closing&&!row.closed&&row.times.length<2&&!/\b(?:closes?|closing|until|shuts?)\b/i.test(cleaned))continue;
      const score=(row.closed||row.times.length===2?6:1)-index*.04;
      if(score>best){passage=cleaned.replace(/[.!]+$/,'')+'.';best=score;}
      continue;
    }
    for(const sentence of cleaned.split(/[.!?।]\s+(?=[A-Z0-9\u0900-\u097f])/)){
      const text=sentence.trim().replace(/[.!?।]+$/,'');
      const scoped=definition&&section&&cleaned.startsWith(sentence)&&
        /^(?:(?:it|this|these|they)\s+(?:is|are|means|refer)|(?:an?|the)\s+[\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+){2,}|(?:यह|ये)\s)/iu.test(text);
      if(unsafe.test(text)||text.length<(scoped?16:30)||text.length>320||words(text).length>52)continue;
      const n=hits(text,keys);
      if(!scoped&&(!n||hits(title+' '+text,keys)<Math.max(1,Math.ceil(keys.length*.6))))continue;
      const prefix=words(text).slice(0,keys.length+3).join(' ');
      const direct=hits(prefix,keys)===keys.length;
      const verb=/\b(?:is|are|means|refers to|describes|determines|occur(?:s)?|happens?|takes? place|forms?|involves?|consists? of|causes?)\b|है/i.exec(text);
      const subject=verb?text.slice(0,verb.index).trim():'';
      const base=words(subject.replace(/^(?:in [^,]{1,30},\s*)?(?:the |an? )?/i,'').replace(/,.*$/, ''));
      // Keep the noun phrase exact. An acronym in parentheses is
      // not a new subject. Only admit inverse definitions when the
      // complement after the naming predicate is the entire topic.
      const exactTopic=(candidate:string)=>{
        const noun=words(candidate.trim().replace(/^(?:the|an|a)\s+/iu,'').replace(/\s+\([A-Z]{2,9}\)$/u,''));
        return noun.length===keys.length&&noun.every((token,i)=>token===keys[i]);
      };
      const inverse=/^(.{18,220}?)\s+(?:is|are)\s+(?:known as|called|termed|defined as)\s+(.{2,85})$/iu.exec(text);
      const acronym=verb&&/\s+\([A-Z]{2,9}\)$/u.test(subject)&&exactTopic(subject);
      const named=!!inverse&&exactTopic(inverse[2])&&!/[?]|(?:^|\s)(?:never|not|sometimes|incorrectly|wrongly)\s/iu.test(inverse[1]);
      const joined=verb&&topicLabel(subject,keys);
      const defines=scoped||joined||named||acronym||verb&&verb.index<90&&hits(subject,keys)===keys.length&&
        base.length===keys.length&&!/[?:]|['’]s\b/.test(subject)&&!/\b(?:what|why|how|which)\b/i.test(subject);
      const explanatory=named||defines&&verb&&/^(?:(?:is|are) (?:an? |the |when |used |defined )|occur(?:s)? when|happens? when|refers to|means)/i.test(text.slice(verb.index));
      if(definition&&(!defines||/\b(?:will|upcoming|next|yesterday|tomorrow|today|last week)\b/i.test(text)))continue;
      if(!scoped&&/^(?:but|however|and|therefore|this|that|these|they|it|also|then|thus|he|she|the next)\b/i.test(text))continue;
      // A reference to the subject alone cannot explain a process.
      if(mechanism&&(n!==keys.length||/[?]/.test(sentence)||/^(?:why|how|what|when|where|which)\b/i.test(text)||
        !/\b(?:by|through|via|using|uses?|because|enables?|allows?|causes?|involves?|converts?|turns?|process|mechanism|absorbs?|produces?|releases?|when)\b/i.test(text)))continue;
      // Prefer the opening definition over an incidental use of the
      // topic in a later section. Keep the full statement for audit.
      const score=n*5+(explanatory?13:defines?7:direct?3:0)+(verb?1:0)+
        (definition&&/^(?:(?:an?|the)\s+)?[\p{L}\p{M} -]+ (?:is|are|means|refers to) /iu.test(text)?5:0)-
        Math.abs(110-text.length)/180-index*(definition?0.45:.045);
      if(score>best){
        best=score;passage=text+'.';heading=scoped?section:undefined;
        glossary=!!heading&&page.glosses?.length===page.lines.length&&page.glosses[index]===true;
      }
    }
  }
  if(!passage)return;
  const published=page.published&&/^\d{4}-\d\d-\d\d[T0-9Z:+.-]*$/.test(page.published)?page.published:undefined;
  return {site:link.site,url:link.url,title,passage,published,checked:page.checked,...glossary?{glossary:true as const}:{},...heading?{heading}:{}};
}

export function failure(code?:string){
  switch(code){
    case 'POLICY':return 'site policy';
    case 'HTTP_429':return 'quota reached';
    case 'HTTP_401':return 'sign-in required';
    case 'HTTP_403':case 'HTTP_451':return 'access denied';
    case 'HTTP_402':return 'payment required';
    case 'TIMEOUT':return 'timed out';
    case 'OFFLINE':return 'offline';
    case 'NETWORK':return 'network unavailable';
    default:return /^HTTP_3/.test(code||'')?'redirect declined':'unavailable';
  }
}
const negation=(text:string)=>/\b(?:not|never|no|without|cannot|neither|nahi|nahin)\b|n['’]t\b|नहीं/i.test(text);
const quantityTokens=(text:string)=>text.match(/(?:[₹$€£]|[−+-]?\d+(?:[.,:]\d+)*|%|°[cf])/gi)?.join('|')??'';
export function duplicate(a:Evidence,b:Evidence){
  // Similar passages with a changed digit, sign, unit or exception can be
  // the most important part of a comparison.
  if(quantityTokens(a.passage)!==quantityTokens(b.passage)||negation(a.passage)!==negation(b.passage)||
    measurement(a.passage)?.unit!==measurement(b.passage)?.unit)return false;
  const first=keywords(a.passage),second=keywords(b.passage);
  return hits(b.passage,first)>=Math.max(first.length,second.length)*.8;
}
function alternate(terms:string){
  const main=keywords(terms);
  const hours=scheduleIntent(main);
  if(hours)return [...hours.entity,hours.day,'opening hours'].join(' ');
  return main.length>3?main.slice(0,3).join(' '):terms+' facts';
}
export async function discover(request:WebQuery,fetch:WebRead,signal:AbortSignal,previous?:WebReport|null,budgetMs=24000){
  // Leave time before the app's 30s stop for saving and presenting the
  // sources already checked. A stalled sibling must never erase them.
  // One immutable query identity per lookup. Later edits to a search
  // field cannot change the terms attributed to already read passages.
  const query={...request};
  const window=readWindow(signal,budgetMs);
  const read:WebRead=(kind,value)=>window.admit(()=>fetch(kind,value));
  const subject=researchSubject(query);
  const keys=keywords(subject);
  const items:Evidence[]=[],status:string[]=[];
  const seen=new Set<string>(),sites=new Set<string>();
  // A refinement must not retry another URL at a publisher that
  // declined access. Scope this exclusion to this discovery window.
  const denied=new Set<string>(),visited=new Set<string>();
  const report:WebReport={query,items,status,selected:0};
  if(!permitted(query.terms)||!keys.length)return report;
  const before=sameResearch(previous?.query,query)?previous:null;
  const providers=[['mwmbl',subject],['wiby',query.terms],['mwmbl',alternate(subject)]] as const;
  let limit=7,quota=false;
  // A refresh may return a good pair before rediscovering the exact page.
  // Keep the comparison, but continue discovery for that page only. Never
  // issue a read solely because a URL appeared in a saved conversation.
  const focus=before?.focusUrl;
  const needFocus=()=>!!focus&&!items.some(item=>item.url===focus)&&!seen.has(focus);
  const focusGroup=focus&&publicLink(focus)?.group;
  // Two pages can be two mentions without an answer. Spend only the
  // existing refinement budget, and preserve any requested page.
  const needDefinition=()=>!focus&&query.definition&&query.verification==='fact'&&
    items.length>=2&&corroborate(report).state==='insufficient';
  for(const [provider,q] of providers){
    if(window.stopped()||items.length>=2&&!needFocus()&&!needDefinition()||!limit||status.includes('offline'))break;
    if(!permitted(q)||provider==='mwmbl'&&quota)continue;
    let links:Candidate[];
    try{
      const result=await read(provider,q);
      links=candidates(result.json||'',keys,query.definition);
      status.push(provider+' · '+links.length+' eligible links');
    }catch(e:any){
      if(e?.code==='HTTP_429'&&provider==='mwmbl')quota=true;
      if(e?.code==='OFFLINE')status.push('offline');
      status.push(provider+' · '+failure(e?.code));
      continue;
    }
    const batch:Candidate[]=[];
    // Give new publishers first use of the remaining read budget.
    // Retain the ranking within each group and the exact refresh target.
    links.sort((a,b)=>Number(visited.has(a.group))-Number(visited.has(b.group)));
    if(query.definition)links.sort((a,b)=>Number(!!referencePublisher(b.site,b.url)&&!visited.has(b.group))-Number(!!referencePublisher(a.site,a.url)&&!visited.has(a.group)));
    if(needFocus())links.sort((a,b)=>Number(b.url===focus)-Number(a.url===focus));
    // Reserve at least two of the seven page requests for refinement
    // after two providers return weak candidates. No extra calls.
    const cap=provider==='wiby'&&!quota?Math.min(3,limit-2):3;
    for(const link of links){
      if(signal.aborted||!limit||batch.length>=cap)break;
      if(items.length>=2&&link.url!==focus&&!needDefinition())continue;
      if(needFocus()&&link.group===focusGroup&&link.url!==focus)continue;
      if(denied.has(link.group)||seen.has(link.url)||sites.has(link.group)||batch.some(r=>r.group===link.group))continue;
      seen.add(link.url);visited.add(link.group);batch.push(link);limit--;
    }
    const pages=await Promise.all(batch.map(async link=>{
      try{
        const item=await readEvidence(link,query,read);
        return {link,item,reason:'no matching passage'};
      }catch(e:any){return {link,item:undefined,reason:failure(e?.code)};}
    }));
    if(signal.aborted)break;
    for(const {item,reason,link} of pages){
      if(!item){
        if(['site policy','access denied','sign-in required','payment required','quota reached'].includes(reason))
          denied.add(link.group);
        status.push(link.site+' · '+reason);
        if(reason==='offline')status.push('offline');
      }else if(item.url===focus){
        // Keep the requested source even when the other publisher is
        // syndicating it. The duplicate never counts as independent.
        for(let i=items.length-1;i>=0;i--)if(duplicate(items[i],item)){
          status.push(items[i].site+' · repeated coverage');
          items.splice(i,1);
        }
        if(items.length>=3)items.pop();
        sites.add(link.group);
        items.unshift(item);
      }else if(items.some(a=>duplicate(a,item)))status.push(link.site+' · repeated coverage');
      else if(items.length<3){sites.add(link.group);items.push(item);}
      else if(needDefinition()){
        // Rank against all retrieved evidence before pruning the display.
        const choice=corroborate({...report,items:[...items,item]});
        if(choice.state==='definition'||choice.state==='attributed'){
          const keep=choice.state==='definition'?[choice.first,choice.second]:[choice.first];
          const ranked=[...new Set([...keep,...items])].slice(0,3);
          sites.add(link.group);items.splice(0,3,...ranked);
        }
      }
    }
  }
  if(window.expired()&&!signal.aborted)status.push('Source deadline reached');
  const selected=before?.focusUrl??before?.items[before.selected]?.url;
  // Reordered provider results must not substitute a different source for
  // an explicit choice. A new topic drops the binding. No saved link is
  // fetched outside the ordinary discovery and page access checks.
  if(before?.focusUrl){
    report.focusUrl=before.focusUrl;
    if(!items.some(it=>it.url===before.focusUrl))status.push('Selected source unavailable');
  }
  report.selected=Math.max(0,items.findIndex(it=>it.url===selected));
  if(!items.length&&before?.items.length)return {...before,status,cached:true};
  return report;
}
export function staleWeb(report:WebReport,now=Date.now()){
  return !!report.cached||report.items.some(it=>!Number.isSafeInteger(it.checked)||it.checked>now||now-it.checked>=900000);
}
// Only compare literal observations. Equal numbers are not corroboration
// when the scope, date or units are missing or different.
function measurement(passage:string){
  // Keep the original span for attribution. Compare decimal strings
  // without rounding, including Indian digit grouping and Devanagari.
  const normalized=passage.replace(/[०-९]/gu,d=>String(d.charCodeAt(0)-2406));
  const matches=[...normalized.matchAll(/(?:^|[\s(])(?:(₹|\$|€|£|INR\b|USD\b|EUR\b|GBP\b)\s*([−+-]?\d(?:[\d,]*\d)?(?:\.\d+)?)|([−+-]?\d(?:[\d,]*\d)?(?:\.\d+)?)\s*(%|percent|प्रतिशत|hours?|minutes?|km|kg|miles?|days?|years?|rupees?|रुपये|रुपए|°[cf]))(?=\s|$|[),.!?।])(?![.,]\d)/giu)];
  if(matches.length!==1)return;
  const m=matches[0],amount=m[2]||m[3];
  // Neither a numeric range nor a scaled amount is a single observation.
  const prefix=normalized.slice(0,m.index),suffix=normalized.slice(m.index+m[0].length);
  if(/\d\s*(?:[-–—/]|to|से)\s*$/iu.test(prefix)||
     /^\s*(?:[-–—/]|to\b|से|(?:lakh|crore|million|billion|thousand)s?\b|लाख|करोड़)/iu.test(suffix))return;
  const currency=(m[1]||m[4]).toLowerCase();
  const label=currency.replace(/s$/,'');
  const alias:Record<string,string>={percent:'%',प्रतिशत:'%',rupee:'inr',रुपये:'inr',रुपए:'inr','₹':'inr','€':'eur'};
  const unit=alias[label]??label;
  if(!/^[−+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/u.test(amount)&&
    !(unit==='inr'&&/^[−+-]?\d{1,2}(?:,\d{2})+,\d{3}(?:\.\d+)?$/u.test(amount)))return;
  const value=amount.replace(/,/g,'').replace('−','-').replace(/^\+/,'')
    .replace(/^(-?)0+(?=\d)/,'$1').replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'').replace(/^-0$/,'0');
  return {unit,raw:passage.slice(m.index,m.index+m[0].length).replace(/^[\s(]+/,''),value};
}
export function independentPage(report:WebReport,selected:Evidence){
  const origin=publicLink(selected.url);
  if(!origin||origin.site!==selected.site||!report.items.includes(selected))return;
  return report.items.find(other=>{
    const link=publicLink(other.url);
    return !!link&&other.site===link.site&&link.group!==origin.group&&!duplicate(selected,other);
  });
}
export function pageComparison(report:WebReport,index=report.selected,now=Date.now()){
  if(staleWeb(report,now)||report.focusUrl&&report.items[index]?.url!==report.focusUrl)return;
  const a=report.items[index],b=a&&independentPage(report,a);
  if(!a||!b)return;
  const left=measurement(a.passage),right=measurement(b.passage);
  const years=(text:string)=>text.match(/\b(?:19|20)\d{2}\b/g)?.join(',')??'';
  const request=scheduleIntent(keywords(report.query.terms));
  const schedule=request&&compareSchedule(a.passage,b.passage,request.day);
  const shared=sharedSubject(a,b,report.query.terms);
  const currentUnverified=!!request||changingTopic(report.query.terms);
  const relation=negation(a.passage)!==negation(b.passage)?'polarity differs':
    a.published&&b.published&&a.published.slice(0,10)!==b.published.slice(0,10)?'publication dates differ':
    years(a.passage)!==years(b.passage)?'years differ':
    schedule?schedule.relation:!left||!right?'scope unverified':
    left.unit!==right.unit?'units differ':left.value===right.value?'same figure':'figures differ';
  return {relation,first:a,second:b,left:left?.raw,right:right?.raw,shared,schedule,currentUnverified} as const;
}
// A title or equal number alone never corroborates an answer. Keep
// the precise page sentence as the evidence boundary for one response.
function stableDefinition(report:WebReport,now:number){
  const {query,items}=report;
  if(query.verification!=='fact'||!query.definition)return;
  if(report.cached||query.disputed||report.focusUrl||
     !permitted(query.terms)||changingTopic(query.terms)||riskBoundary(query.terms,'')||
     /\b(?:treatments?|medicine|medication|symptoms?|investment|loans?|tax|legal|law|regulations?|insurance|safety|elections?|official|political|controvers\w*|disease|cure)\b|इलाज|बीमारी|कानून|दवा/iu.test(query.terms))return {state:'insufficient'} as const;
  const subject=keywords(query.terms);
  if(!subject.length)return;
  // Child editions and reprints of the same encyclopedia are not
  // additional editorial sources, even after simplifying the language.
  const origin=(item:Evidence)=>{
    const group=publicLink(item.url)?.group;
    return group==='kiddle.co'||group==='wikipedia.org'?'wikipedia.org':group;
  };
  const topic=conceptWords(query.terms);
  const candidates=items.flatMap(item=>{
    const {passage,site,url,heading,checked}=item;
    const link=publicLink(url);
    if(!link||link.site!==site||link.url!==url||unsafe.test(passage)||riskBoundary(query.terms,passage)||
       !Number.isSafeInteger(checked)||checked>now||now-checked>=300000||
       /[?;]|(?:^|\s)(?:reportedly|supposedly|might|arguably|should|must|could|opinion|believed|claims?|today|currently|former|once|only|except|unless|without|before|after)\b/iu.test(passage))return [];
    // Require an actual definition, not a mention in an example,
    // a listing, or a search result with a matching page title.
    // Preserve the original page text and URL, but separate an
    // unambiguous noun gloss from its parenthetical pronunciation.
    const normalized=passage.replace(/\s*\((?:[^()]{1,85})\)(?=\s+(?:is|are|means|refers? to)\b)/iu,'');
    const direct=/^(.{1,100}?)\s+(?:is|are|means|refers? to|consists? of|describes?|occurs? when|forms? when)\s+(.{8,})/iu.exec(normalized);
    const inverse=/^(.{12,}?)\s+(?:is|are)\s+(?:known as|called|termed|defined as)\s+(.+?)[.।]?$/iu.exec(passage);
    const headingBound=heading&&!unsafe.test(heading)&&topicLabel(heading,subject);
    const hindi=/^(.{1,60}?)\s+(एक\s+.{5,})\s+है(?:ं)?[।.]?$/u.exec(passage);
    const content=direct&&topicLabel(direct[1].replace(/,.+,$/,''),subject)?direct[2]:
      inverse&&topicLabel(inverse[2],subject)?inverse[1]:
      hindi&&topicLabel(hindi[1],subject)?hindi[2]:
      headingBound&&item.glossary&&/^(?:an?|the)\s+/iu.test(passage)&&!direct?passage:
      headingBound&&/^(?:(?:it|this|these|they) (?:is|are|means|refer)|(?:यह|ये) )/iu.test(passage)?passage:'';
    if(!content)return [];
    const concepts=definitionWords(content).filter(t=>!topic.includes(t));
    if(concepts.length<2)return [];
    return [{item,concepts,publisher:referencePublisher(site,url),negative:negation(passage),direction:effect(passage)}];
  });
  const alternativesDispute=(item:Evidence)=>items.some(other=>other!==item&&
    Number.isSafeInteger(other.checked)&&other.checked<=now&&now-other.checked<300000&&
    hits(other.passage,subject)===subject.length&&
    (negation(other.passage)!==negation(item.passage)||
     effect(other.passage)!=='unknown'&&effect(item.passage)!=='unknown'&&effect(other.passage)!==effect(item.passage)));
  for(const a of candidates){
    const alternatives=candidates.filter(b=>b!==a&&origin(a.item)!==origin(b.item)&&!duplicate(a.item,b.item));
    const peers=alternatives.map(b=>({b,shared:a.concepts.filter(t=>b.concepts.includes(t))}));
    if(peers.some(({b,shared})=>shared.length>=1&&(a.negative!==b.negative||
       countConflict(a.item.passage,b.item.passage)||reversedTransform(a.item.passage,b.item.passage,shared)||
       a.direction!==b.direction&&a.direction!=='unknown'&&b.direction!=='unknown')))return {state:'conflict'} as const;
  }
  for(const a of candidates.sort((x,y)=>Number(!!y.publisher)-Number(!!x.publisher))){
    if(a.negative||a.direction==='multiple')continue;
    for(const b of candidates){
      if(b===a||a.direction!==b.direction||b.negative||
         origin(a.item)===origin(b.item)||duplicate(a.item,b.item))continue;
      const shared=a.concepts.filter(t=>b.concepts.includes(t));
      if(shared.length<2||causalOrder(a.item.passage,subject)!==causalOrder(b.item.passage,subject))continue;
      const roleA=transformation(a.item.passage,shared);
      const roleB=transformation(b.item.passage,shared);
      if((roleA||roleB)&&(!roleA||!roleB||roleA[0]!==roleB[0]||roleA[1]!==roleB[1]))continue;
      return {state:'definition',first:a.item,second:b.item,subject,concepts:shared,
        publisher:a.publisher,checked:Math.min(a.item.checked,b.item.checked)} as const;
    }
    if(a.publisher&&!alternativesDispute(a.item))return {state:'attributed',first:a.item,subject,concepts:a.concepts,
      publisher:a.publisher,checked:a.item.checked} as const;
  }
  return {state:'insufficient'} as const;
}
export function corroborate(report:WebReport,now=Date.now()){
  const stable=stableDefinition(report,now);
  if(stable)return stable;
  const pair=pageComparison(report,report.selected,now);
  if(!pair||!report.query.verification)return {state:'insufficient'} as const;
  const {first:a,second:b}=pair;
  const terms=keywords(report.query.terms).filter(t=>!/^(?:many|much|work|works|effect|affect|par|mein|kaisa|kya|hai|hain|karta|hota|hoti|raha|hote|kis|liye|पर|में|का|की|से|को|के)$/iu.test(t));
  if(!terms.length||!permitted(report.query.terms))return {state:'scope'} as const;
  const rows=[a,b];
  if(rows.some(r=>unsafe.test(r.passage)||!r.passage||hits(r.passage,terms)!==terms.length||
      !publicLink(r.url)||publicLink(r.url)?.url!==r.url))return {state:'scope'} as const;
  if(report.query.verification==='current'&&rows.some(r=>{
    const at=r.published&&Date.parse(r.published);
    return !at||at>now||now-at>=86400000||now-r.checked>=300000;
  }))return {state:'date'} as const;
  const [left,right]=rows.map(r=>effect(r.passage));
  if(left!==right||left==='multiple'||pair.relation!=='scope unverified'&&pair.relation!=='same figure'&&pair.relation!=='same posted hours')
    return {state:'conflict'} as const;
  if(pair.relation==='scope unverified'&&(!pair.shared||quantityTokens(a.passage)!==quantityTokens(b.passage)))
    return {state:'insufficient'} as const;
  // Never infer present availability, final prices or permissions
  // from the fact that two pages contain an identical figure.
  if(report.query.verification==='current'&&pair.relation!=='same figure'&&pair.relation!=='same posted hours')
    return {state:'insufficient'} as const;
  const shared=pair.shared;
  if(!pair.left&&!shared)return {state:'insufficient'} as const;
  const roles=causalOrder(a.passage,terms);
  if(roles!==causalOrder(b.passage,terms))return {state:'conflict'} as const;
  if(report.query.verification==='explanation'&&!roles&&!pair.left&&shared&&!shared.includes(' ')&&left==='unknown')
    return {state:'insufficient'} as const;
  // Do not silently ignore a third independent disagreement.
  if(report.items.length>2){
    for(const extra of report.items){
      if(extra===a||extra===b||hits(extra.passage,terms)!==terms.length)continue;
      if(effect(extra.passage)!==left||negation(extra.passage)!==negation(a.passage)||
        causalOrder(extra.passage,terms)!==roles||
        measurement(extra.passage)?.unit!==measurement(a.passage)?.unit||
        measurement(extra.passage)?.value!==measurement(a.passage)?.value)return {state:'conflict'} as const;
    }
  }
  return {state:'supported',first:a,second:b,subject:terms,anchor:pair.left??shared!,
    direction:left,roles,negative:negation(a.passage),checked:Math.min(a.checked,b.checked)} as const;
}

function sharedSubject(a:Evidence,b:Evidence,terms:string){
  const common=keywords(a.passage).filter(k=>k.length>=4&&!hits(terms,[k])&&hits(b.passage,[k])&&
    !/^(?:that|this|which|these|have|their|they|also|when|than|into|more|most|been|some|other|such|where|only|both|there|were|about|occur|occurs|happen|happens|means|refers|takes|place|called|often|sometimes|usually|through|during|between|because|across|defined|known|including|around|over|many|while)$/.test(k));
  // Prefer an actual shared phrase over joining two unrelated keywords.
  const tokens=words(a.passage),second=' '+words(b.passage).join(' ')+' ';
  for(let n=Math.min(8,tokens.length);n>=3;n--){
    for(let i=0;i+n<=tokens.length;i++){
      const span=tokens.slice(i,i+n);
      if(!common.includes(span[0])||!common.includes(span[n-1]))continue;
      const phrase=span.join(' ');
      if(second.includes(' '+phrase+' ')&&a.passage.toLowerCase().includes(phrase)&&b.passage.toLowerCase().includes(phrase))
        return phrase;
    }
  }
  // Prefer the exact topic word over a stem-only overlap like change/changes.
  const shared=common.filter(k=>words(b.passage).includes(k)).sort((x,y)=>y.length-x.length).find(k=>!/\d/.test(k)&&!/(?:ed|es|ing)$/.test(k));
  return shared;
}
// This is an Android intent receipt only. Do not infer that the target
// app displayed a page, authenticated the user or completed an action.
export function sourceDispatch(item:Evidence,value:unknown,now=Date.now()):SourceDispatch|undefined{
  const receipt=value as Partial<SourceDispatch>|null;
  const companion=receipt?.companion;
  if(!receipt||receipt.url!==item.url||publicLink(item.url)?.site!==item.site||
      receipt.checked!==item.checked||!Number.isSafeInteger(item.checked)||item.checked<=0||
      typeof receipt.accepted!=='number'||!Number.isSafeInteger(receipt.accepted)||
      receipt.accepted<item.checked||receipt.accepted>now||receipt.accepted-item.checked>=900000||
      !(companion==='visible'||companion==='requested'||companion==='in-app'))return;
  return {url:item.url,checked:item.checked,accepted:receipt.accepted,companion};
}
export function restoreWeb(value:any):WebReport|null{
  if(!value||typeof value.query?.terms!=='string'||!permitted(value.query.terms)||typeof value.query.mixed!=='boolean'||
    value.query.definition!==undefined&&typeof value.query.definition!=='boolean'||
    value.query.verification!==undefined&&!['current','fact','explanation'].includes(value.query.verification)||
    value.query.disputed!==undefined&&value.query.disputed!==true||
    value.query.mechanism!==undefined&&(value.query.mechanism!==true||value.query.definition||!/^.+ work$/i.test(value.query.terms))||
    !Array.isArray(value.items)||value.items.length>4||!Number.isInteger(value.selected)||value.selected<0||
    value.selected>=Math.max(1,value.items.length)||!Array.isArray(value.status)||value.status.some((v:unknown)=>typeof v!=='string'))return null;
  if(value.focusUrl!==undefined&&(typeof value.focusUrl!=='string'||publicLink(value.focusUrl)?.url!==value.focusUrl||
     value.items.some((item:Evidence,i:number)=>item?.url===value.focusUrl&&value.selected!==i)))return null;
  for(const row of value.items){
    const link=publicLink(row?.url);
    if(!link||link.url!==row.url||link.site!==row.site||typeof row.title!=='string'||typeof row.passage!=='string'||
      row.glossary!==undefined&&(row.glossary!==true||!row.heading)||
      row.heading!==undefined&&(typeof row.heading!=='string'||row.heading.length>140||unsafe.test(row.heading))||
      unsafe.test(row.passage)||!Number.isFinite(row.checked)||row.checked<=0||row.published!=null&&typeof row.published!=='string')return null;
  }
  if(value.dispatch!==undefined){
    const selected=value.items[value.selected];
    const dispatch=selected&&value.focusUrl===selected.url?sourceDispatch(selected,value.dispatch):undefined;
    return {...value,dispatch};
  }
  return value;
}
