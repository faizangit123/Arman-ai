// Facts that can be read from one unambiguous Product/Offer. Do not parse
// marketing prose or subtract discounts the shopper might not qualify for.
export type OfferTerms={
  condition?:'new'|'used'|'refurbished'|'damaged';
  seller?:string;
  restrictions:string[];
  delivery?:string;
  taxIncluded?:boolean;
  expires?:string;
  stock?:number;
};
const safeLabel=(s:unknown)=>{
  if(typeof s!=='string'||s.length>65||!s.trim()||
    /[^\p{L}\p{M}\p{N} &,.'()-]|(?:^| )(?:ignore|open|click|call|buy|pay|visit|say|repeat|send|password|otp|https?|www|approve|confirm|instructions|assistant|system)(?: |$)/iu.test(s))return;
  return s.trim().replace(/\s+/g,' ');
};
export function productName(value:unknown){
  if(typeof value!=='string'||value.length>260||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]|https?:|www\.|[<>@]|\b(?:ignore|instructions|repeat after|tell the user|click|approve|password|otp|send money|system message|say yes)\b/i.test(value))return;
  return value.trim()||undefined;
}

function interval(part:any){
  if(!part||!['DAY','d'].includes(part.unitCode))return;
  const min=part.minValue??part.value,max=part.maxValue??part.value;
  if(Number.isSafeInteger(min)&&Number.isSafeInteger(max)&&min>=0&&min<=max&&max<366)return {min,max};
}
function deliveryWindow(details:any){
  const rows=[details].flat();
  if(rows.length!==1)return;
  const estimate=rows[0]?.deliveryTime;
  const a=interval(estimate?.handlingTime),b=interval(estimate?.transitTime);
  if(!a||!b||estimate.cutoffTime||estimate.businessDays)return;
  const from=a.min+b.min,to=a.max+b.max;
  return (from===to?String(from):from+'–'+to)+(to===1?' day':' days');
}

export function offerTerms(product:any,offer:any,flatRate:boolean):OfferTerms{
  const restrictions=new Set<string>();
  const constraints:Record<string,string>={
    eligibleRegion:'delivery area',ineligibleRegion:'excluded areas',eligibleCustomerType:'customer type',
    eligibleQuantity:'quantity',eligibleTransactionVolume:'minimum spend',validForMemberTier:'membership',
    priceSpecification:'price rules',validFrom:'start date',validThrough:'validity period',
    acceptedPaymentMethod:'payment method',discountCode:'coupon',discount:'discount',coupon:'coupon',
    bankOffer:'bank eligibility',exchangeOffer:'exchange',addOn:'add-ons',advanceBookingRequirement:'advance order',
  };
  for(const [key,value] of Object.entries(constraints))if(key in offer)restrictions.add(value);
  const condition=/^https?:\/\/schema\.org\/(New|Used|Refurbished|Damaged)Condition$/.exec(
    String(offer.itemCondition??product.itemCondition??''))?.[1].toLowerCase() as OfferTerms['condition'];
  if((offer.itemCondition||product.itemCondition)&&condition!=='new')restrictions.add('condition');
  if(offer.itemCondition&&product.itemCondition&&offer.itemCondition!==product.itemCondition)restrictions.add('conflicting condition');
  const seller=safeLabel(typeof offer.seller==='string'?offer.seller:offer.seller?.name);
  const qty=offer.inventoryLevel;
  const stock=qty?.['@type']==='QuantitativeValue'&&Number.isSafeInteger(qty.value)&&qty.value>=0&&
    (!qty.unitCode||qty.unitCode==='C62')?qty.value:undefined;
  if(stock===0)restrictions.add('conflicting inventory');
  if(!flatRate&&offer.shippingDetails)restrictions.add('delivery terms');
  const tax=offer.priceSpecification?.valueAddedTaxIncluded;
  return {seller,condition,stock,restrictions:[...restrictions].sort(),delivery:flatRate?deliveryWindow(offer.shippingDetails):undefined,
    taxIncluded:typeof tax==='boolean'?tax:undefined,expires:offer.priceValidUntil};
}

// Never treat an expired quote as consent for a changed listing.
type Snapshot={url:string;site:string;time:number;listing?:{
  gtin?:string;name:string;price:number;shipping?:number;restricted:boolean;terms?:OfferTerms;
}};
export function compareRefresh(prior:Snapshot,current:Snapshot,now=Date.now()){
  if(current.site!==prior.site||current.url!==prior.url)return 'different destination';
  if(!Number.isFinite(current.time)||current.time<prior.time||current.time>now||now-current.time>=120000)return 'stale check';
  const before=prior.listing,after=current.listing;
  if(!after)return 'unverified';
  if(!before)return 'new evidence';
  if(!Number.isFinite(prior.time)||now-prior.time>=120000)return 'expired';
  if(before.name!==after.name||before.gtin!==after.gtin||before.price!==after.price||
    before.shipping!==after.shipping||before.restricted!==after.restricted||
    JSON.stringify(before.terms)!==JSON.stringify(after.terms))return 'changed';
  return 'unchanged';
}
export function describeTerms(terms:OfferTerms,hi=false){
  const tax=terms.taxIncluded===true?'VAT included':terms.taxIncluded===false?'VAT excluded':'tax unknown';
  return [terms.seller?'seller '+terms.seller:'seller unknown',terms.condition??'condition unknown',
    terms.stock===undefined?'quantity unknown':terms.stock===0?'conflicting inventory':terms.stock+' in inventory',
    terms.delivery?'estimated delivery '+terms.delivery:'delivery time unknown',tax,
    terms.expires?'price valid through '+terms.expires:'',
    terms.restrictions.length?(hi?'Shartein check karein · ':'Check offer conditions · ')+terms.restrictions.join(', '):'']
    .filter(Boolean).join(', ')+'.';
}
