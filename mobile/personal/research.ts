// Only the explicitly requested public topic is sent. Never forward a transcript or personal context.
export type Reference={title:string;url:string;excerpt:string};
export function topicFromSpeech(input:string){
  const match=/^(?:look up|search wikipedia for|check wikipedia for|research|tell me about)\s+(.{2,150})$/i.exec(input.trim());
  if(!match||/^(?:online |my |our |me |that |the (?:meeting|email|message|reminder))|[@]|(?:\d[ -]?){7,}|\b(?:password|passphrase|pin|otp|account|passport|address|private|my)\b/i.test(match[1]))return '';
  return match[1].trim();
}
function plain(input:string){
  return input.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
    .replace(/&#0?39;/g,"'").replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim().slice(0,400);
}
export function parseSources(value:unknown):Reference[]{
  const pages=(value as {pages?:unknown})?.pages;
  if(!Array.isArray(pages))return [];
  return pages.slice(0,3).flatMap(p=>{
    if(typeof p?.title!=='string'||typeof p.key!=='string'||typeof p.excerpt!=='string'||!p.key.trim()||/^(?:\.|\.\.)$|[\u0000-\u001f]/.test(p.key))return [];
    const excerpt=plain(p.excerpt);
    const title=plain(p.title);
    if(!title||!excerpt)return [];
    return [{title,url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(p.key),excerpt}];
  });
}
export async function publicLookup(topic:string,signal:AbortSignal){
  const response=await fetch('https://en.wikipedia.org/w/rest.php/v1/search/page?limit=3&q='+encodeURIComponent(topic),{
    signal,headers:{Accept:'application/json','User-Agent':'ArmanAndroid/1.25.1 (private Android assistant; Wikimedia search)'}
  });
  if(!response.ok)throw Error('Source unavailable');
  const rows=parseSources(await response.json());
  if(!rows.length)throw Error('No sources found');
  return rows;
}

export type LookupResult={topic:string;state:'working'|'failed'|'stopped'|'done';items:Reference[];checkedAt?:number;selected?:number};
export type SourceAction={kind:'read'|'open';index:number}|{kind:'compare'|'list'};
const ranks:Record<string,number>={first:0,second:1,third:2,'1':0,'2':1,'3':2,one:0,two:1,three:2,
  pehla:0,doosra:1,dusra:1,teesra:2,पहला:0,दूसरा:1,तीसरा:2};
export function sourceAction(text:string,current:LookupResult):SourceAction|undefined{
  if(current.state!=='done')return;
  const q=text.toLowerCase().trim().replace(/[?!।.]+$/,'');
  if(/^(?:which sources?|which publisher|source batao|kaun sa source|कौन सा स्रोत)$/.test(q))return {kind:'list'};
  if(/^(?:compare (?:the |these )?(?:sources|results|articles)|compare them|sources compare karo)$/.test(q))return {kind:'compare'};
  if(/^(?:show|list|read)(?: me)? (?:the |your )?(?:sources|results|articles)$/.test(q))return {kind:'list'};
  if(/^(?:open|read) (?:that|this|the selected) (?:source|article|result)$/.test(q)&&current.selected!==undefined)
    return {kind:q.startsWith('open')?'open':'read',index:current.selected};
  const english=/^(?:(open|read|show|tell me about) )?(?:the )?(?:(?:source|result|article)(?: number)? (one|two|three|[123])|(first|second|third) (?:one|result|article|source))$/.exec(q);
  const hindi=/^(pehla|doosra|dusra|teesra|पहला|दूसरा|तीसरा) (?:result|source|article|नतीजा|लेख) (kholo|padho|खोलो|पढ़ो)$/.exec(q);
  if(english)return {kind:english[1]==='open'?'open':'read',index:ranks[english[2]||english[3]]};
  if(hindi)return {kind:/^(?:kholo|खोलो)$/.test(hindi[2])?'open':'read',index:ranks[hindi[1]]};
}
export function sourceResponse(current:LookupResult,action:SourceAction,now=Date.now()){
  const {items,checkedAt}=current;
  const valid=current.state==='done'&&checkedAt!==undefined&&Number.isSafeInteger(checkedAt)&&
    checkedAt>0&&checkedAt<=now&&now-checkedAt<900000;
  const index='index' in action?action.index:current.selected??0;
  const chosen=Number.isInteger(index)&&index>=0?items[index]:undefined;
  const item=valid&&chosen&&/^https:\/\/en\.wikipedia\.org\/wiki\/[^/?#\\\s]+$/.test(chosen.url)?chosen:undefined;
  return {item,valid,index};
}
// A second provider response can reorder rows. Preserve the user's selected
// source by immutable URL, title and excerpt. Never substitute the new rank.
export function refreshedSource(items:Reference[],prior:Reference){
  const sameUrl=items.filter(r=>r.url===prior.url);
  if(sameUrl.length!==1||sameUrl[0].title!==prior.title||sameUrl[0].excerpt!==prior.excerpt)return;
  return items.indexOf(sameUrl[0]);
}
