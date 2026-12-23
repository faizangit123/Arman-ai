import type {ProductReview,reviewTurn} from './productReview.ts';
import type {Observation} from './semanticReply.ts';
type Result=Awaited<ReturnType<typeof reviewTurn>>;
export type PriceRows={review:ProductReview;budget?:number;rows:NonNullable<Result['totals']>};

export function priceRows(result:Result,budget?:number):PriceRows|undefined{
  if(!result.review||result.state!=='checked'||!result.totals||result.totals.length!==result.review.rows.length)return;
  if(result.totals.some((row,i)=>row.site!==result.review!.rows[i].site))return;
  return {review:result.review,rows:result.totals,budget};
}

export function priceDetail(summary:PriceRows|undefined,review:ProductReview,index:number,now:number){
  if(!summary||summary.review!==review)return;
  const current=review.rows[index],row=summary.rows[index];
  if(!current||!row||row.site!==current.site)return;
  const elapsed=now-current.time;
  if(!Number.isFinite(elapsed)||elapsed<0||elapsed>=120000)return 'Refresh required';
  if(row.changed)return 'Different variant · Compare again';
  if(row.amount===undefined||!Number.isFinite(row.amount)||row.amount<0)return 'Delivered subtotal unknown';
  const inr=(n:number)=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});
  const limit=summary.budget;
  return ['Price with shipping · '+inr(row.amount),
    limit!==undefined&&Number.isFinite(limit)&&limit>0?
      (row.amount>limit?'Above ':'Within ')+inr(limit)+' before other charges':undefined].filter(Boolean).join('\n');
}

// Bind each spoken amount to one seller. Multiple variants from the same
// seller cannot be identified by the site name alone.
export function sellerFindings(data:Extract<Observation,{kind:'offers'}>):Observation[]{
  if(data.state!=='refreshed')return [data];
  const facts=data.offers.filter(row=>row.subtotalINR!==undefined&&
    data.offers.filter(other=>other.site===row.site).length===1).slice(0,2);
  return facts.length?facts.map(row=>({...data,offers:[row]})):
    [{kind:'clarification',field:'seller and product variant'}];
}
