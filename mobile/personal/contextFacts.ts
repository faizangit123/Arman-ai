import {privateTripClause} from './tripLanguage.ts';
import type {Creation} from './companionLogic.ts';
import {discussionOnly,excludedLookup,quotedRequest} from './meaning.ts';

const money=/\b(?:budget|cost|price|afford|limit|spend|expenses?|loss|profit|kharcha|meh[ae]nga|sasta)\b|बजट|खर्च|लागत/i;

const question=/[?？]|\b(?:will|does|is|can|which|what|how|would|could|kaun|kitn[aei]|kya)\b|क्या|कितन|कौन/i;
const commitment=/\b(?:pay|send|order|buy|transfer|save|update|edit|delete|remove|book|place an order|laga do|kharid)\b|भेज|खरीद|हटा दो/i;
const mixed=(q:string)=>/[\u0900-\u097f]|\b(?:kitna|kya|mera|ghar|lagega|mein|tak|sasta)\b/i.test(q);
const safe=(q:string)=>!discussionOnly(q)&&!commitment.test(q)&&question.test(q);

// A quote, private detail or reference to a different purchase must never
// authorize a refresh. These checks are shared by speech and typed controls.
const logistics=/\b(?:transport(?:ation)?|carriage|dispatch|shipping|courier|postage|freight|deliver\w*|door(?:step)?|ghar|pahunch\w*)\b|डिलीवरी|घर|पहुँच|पहुंच|ढुलाई/iu;
const amount=/\b(?:amount|figure|cost|expense|total|price|fee|charge\w*|bill|pocket|wallet|rupees?|paise|daam|kharch\w*|jeb|rakam|kitn\w*|budget)\b|₹|रुपये|कुल|रकम|दाम|खर्च|कितन|बजट/iu;
const summation=/\b(?:including|included|combined|added|total|altogether|overall|sum|plus|final|jod\w*|mila\w*|poora)\b|कुल|मिलाकर|जोड़/iu;
const budgetScope=/\b(?:budget|limit|afford|ceiling|under|below|within|maximum)\b|बजट|सीमा|अंदर/iu;
// Distinguish an interrogative price predicate from a payment instruction.
// Preserve the original text for authorization. Only classify a single
// first-person conditional about the selected item with an explicit charge.
export function hypotheticalPrice(text:string){
  if(!logistics.test(text)||!/\b(?:this|that|it|one|item|listing)\b/i.test(text)||
    /[;:\n]|\b(?:if|then|and|also|or|please|now|card|account|bank|upi|cash|checkout|payment|authorize|proceed|recipient|to|him|her|them)\b|\?.+\p{L}/iu.test(text))return text;
  return text.replace(/\b(?:what|how much)\s+(?:would|will|might)\s+(?:i|we)\s+(?:(?:actually|ultimately|finally|have to|end up)\s+)?pay(?:ing)?\b/i,'amount');
}
export function blockedCost(text:string){
  text=hypotheticalPrice(text);
  return excludedLookup(text)||quotedRequest(text)||privateTripClause(text)||commitment.test(text)||
    /\b(?:pin(?:code)?|postal|zip|postcode|apartment|password|phone|offline|skip|avoid|without|never|mat|usually|generally|typical|average|definition|meaning|history|why|distance|weight|salary|taxi|fare|passenger|rent|revenue|profit|loss|USD|EUR|GBP)\b|[$€£]|(?:\d[ -]?){6}|पता|पिनकोड|औसत|क्यों|मत\s/iu.test(text);
}
export function deliveredQuestion(text:string){
  // An amount can be implied by a question about the item plus a
  // specific charge. Bind both to the selected item, not a general topic.
  const inclusive=/\b(?:what\b.{0,45}\b(?:comes?|adds?|works?) (?:out |up )?to|how much)\b/i.test(text)&&
    /\b(?:this|that|it|listing|item|one)\b/i.test(text)&&
    /\b(?:after|once|with|plus|including)\b/i.test(text)&&
    /\b(?:paid|added|included|combined|factored|covered)\b/i.test(text);
  return question.test(text)&&!blockedCost(text)&&logistics.test(text)&&
    (amount.test(hypotheticalPrice(text))||summation.test(text)||inclusive)&&(!discussionOnly(text)||summation.test(text));
}
export function costScope(text:string){
  if(blockedCost(text))return 'blocked';
  if(deliveredQuestion(text))return 'delivery';
  if(discussionOnly(text)||!question.test(text))return 'none';
  const personal=/\b(?:this|it|that|its|my|mera|iski|isko|iska|isme|mujhe|meri)\b|इसे|इसका|ये|मेरे|मेरी/iu.test(text);
  if(amount.test(text)&&(summation.test(text)||personal&&money.test(text)||
    /\b(?:pocket|wallet|jeb|bill)\b/i.test(text)))return 'amount';
  return 'none';
}

export function deliveredBudget(q:string,waiting=false){
  if(blockedCost(q)||/\b(?:dollar|pounds?)\b/i.test(q))return;
  const reply=waiting&&/^(?:(?:₹|rs\.?|inr)\s*)?[\d,]+(?:\.\d{1,2})?(?: rupees| रुपये)?[.!]?$/i.test(q.trim());
  if(!reply&&(!deliveredQuestion(q)||!budgetScope.test(q)&&!/[₹\d]/.test(q)))return;
  const numbers=q.match(/[\d,]*\d(?:\.\d+)?/g)??[];
  const value=numbers.length===1&&/^(?:\d+|\d{1,3}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(numbers[0])?
    Number(numbers[0].replaceAll(',','')):NaN;
  if(!reply&&numbers.length===1&&!/(?:₹|rs\.?|inr|budget|under|limit|below|within|around|तक|बजट)\s*(?:of |is )?[\d,]+|[\d,]+ (?:rupees|rupaye|रुपये)/i.test(q))
    return {hi:mixed(q),ceiling:undefined};
  return {hi:mixed(q),ceiling:Number.isFinite(value)&&value>0&&value<1e8?value:undefined};
}

const max=/\b(?:highest|worst|largest|most|biggest|maximum|sabse zyada|sabse jyada)\b|सबसे (?:ज्यादा|अधिक)/i;
const min=/\b(?:lowest|least|smallest|minimum|sabse kam)\b|सबसे कम/i;
const month=/\b(?:month|mahina|mahine|maheena)\b|महीन/i;
const net=/\b(?:profit|net|balance|margin|earnings|revenue|income)\b|लाभ|बचत/i;
const expense=/\b(?:cost|expense|expenses|loss|spend|spending|outflow|kharcha)\b|खर्च|हानि/i;
// Cross-script metric names are column references, never authorization to
// access a document. Preserve the workbook's own label for grounded replies.
const metricNames=[
  /\b(?:sales|bikri)\b|बिक्री/iu,
  /\b(?:income|aay)\b|आय(?=$|[^\p{L}\p{M}])/iu,
  /\b(?:profits?|munafa)\b|मुनाफा|लाभ/iu,
  /\b(?:expenses?|kharch[ae]?)\b|खर्च/iu,
  /\b(?:loss|losses|nuksan)\b|नुकसान|हानि/iu,
];
export const namedMetric=(text:string)=>metricNames.some(name=>name.test(text));
export type Comparison={status:'ranked';operation:'min'|'max';metric:string;periods:string[];amount:number;ties:number}|
  {status:'invalid cells'|'missing month column'|'range overflow'|'metric required'|'oversized sheet';metrics?:string[]};
export function workbookQuestion(q:string,doc:Creation|undefined,operation?:'max'|'min'):Comparison|undefined{
  if(doc?.type!=='xlsx'||discussionOnly(q)||commitment.test(q)||!operation&&(!safe(q)||!month.test(q)||!max.test(q)&&!min.test(q)))return;
  if(doc.body.length>160000)return {status:'oversized sheet'};
  const [headers,...rows]=doc.body.trim().split(/\r?\n/).map(line=>line.split('\t').map(v=>v.trim()));
  const axis=headers.findIndex(name=>month.test(name));
  const columns=headers.map((label,i)=>({label,i})).filter(({label,i})=>i!==axis&&
    /^[\p{L}\p{M} ₹()_-]{1,40}$/u.test(label));
  const normalized=q.toLowerCase().normalize('NFC');
  const named=metricNames.filter(name=>name.test(normalized));
  const explicit=columns.filter(({label})=>normalized.includes(label.toLowerCase().normalize('NFC')));
  const referenced=columns.filter(({label})=>named.some(name=>name.test(label)));
  if(axis<0||!rows.length)return {status:'missing month column'};
  const column=explicit.length===1&&named.length<=1?explicit[0]:
    !explicit.length&&named.length===1&&referenced.length===1?referenced[0]:
    !named.length&&!explicit.length&&columns.length===1&&(net.test(columns[0].label)||expense.test(columns[0].label))?columns[0]:undefined;
  if(!column||max.test(q)&&min.test(q))return {status:'metric required',metrics:columns.map(x=>x.label).slice(0,4)};
  const lower=min.test(q)||!max.test(q)&&operation==='min'||/\b(?:worst|hurt)\b/i.test(q)&&net.test(column.label);
  const totals=new Map<string,number>();
  for(const row of rows){
    const label=row[axis];
    const cell=row[column.i]?.replace(/^₹\s*/,'');
    if(!label||!/^[\p{L}\p{M}0-9 .-]{1,22}$/u.test(label)||!cell||!/^[-+]?(?:\d+|\d{1,3}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(cell))
      return {status:'invalid cells'};
    const amount=(totals.get(label)??0)+Math.round(Number(cell.replaceAll(',',''))*100);
    if(!Number.isSafeInteger(amount))return {status:'range overflow'};
    totals.set(label,amount);
  }
  const ranked=[...totals].sort((a,b)=>lower?a[1]-b[1]:b[1]-a[1]);
  const best=ranked[0][1];
  const names=ranked.filter(r=>r[1]===best).map(r=>r[0]);
  return {status:'ranked',metric:column.label,operation:lower?'min':'max',periods:names.slice(0,4),ties:names.length,amount:best/100};
}
