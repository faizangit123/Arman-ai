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
    if(typeof p?.title!=='string'||typeof p.key!=='string'||typeof p.excerpt!=='string'||!p.key.trim())return [];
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
