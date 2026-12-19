import {normalizeRequest} from './searchReview.ts';
import {deviceIntent} from './deviceIntent.ts';

export type Section='world'|'business'|'technology';
export type NewsQuery={section:Section;filter:string};
const publishers=['BBC News','The Guardian'] as const;
type Publisher=typeof publishers[number];
export type Article={source:Publisher;title:string;url:string;timestamp:number;summary:string;checked:number};
export type Publication={source:Publisher;checked:number;status:string};
export type NewsReport={query:NewsQuery;feeds:Publication[];articles:Article[];selected?:number;cached?:boolean};
const privateText=/[@\\]|https?:|(?:\d[ -]?){7,}|\b(?:my|our|me|account|password|secret|otp|passport|address|mera|meri|mere|private)\b/i;

export function liveQuery(input:string):NewsQuery|undefined{
  const q=normalizeRequest(input).replace(/^(?:compare|check|research|read|find|look up) (?:the )?/i,'')
    .replace(/^(?:aaj ki|aaj ka|abhi ki|ताज़ा|आज की) /iu,'')
    .replace(/ (?:batao|sunao|dikhao|compare karo|बताओ|सुनाओ)$/iu,'')
    .replace(/(?:khabrein|khabar|खबरें|समाचार)$/iu,'news');
  const intent=deviceIntent(q);
  if(intent?.kind==='news')return {section:intent.value as Section,filter:''};
  const match=/^(?:(?:what(?:'s| is| are) |show me |tell me |give me )?(?:the )?(?:(?:latest|recent|current|today.s|live) )?(?:(world|technology|tech|business) )?(?:news|headlines|updates?) (?:on|about|for|regarding) |(?:what.s |what is )?(?:the )?latest (?:on|about) |(?:what.s |what is )?happening (?:in|with) )(.{2,85})$/iu.exec(q);
  const filter=(match?.[2]??/^(.{2,85}?) (?:ki |ke )?(?:latest )?(?:news|headlines)$/iu.exec(q)?.[1])?.trim();
  if(!filter||privateText.test(filter))return;
  const section=match?.[1]?.toLowerCase();
  return {section:section==='technology'||section==='tech'?'technology':section==='business'?'business':'world',filter};
}

function text(value:unknown,limit:number){
  return typeof value==='string'?value.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'")
    .replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ')
    .replace(/\s+/g,' ').replace(/Continue reading.*$/i,'').trim().slice(0,limit):'';
}
function allowed(source:Publisher,url:unknown):url is string{
  if(typeof url!=='string'||url.length>2048||/[\s\\\x00-\x1f]/.test(url))return false;
  return source==='BBC News'?/^https:\/\/(?:www\.)?bbc\.(?:co\.uk|com)\//.test(url):
    /^https:\/\/(?:www\.)?theguardian\.com\//.test(url);
}
const words=(s:string)=>[...new Set(s.toLowerCase().match(/[\p{L}\p{M}\d]+/gu)??[])];
const keywords=(s:string)=>words(s).filter(w=>w.length>=4&&!/^(?:this|that|they|their|what|after|about|with|from|into|over|says|will|before|more|have|when|where|news|live|amid|than|first|world|would|could|today|under|latest|been|back|year|years|people|against|other|most|some|also|over|down|time|reports|report)$/.test(w));
function overlap(a:Article,b:Article){
  const next=new Set(keywords(b.title));
  return keywords(a.title).filter(k=>next.has(k));
}
export function buildReport(query:NewsQuery,raw:unknown,now=Date.now()):NewsReport{
  const feeds:Publication[]=[],groups:Article[][]=[];
  const terms=words(query.filter).filter(w=>!['on','in','of','the','and'].includes(w));
  for(const source of publishers){
    const entry=Array.isArray(raw)?raw.find(v=>v?.source===source):undefined;
    const checked=entry?.checked;
    const valid=Number.isSafeInteger(checked)&&checked<=now+1000&&now-checked<=60000;
    const rows:Article[]=[];
    let stale=false;
    if(valid&&entry.status==='ok'&&Array.isArray(entry.items)){
      for(const item of entry.items.slice(0,24)){
        if(!item||!allowed(source,item.url)||rows.some(r=>r.url===item.url))continue;
        const title=text(item.title,240),summary=text(item.summary,260),timestamp=item.timestamp;
        if(!title||!Number.isSafeInteger(timestamp)||timestamp<=0)continue;
        if(timestamp>checked+60000||checked-timestamp>86400000){stale=true;continue;}
        const bucket=new Set(words(title+' '+summary));
        if(terms.some(w=>!bucket.has(w)))continue;
        rows.push({title,url:item.url,source,checked,summary,timestamp});
      }
    }
    const reason=valid&&typeof entry.status==='string'&&/^(?:HTTP [1-5]\d\d|no usable entries|timed out|network unavailable|secure connection failed|oversized|unavailable)$/.test(entry.status)?entry.status:'unavailable';
    feeds.push({source,checked:valid?checked:now,status:rows.length?'checked':
      valid&&entry.status==='ok'?(terms.length?'no recent match':stale?'stale or invalid date':'no dated stories'):reason});
    groups.push(rows.sort((a,b)=>b.timestamp-a.timestamp));
  }
  // Prefer coverage of one topic. Shared words do not establish agreement.
  let best=1;
  let pair:Article[]=[];
  for(const a of groups[0])for(const b of groups[1]){
    const score=overlap(a,b).length;
    if(score>best){best=score;pair=[a,b];}
  }
  const articles=pair.length?pair:groups.flatMap(group=>group.slice(0,1));
  for(let i=0;i<4&&articles.length<4;i++)for(const group of groups){
    if(group[i]&&articles.length<4&&!articles.includes(group[i]))articles.push(group[i]);
  }
  return {query,articles,feeds};
}
export function restoreReport(raw:unknown):NewsReport|null{
  const r=raw as NewsReport;
  if(!r?.query||!['world','business','technology'].includes(r.query.section)||typeof r.query.filter!=='string'||
    r.query.filter.length>85||privateText.test(r.query.filter)||!Array.isArray(r.articles)||!Array.isArray(r.feeds)||
    r.articles.length>4||r.feeds.length!==2||!r.feeds.every((f,i)=>f?.source===publishers[i]&&Number.isSafeInteger(f.checked)&&typeof f.status==='string')||
    !r.articles.every(a=>a&&publishers.includes(a.source)&&allowed(a.source,a.url)&&typeof a.title==='string'&&typeof a.summary==='string'&&
      Number.isSafeInteger(a.timestamp)&&Number.isSafeInteger(a.checked)))return null;
  return r;
}
export function recent(report:NewsReport,now=Date.now()){
  return !report.cached&&report.feeds.every(f=>f.checked<=now&&now-f.checked<=300000)&&
    report.articles.every(a=>a.timestamp<=now+60000&&now-a.timestamp<=86400000);
}

export function checkedTime(at:number){
  return new Date(at).toISOString().replace('T',' ').replace(/\.\d+Z$/,' UTC');
}
export function briefing(report:NewsReport,mixed=false){
  const {feeds,articles}=report;
  const labels=feeds.map(f=>f.source+' · '+f.status+' · '+checkedTime(f.checked));
  const [a,b]=articles;
  const both=a&&b&&a.source!==b.source;
  const shared=both?overlap(a,b):[];
  const comparison=!a?'I couldn’t verify a recent matching report.':!both?
    'Only one publisher returned matching coverage. I couldn’t compare independent reports.':
    shared.length>=2?'Both headlines mention '+shared.slice(0,3).join(' and ')+'. This is a topic match.':
    'The publishers led with different headlines. They don’t independently confirm the same claim.';
  const findings=articles.slice(0,both?2:1).map(r=>r.source+(mixed?' ke mutabik, ':', ')+r.title);
  const checked=checkedTime(Math.max(...feeds.map(f=>f.checked))).slice(11);
  const coverage=!a?feeds.map(f=>f.source+' '+f.status).join('. '):'';
  const speech=[mixed?'Maine '+checked+' par check kiya':'Checked at '+checked,...findings,comparison,coverage].filter(Boolean).join('. ');
  const body=[comparison,...labels,...articles.map((r,i)=>[String(i+1)+'. '+r.source+' · '+r.title,
    r.summary,'Published '+checkedTime(r.timestamp),r.url].filter(Boolean).join('\n'))].join('\n\n');
  return {speech,body,comparison};
}
