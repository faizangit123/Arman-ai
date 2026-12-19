type Site='Amazon'|'Flipkart';
type Page={url:string;site:Site};
type Listing={name:string;price:number;shipping?:number;gtin?:string;restricted:boolean};
export type Evidence=Page & {time:number;listing?:Listing};
const limit=3500000;

function page(url:string):Page|undefined{
  const host=/^https:\/\/(?:www\.)?(amazon\.in|flipkart\.com)\/[^\s\\\x00-\x1f]+$/i.exec(url);
  if(!host||url.length>2048)return;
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
    try{data=JSON.parse(m[1])}catch{continue}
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
  const restricted=['eligibleRegion','ineligibleRegion','eligibleCustomerType','eligibleQuantity','eligibleTransactionVolume',
    'validForMemberTier','priceSpecification','validFrom','validThrough','itemCondition'].some(k=>k in f);
  return {name:o.name.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,80),
    price,shipping:shipping(f.shippingDetails),gtin:productId(o),restricted};
}

export async function checkPage(source:Page,signal:AbortSignal):Promise<Evidence>{
  try{
    const res=await fetch(source.url,{credentials:'omit',redirect:'error',signal});
    if(res.ok&&!res.redirected&&(!res.url||res.url===source.url)&&
      Number(res.headers.get('content-length')??0)<=limit&&res.headers.get('content-type')?.includes('text/html')){
      const text=await res.text();
      if(text.length<=limit&&!signal.aborted)return {...source,time:Date.now(),listing:readOffer(text)};
    }
  }catch{/* Keep an unavailable source separate from the other listing. */}
  return {...source,time:Date.now()};
}

const rupees=(n:number)=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});
function subtotal(l:Listing){
  if(l.shipping!==undefined&&!l.restricted)return (Math.round(l.price*100)+Math.round(l.shipping*100))/100;
}

export function describePrices(rows:Evidence[]){
  const lines=rows.map(({site,time,listing:l})=>{
    const source=site+' at '+new Date(time).toLocaleTimeString();
    if(!l)return source+': price unverified.';
    const total=subtotal(l);
    return source+' listed '+l.name+' at '+rupees(l.price)+
      (l.shipping===undefined?', shipping unknown':', shipping '+rupees(l.shipping))+
      (l.restricted?'. Check the offer conditions':total===undefined?'':', subtotal '+rupees(total))+'.';
  });
  if(rows.length===2){
    const [a,b]=rows.map(r=>r.listing);
    if(a&&b){
      const x=subtotal(a),y=subtotal(b);
      if(!a.gtin||a.gtin!==b.gtin)lines.push('I couldn’t confirm the same product variant.');
      else if(x!==undefined&&y!==undefined)lines.push(x===y?'The listed subtotals match.':
        rows[x<y?0:1].site+' has the lower listed subtotal by '+rupees(Math.abs(x-y))+'.');
    }
    lines.push('Eligibility and checkout totals are unverified. Say “show Amazon” or “show Flipkart”.');
  }else lines.push('Eligibility and checkout totals are unverified. Shall I show you the page?');
  return lines.join(' ');
}
