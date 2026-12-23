import {failure,permitted,publicLink,type WebRead} from './webResearch.ts';

export type ProductRequest={model:string;stores:string[];hi:boolean};
export type ProductLink={site:string;url:string;access?:'merchant'};
const storeNames=(s:string)=>[...new Set(Array.from(s.matchAll(/\b(amazon|flipkart)\b/gi),m=>
  m[1].toLowerCase()==='amazon'?'Amazon':'Flipkart'))];

function modelWords(s:string){
  return s.toLowerCase().replace(/(\d)\s+(gb|tb|mb|inch|kg|ml)\b/g,'$1$2')
    .replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean);
}
export function productMatches(model:string,name:string){
  const actual=new Set(modelWords(name)),wanted=modelWords(model);
  if(!wanted.length||!wanted.every(w=>actual.has(w)))return false;
  const capacities=(w:string)=>/^\d+(?:gb|tb)$/.test(w);
  if(wanted.some(capacities)&&[...actual].some(w=>capacities(w)&&!wanted.includes(w)))return false;
  // A case for the phone is not the requested phone. Do not silently upgrade
  // to a different model family either. GTIN is still needed for ranking.
  const variants=['pro','max','plus','mini','ultra','lite','refurbished','used','renewed','cover','case','protector','compatible','adapter','charger','for'];
  return !variants.some(w=>actual.has(w)&&!wanted.includes(w));
}
export function productRequest(text:string,previous?:ProductRequest):ProductRequest|undefined{
  const q=text.trim().replace(/^(?:hey )?arman[, ]+/i,'').replace(/^(?:please |zara )/i,'').replace(/[?.!]+$/,'');
  const en=/^(?:find|compare|check|show me|look up) (?:the )?(?:best )?(?:offers?|prices?|deals?) (?:for|on|of) (.+)$/i.exec(q);
  const hi=/^((?:amazon|flipkart)(?: (?:aur|and) (?:amazon|flipkart))?) (?:pe|par) (.+?)(?: ka| ke| ki)? (?:best )?(?:offers?|prices?|deals?) (?:dekho|dhoondo|check karo|batao)$/i.exec(q);
  const suffix=/^(?:find|compare|check|show me|search for) (.+?) (?:on|at) ((?:amazon|flipkart)(?: (?:and|aur|vs\.?) (?:amazon|flipkart))?)$/i.exec(q);
  const named=/^compare (?:prices? (?:on|at) )?((?:amazon|flipkart) (?:and|vs\.?|aur) (?:amazon|flipkart))(?: prices?| offers?)? for (.+)$/i.exec(q);
  const replace=previous&&/^(?:actually|instead|i meant|nahi|model is|the model is)[, ]+(.+)$/i.exec(q);
  const variant=previous&&!previous.model&&/^(?:it's |it is )?([a-z][a-z\d .-]{1,45} \d+\s*(?:gb|tb|inch|kg|ml))$/i.exec(q);
  if(!hi&&!en&&!suffix&&!replace&&!named&&!variant)return;
  const stores=storeNames(q);
  const raw=hi?.[2]??named?.[2]??en?.[1]??suffix?.[1]??replace?.[1]??(variant?variant[1]:'');
  let model=raw.replace(/ (?:on|at) (?:amazon|flipkart)(?: (?:and|aur|vs\.?) (?:amazon|flipkart))?$/i,'').trim();
  if(/^(?:this|that|is|us) (?:one|phone|model|product|laptop)$/i.test(model))model=previous?.model??'';
  if(previous&&replace&&/^\d+\s*(?:GB|TB)$/i.test(model)&&/\b\d+\s*(?:GB|TB)\b/i.test(previous.model)){
    const capacities=previous.model.match(/\b\d+\s*(?:GB|TB)\b/gi);
    model=capacities?.length===1?previous.model.replace(capacities[0],model):'';
  }
  // Reject combined actions, address data and arbitrary private clauses before
  // a model name can reach the discovery provider.
  if(!permitted(model)||model.length>95||modelWords(model).length>12||!/^[a-z\d][a-z\d .-]*$/i.test(model)||
    /\b(?:and|or|aur|also|then|please|send|open|save|order|buy|near|deliver|delivery|postcode|pincode|zip|flight|train|ticket|hotel|upi|account|password|checkout|call|text|whatsapp|kholo|bhejo|karo|cancel|search|what|how|why|when|check|price|compare)\b|\d{6}/i.test(model))model='';
  return {model,stores:stores.length?stores:previous&&(replace||variant)?previous.stores:[],hi:!!hi||!!((replace||variant)&&previous?.hi)};
}
export function productLink(raw:unknown):ProductLink|undefined{
  if(typeof raw!=='string'||raw.length>1200||/[\s\\@#\x00-\x1f]|\/\.\.?\/|%2e/i.test(raw))return;
  // Keep the variant path, never tracking parameters, affiliate codes or session data.
  const amazon=/^https:\/\/(?:www\.)?amazon\.in\/(?:[\w-]+\/)?(?:dp|gp\/product)\/([a-z0-9]{10})(?:[/?]|$)/i.exec(raw);
  if(amazon)return {site:'Amazon',url:'https://www.amazon.in/dp/'+amazon[1],access:'merchant'};
  const flip=/^https:\/\/(?:www\.)?flipkart\.com\/([\w-]+\/p\/[a-z0-9]+)(?:\?([^#]*))?$/i.exec(raw);
  if(flip){
    const pid=/(?:^|&)pid=([a-z0-9]{5,32})(?:&|$)/i.exec(flip[2]??'')?.[1];
    return {site:'Flipkart',url:'https://www.flipkart.com/'+flip[1]+(pid?'?pid='+pid:''),access:'merchant'};
  }
  const link=publicLink(raw);
  if(!link||/(^|\.)(?:amazon|flipkart|amzn|ebay|walmart|aliexpress|myntra|facebook|instagram|google|youtube)\./i.test(link.site)||
    !/\/(?:products?|p|item|shop|buy|store)\//i.test(link.url)||/\/(?:add|update|remove|confirm|subscribe|edit|register|account|action|share|api|download|redirect|go|pay)\b/i.test(link.url))return;
  return {site:link.site,url:link.url};
}
export function merchantSearch(site:string,model:string){
  const prefix=site==='Amazon'?'https://www.amazon.in/s?k=':site==='Flipkart'?'https://www.flipkart.com/search?q=':'';
  if(prefix&&model&&permitted(model))return prefix+encodeURIComponent(model);
}

export async function findProducts(request:ProductRequest,read:WebRead,signal:AbortSignal){
  const {model,stores}=request,links:ProductLink[]=[],status:string[]=[];
  const seen=new Set<string>();
  if(!model||!permitted(model))return {links,status};
  const terms=stores.length?stores.map(s=>model+' '+s):[model+' price India',model+' INR'];
  const attempts=[...terms.map(q=>({provider:'mwmbl' as const,q})),{provider:'wiby' as const,q:model}];
  let quota=false;
  for(const {provider,q} of attempts){
    if(signal.aborted||links.length>=(stores.length||4))break;
    if(quota&&provider==='mwmbl')continue;
    try{
      const response=await read(provider,q);
      if(signal.aborted)break;
      const data=JSON.parse(response.json??'');
      const rows=Array.isArray(data)?data:data?.results;
      if(!Array.isArray(rows))throw Error();
      const before=links.length;
      for(const row of rows.slice(0,45)){
        const result=productLink(row?.url??row?.URL);
        if(!result||stores.length&&!stores.includes(result.site)||!stores.length&&result.access)continue;
        const site=publicLink(result.url.split('?')[0])?.group??result.site;
        if(seen.has(site)||!productMatches(model,String(row.title??row.Title??'')+' '+result.url.split('?')[0].split('/').slice(3).join(' ')))continue;
        seen.add(site);links.push(result);
        if(links.length>=(stores.length||4))break;
      }
      status.push(provider+' · '+(links.length-before)+' candidate links');
    }catch(e:any){
      status.push(provider+' · '+failure(e?.code));
      if(e?.code==='OFFLINE')break;
      if(e?.code==='HTTP_429')quota=true;
    }
  }
  return {links,status};
}
