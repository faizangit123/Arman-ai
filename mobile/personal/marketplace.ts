import {productName,offerTerms,describeTerms,type OfferTerms} from './offerReview.ts';
import {checkedTime} from './liveResearch.ts';
import {failure} from './webResearch.ts';
import {productLink,productMatches} from './shopSearch.ts';
type Site=string;
type Page={url:string;site:Site};
type Listing={name:string;price:number;shipping?:number;gtin?:string;restricted:boolean;terms?:OfferTerms};
export type Evidence=Page & {time:number;listing?:Listing;reason?:string};

function page(url:string):Page|undefined{
  const canonical=productLink(url);
  if(canonical?.access==='merchant')return {url:canonical.url,site:canonical.site};
  const host=/^https:\/\/(?:www\.)?(amazon\.in|flipkart\.com)\/[^\s\\\x00-\x1f]+$/i.exec(url);
  if(!host||url.length>1600||!/^https:\/\/(?:www\.)?(?:amazon\.in|flipkart\.com)\/(?:dp\/)?[\w-]+$/i.test(url)||/[?#@]|%(?:0a|0d|2e|2f|5c)|\/(?:login|signin|cart|checkout|redirect|order|pay|account|buy|add|remove|delete|auth|ap|gp\/redirect)\b|\/\.\.?\/|[\u202a-\u202e\u2066-\u2069]/i.test(url))return;
  return {url,site:host[1].toLowerCase()==='amazon.in'?'Amazon':'Flipkart'};
}

export function priceRequest(q:string){
  const single=/^check (?:the )?(?:offer|price) (https:\/\/\S+)$/i.exec(q);
  const pair=/^compare (?:prices? (?:for |on )?|offers? (?:for |on )?)?(https:\/\/\S+) (?:and|with|vs\.?|aur) (https:\/\/\S+)$/i.exec(q);
  if(!single&&!pair)return;
  const first=page((single??pair)![1]);
  if(!first)return [];
  if(single)return [first];
  const second=page(pair![2]);
  return second&&first.site!==second.site?[first,second]:[];
}

function amount(value:unknown){
  if(typeof value!=='string'&&typeof value!=='number')return;
  if(/^\d{1,9}(\.\d\d?)?$/.test(String(value)))return Number(value);
}

// A region, membership tier or second rate requires the shopper's details.
// Only add a single flat India-wide rate to the displayed item price.
function shipping(details:any){
  const rows=[details].flat();
  if(rows.length!==1)return;
  const d=rows[0],rate=d?.shippingRate,dest=d?.shippingDestination;
  if(d?.['@type']!=='OfferShippingDetails'||d.doesNotShip||dest?.addressCountry!=='IN'||
    Object.keys(dest).some(k=>!['@type','addressCountry'].includes(k))||
    Object.keys(d).some(k=>!['@type','shippingDestination','shippingRate','deliveryTime','doesNotShip'].includes(k))||
    rate?.currency!=='INR'||Object.keys(rate).some(k=>!['@type','currency','value'].includes(k)))return;
  return amount(rate.value);
}

function productId(o:any){
  const raw=o.gtin??o.gtin14??o.gtin13??o.gtin12??o.gtin8;
  if(typeof raw!=='string'||! /^(?:\d{8}|\d{12,14})$/.test(raw)||/^0+$/.test(raw))return;
  const id=raw.padStart(14,'0');
  if([...id].reduce((sum,c,i)=>sum+Number(c)*(i%2?1:3),0)%10===0)return id;
}

export function readOffer(html:string):Listing|undefined{
  const products=[];
  for(const m of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    let data;
    try{data=JSON.parse(m[1])}catch{return}
    for(const o of [data].flat().flatMap(x=>x?.['@graph']??x)){
      if(o?.['@type']==='Product')products.push(o);
    }
  }
  if(products.length!==1)return;
  const o=products[0],offers=[o.offers].flat();
  if(typeof o.name!=='string'||!o.name.trim()||offers.length!==1)return;
  const f=offers[0],price=amount(f?.price);
  if(!price||f['@type']!=='Offer'||f.priceCurrency!=='INR'||
    !/^https?:\/\/schema.org\/InStock$/.test(f.availability))return;
  if(f.priceValidUntil!=null){
    const date=f.priceValidUntil;
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const expiry=Date.parse(date+'T23:59:59+05:30');
    if(!Number.isFinite(expiry)||new Date(date).toISOString().slice(0,10)!==date||expiry<Date.now())return;
  }
  const name=productName(o.name);
  if(!name)return;
  const rate=shipping(f.shippingDetails);
  const terms=offerTerms(o,f,rate!==undefined);
  if(terms.stock===0)return;
  return {name,price,shipping:rate,gtin:productId(o),restricted:terms.restrictions.length>0,terms};
}

export type ProductRead=(url:string)=>Promise<{checked:number;html?:string}>;
export async function checkPage(source:Page,signal:AbortSignal,read?:ProductRead,model=''):Promise<Evidence>{
  const {site,url}=source;
  const missing=(reason:string):Evidence=>({site,url,time:Date.now(),reason});
  if(signal.aborted)return missing('stopped');
  if(site==='Amazon'||site==='Flipkart')return missing('approved merchant access unavailable');
  const allowed=productLink(url);
  if(!allowed||allowed.url!==url||allowed.site!==site||allowed.access||!read||!model)return missing('unavailable');
  try{
    const data=await read(url);
    if(signal.aborted)return missing('stopped');
    if(!data.html||data.html.length>220000||!Number.isFinite(data.checked)||data.checked>Date.now()||Date.now()-data.checked>=120000)
      return missing('no current structured offer');
    const listing=readOffer(data.html);
    if(!listing)return missing('no single in-stock INR offer verified');
    if(!productMatches(model,listing.name))return missing('model or variant mismatch');
    return {site,url,time:data.checked,listing};
  }catch(e:any){return missing(failure(e?.code));}
}

const rupees=(n:number)=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});
export function subtotal(l:Listing){
  if(l.shipping!==undefined&&!l.restricted)return (Math.round(l.price*100)+Math.round(l.shipping*100))/100;
}

export function describePrices(rows:Evidence[],hi=false){
  const lines=rows.map(({site,time,listing:l,reason})=>{
    const source=site+(hi?' par ':' at ')+checkedTime(time);
    if(!l)return source+' · price unverified.'+(reason?' '+reason+'.':'');
    const total=subtotal(l);
    return source+(hi?' · ':' listed ')+l.name+(hi?' ka price ':' at ')+rupees(l.price)+
      (hi?', stock mein listed hai':', listed in stock')+
      (l.shipping===undefined?', shipping unknown':', shipping '+rupees(l.shipping))+
      (l.restricted?'. Check the offer conditions':total===undefined?'':', subtotal '+rupees(total))+'.'+
      (l.terms?' '+describeTerms(l.terms,hi):'');
  });
  if(rows.length===2){
    const [a,b]=rows.map(r=>r.listing);
    if(a&&b){
      const x=subtotal(a),y=subtotal(b);
      if(!a.gtin||a.gtin!==b.gtin)lines.push('I couldn’t confirm the same product variant.');
      else if(a.terms?.condition!==b.terms?.condition)lines.push('The listed conditions do not match.');
      else if(rows[0].site!==rows[1].site&&x!==undefined&&y!==undefined)lines.push(x===y?'The listed subtotals match.':
        rows[x<y?0:1].site+' has the lower listed subtotal by '+rupees(Math.abs(x-y))+'.');
    }
  }
  lines.push(hi?'Discount, fees, eligibility aur final checkout total confirm nahi hue.':
    'Eligibility and checkout totals are unverified. Discounts and fees may change the total.');
  return lines.join(' ');
}
