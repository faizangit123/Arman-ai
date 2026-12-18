export const spokenLocale=(code:string,phrase='')=>code==='en-IN-x-hinglish'?(/[\u0900-\u097F]/.test(phrase)?'hi-IN':'en-IN'):code;

export function normalizeTurn(input:string){
  const q=input.trim().replace(/^(?:hey |hi )?arman[, ]+/i,'').replace(/[?.!]+$/,'');
  const h=q.replace(/^(?:please |zara |jara |mera |meri |mujhe |mere liye )+/i,'');
  const folder=/^(.{1,65}?) (folder|file|pdf|workbook) (?:khol(?:o| do)|open kar(?:o| do))$/i.exec(h);
  if(folder)return 'open '+folder[2]+' '+folder[1];
  const move=/^(.{1,65}?) (?:naam ka )?folder (?:banao|bana do)$/i.exec(h);
  if(move)return 'create folder '+move[1];
  const cell=/^([A-Z])\s*(\d{1,3}) (?:ko|mein) (.+?) (?:kar do|daal do)$/i.exec(h);
  if(cell)return 'change cell '+cell[1]+cell[2]+' to '+cell[3];
  const shopping=/^(amazon|flipkart) (?:pe|par) (.+?)(?: ki| ke)? (?:offers? |price )?(?:dekho|check karo|dhoondo)$/i.exec(h);
  if(shopping)return 'find '+shopping[2]+' on '+shopping[1];
  if(/^ye auto reply (?:chalu karo|on karo)$/i.test(h))return 'enable this auto reply';
  if(/^auto reply band karo$/i.test(h))return 'stop auto replies';
  const app=/^(.{1,65}?)\s+(?:khol(?:o| do)|open kar(?:o| do)|खोलो|खोल दो)$/iu.exec(h);
  if(app&&!/^(?:message|text|whatsapp message|email|send|reply)\s/i.test(h))return 'open '+app[1];
  if(/^(?:aaj ka (?:plan|schedule)|aaj kya hai|आज क्या है)$/i.test(h))return 'show my day';
  if(/^(?:agli|next) meeting (?:kab|kitne baje) hai$/i.test(h))return 'when is my next meeting';
  if(/^(?:aur )?(?:wo|woh|vo|meeting) (?:kaha|kahan) (?:hai|h)$/i.test(h))return 'where is it';
  if(/^(?:phir se bolo|dobara bolo|फिर से बोलो)$/i.test(h))return 'read that aloud';
  if(/^(?:cancel karo|rehne do|रहने दो)$/i.test(h))return 'cancel';
  return input;
}
export type Creation={name:string;type:string;body:string;source?:string};
export function revision(q:string):Creation|undefined{
  const cell=/^(?:in|edit) (?:workbook |excel )?(.{1,70}?)(?:\.xlsx)?[,]? (?:change|set|update) (?:cell )?([a-z]{1,3})\s*([1-9]\d{0,6}) to (.+)$/i.exec(q);
  if(cell)return {name:cell[1]+' (updated)',source:cell[1]+'.xlsx',type:'xlsx',body:cell[2].toUpperCase()+cell[3]+'\n'+cell[4]};
  const doc=/^(?:in|edit) (?:word document |word )?(.{1,70}?)(?:\.docx)?[,]? (?:append|add a paragraph) (.+)$/i.exec(q);
  if(doc)return {name:doc[1]+' (updated)',source:doc[1]+'.docx',type:'docx',body:doc[2]};
}
export function newFile(q:string):Creation|undefined{
  const m=/^(?:create|make|write)\s+(?:a |an |new )*(word(?: document)?|docx|pdf|text file|excel(?: sheet| workbook)?|xlsx)\s+(?:named |called |titled )?([^,:/\\]{1,72}?)(?:\s+(?:saying|containing|with (?:the )?(?:text|rows?)|that says)\s+|[:]\s*)(.+)$/is.exec(q.trim());
  if(!m)return;
  const type=/excel|xlsx/i.test(m[1])?'xlsx':/word|docx/i.test(m[1])?'docx':/pdf/i.test(m[1])?'pdf':'txt';
  const name=m[2].trim().replace(/\.(xlsx|docx|pdf|txt)$/i,'');
  const body=type==='xlsx'?m[3].split(/\s*(?:;|\bnext row\b|\n)\s*/i).map(r=>r.split(/\s*(?:,|\|)\s*/).join('\t')).join('\n'):m[3];
  return {name,type,body};
}
export function editDraft(d:Creation,text:string):Creation|undefined{
  if(d.source)return;
  const change=/^(?:change|set|update)(?: cell)? ([a-z])\s*([1-9]\d{0,2}) (?:to|as) (.+)$/i.exec(text.trim());
  if(d.type==='xlsx'&&change){
    const x=change[1].toUpperCase().charCodeAt(0)-65,y=Number(change[2])-1;
    if(y>=500)return;
    const rows=d.body.split('\n').map(r=>r.split('\t'));
    while(rows.length<=y)rows.push([]);
    rows[y][x]=change[3].trim();return {...d,body:rows.map(r=>r.join('\t')).join('\n')};
  }
  const add=/^(?:append(?: a new line| a row)?|add (?:a new line|a row)) (.+)$/is.exec(text.trim());
  if(add)return {...d,body:d.body+'\n'+(d.type==='xlsx'?add[1].split(/\s*,\s*/).join('\t'):add[1])};
  const replace=/^replace (.+?) with (.+)$/i.exec(text.trim());
  if(replace&&d.body.includes(replace[1]))return {...d,body:d.body.replace(replace[1],()=>replace[2])};
}
export function webTarget(input:string){
  const q=input.trim().replace(/[.!?]+$/,'');
  const site=/^(?:open|visit|go to) (?:https:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,18})(\/[^\s\\]*)?$/i.exec(q);
  if(site)return {url:'https://'+site[1]+(site[2]||''),title:site[1]};
  const shop=/^(?:check|find|search|show me)(?: for)?(?: offers? (?:for|on))? (.+?) (?:on|at) (amazon|flipkart)$/i.exec(q);
  if(shop)return {url:(/^amazon$/i.test(shop[2])?'https://www.amazon.in/s?k=':'https://www.flipkart.com/search?q=')+encodeURIComponent(shop[1]),title:shop[2]+' search'};
  const rail=/^(?:open|check|find|search for) (?:train|railway) tickets?(?: (.+))?$/i.exec(q);
  if(rail)return rail[1]?{url:'https://www.google.com/search?q='+encodeURIComponent(q),title:'a train search'}:{url:'https://www.irctc.co.in/nget/train-search',title:'IRCTC train search'};
  const search=/^(?:web search|look up|search the web for|google|check flight tickets for) (.+)$/i.exec(q);
  if(search)return {url:'https://www.google.com/search?q='+encodeURIComponent(/flight tickets/i.test(q)?q:search[1]),title:'a web search'};
  if(/^(?:open|search) (?:amazon|flipkart)$/i.test(q))return {url:/amazon/i.test(q)?'https://www.amazon.in/':'https://www.flipkart.com/',title:q.split(' ')[1]};
}
export function readOffer(html:string){
  const blocks=html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for(const m of blocks){
    let data:any;try{data=JSON.parse(m[1])}catch{continue}
    for(const o of [data].flat().flatMap(x=>x?.['@graph']||x)){
      if(o?.['@type']!=='Product'||typeof o.name!=='string')continue;
      const offers=[o.offers].flat();
      if(offers.length!==1)continue;
      const f=offers[0];
      if(!f||f['@type']!=='Offer'||f.priceCurrency!=='INR'||!/^\d{1,9}(\.\d\d?)?$/.test(String(f.price))||Number(f.price)<=0)continue;
      if(f.priceValidUntil&&(!Number.isFinite(Date.parse(f.priceValidUntil))||Date.parse(f.priceValidUntil)+86400000<Date.now()))continue;
      if(!/^https?:\/\/schema.org\/InStock$/.test(f.availability))continue;
      return {name:o.name.slice(0,80),price:Number(f.price)};
    }
  }
}
