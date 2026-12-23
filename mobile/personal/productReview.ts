import {deliveredBudget} from './contextFacts.ts';
import {findProducts,merchantSearch,productRequest,type ProductRequest,type ProductLink} from './shopSearch.ts';
import {compareRefresh,describeTerms} from './offerReview.ts';
import {type ProductRead,subtotal,checkPage,priceRequest,readOffer,type Evidence} from './marketplace.ts';
import {type WebRead} from './webResearch.ts';
import {checkedTime} from './liveResearch.ts';

export type ProductReview={awaitingBudget?:boolean;request:ProductRequest;rows:Evidence[];status:string[];checked:number};
type Intent={kind:'lookup';request:ProductRequest;links?:ProductLink[]}
  |{kind:'select';index:number}|{kind:'search';site:string}|{kind:'refresh'|'clear'|'choose'}|{kind:'shipping';hi:boolean;budget?:number;askBudget?:boolean};
export function shoppingIntent(input:string,prior?:ProductReview):Intent|undefined{
  const q=input.trim().replace(/[.!?।]+$/,'');
  const supplied=priceRequest(q);
  if(supplied)return {kind:'lookup',request:{model:'',hi:/\baur\b/i.test(q),stores:supplied.map(p=>p.site)},links:supplied};
  if(prior){
    const cost=deliveredBudget(input.trim(),prior.awaitingBudget);
    if(cost)return {kind:'shipping',hi:cost.hi,budget:cost.ceiling,askBudget:cost.ceiling===undefined};
    if(/^(?:shipping (?:mila ke|milake|ke saath) kitna(?: hoga)?|delivery jod ke kitna|delivery mila ke kitna)$/i.test(q))
      return {kind:'shipping',hi:true};
    if(/^(?:how much (?:is it )?(?:with|including) (?:shipping|delivery)|(?:what(?:'s| is) the )?total (?:with|including) shipping|add shipping|what about delivery)$/i.test(q))
      return {kind:'shipping',hi:false};
    if(/^(?:cancel|clear|forget|stop) (?:the )?(?:offers?|price check|comparison)$/i.test(q))return {kind:'clear'};
    if(/^(?:refresh(?: prices| offers)?|check again|retry prices|phir se (?:check karo|dekho))$/i.test(q))return {kind:'refresh'};
    const search=/^(?:open|show) (?:the )?(amazon|flipkart) search$/i.exec(q);
    if(search){
      const site=prior.request.stores.find(s=>s.toLowerCase()===search[1].toLowerCase());
      return site&&prior.request.model?{kind:'search',site}:{kind:'choose'};
    }
    const choice=/^(?:(?:show|open) (?:me )?(?:the )?(amazon|flipkart|first|second|third|fourth|pehla|doosra)(?: one| page| offer)?|(amazon|flipkart|pehla|doosra)(?: offer)? (?:kholo|dikhao))$/i.exec(q);
    if(choice){
      const pick=(choice[1]||choice[2]).toLowerCase();
      const ord:Record<string,number>={first:0,second:1,third:2,fourth:3,pehla:0,doosra:1};
      const index=ord[pick]??prior.rows.findIndex(r=>r.site.toLowerCase()===pick);
      return prior.rows[index]?{kind:'select',index}:{kind:'choose'};
    }
    if(/^(?:yes|haan|show me|show it|open (?:the )?(?:offer|page)|dikhao|haan dikhao)$/i.test(q))
      return prior.rows.length===1&&!/^(?:yes|haan)$/i.test(q)?{kind:'select',index:0}:{kind:'choose'};
  }
  const request=productRequest(q,prior?.request);
  if(request)return {kind:'lookup',request};
}

export async function collectOffers(request:ProductRequest,provided:ProductLink[]|undefined,web:WebRead,read:ProductRead,signal:AbortSignal){
  const {links,status}=provided?{links:provided,status:[] as string[]}:await findProducts(request,web,signal);
  const rows:Evidence[]=[];
  // Two public page reads at a time, even if the search returned more links.
  for(let i=0;i<links.length&&!signal.aborted;i+=2){
    rows.push(...await Promise.all(links.slice(i,i+2).map(link=>checkPage(link,signal,read,request.model))));
  }
  if(signal.aborted)return;
  for(const site of request.stores)if(!rows.some(r=>r.site===site))
    status.push(site+' · no matching listing found. Approved merchant access unavailable.');
  return {rows,status,request,checked:Date.now()};
}
export function listingDetail(row:Evidence){
  const l=row.listing;
  return (l?'Listed in stock · ₹'+l.price.toLocaleString('en-IN')+
    (l.shipping===undefined?' · shipping unknown':' · shipping ₹'+l.shipping.toLocaleString('en-IN'))+
    (l.terms?' · '+describeTerms(l.terms):''):'Price unverified · '+row.reason)+
    '\n'+(l?'Checked ':'Access status at ')+checkedTime(row.time);
}

type Effect={review?:ProductReview;opened?:boolean;state:'stopped'|'cleared'|'listing required'|'variant required'|
  'checked'|'choice required'|'expired'|'handoff'|'launch failed'|'recheck required';change?:string;
  totals?:{site:string;amount?:number;aboveBudget?:boolean;changed:boolean}[];unknown?:string[]};
type Hooks={read:ProductRead;web:WebRead;signal:AbortSignal;active:()=>boolean;open:(url:string)=>Promise<unknown>};
export async function reviewTurn(intent:Intent,prior:ProductReview|undefined,hi:boolean,h:Hooks):Promise<Effect>{
  const stopped:Effect={review:prior,state:'stopped'};
  const ready=()=>!h.signal.aborted&&h.active();
  if(!ready())return stopped;
  if(intent.kind==='clear')return {state:'cleared'};
  if(intent.kind==='shipping'){
    if(!prior?.rows.length)return {review:prior,state:'listing required'};
    if(!prior.rows.some(row=>row.listing))return {review:prior,state:'listing required'};
    const review=await collectOffers(prior.request,prior.rows,h.web,h.read,h.signal);
    if(!review||!ready())return stopped;
    const totals=review.rows.map(row=>{
      const old=prior.rows.find(r=>r.url===row.url)?.listing,item=row.listing;
      const changed=!!item&&!!old&&(item.gtin!==old.gtin||item.name!==old.name);
      const amount=item&&!changed?subtotal(item):undefined;
      return {site:row.site,changed,amount,aboveBudget:amount!==undefined&&intent.budget!==undefined?amount>intent.budget:undefined};
    });
    return {review:{...review,awaitingBudget:intent.askBudget},state:'checked',totals,unknown:['fees','tax','discount eligibility']};
  }
  if(intent.kind==='lookup'||intent.kind==='refresh'){
    const request=intent.kind==='lookup'?intent.request:prior?.request;
    const links=intent.kind==='lookup'?intent.links:request?.model?undefined:prior?.rows;
    if(!request||!request.model&&!links?.length)return {
      review:request&&!links?{request,rows:[],status:['Waiting for the exact model and variant.'],checked:Date.now()}:undefined,
      state:'variant required'};
    const review=await collectOffers(request,links,h.web,h.read,h.signal);
    if(!ready()||!review)return stopped;
    return {review,state:'checked'};
  }
  if(!prior||intent.kind==='choose')return {review:prior,state:'choice required'};
  if(Date.now()<prior.checked||Date.now()-prior.checked>=120000)
    return {review:prior,state:'expired'};
  const launch=async(url:string,site:string,review:ProductReview):Promise<Effect>=>{
    if(!ready())return stopped;
    try{
      await h.open(url);
      return {review,opened:true,state:'handoff'};
    }catch{return {review,state:'launch failed'};}
  };
  if(intent.kind==='search'){
    const url=merchantSearch(intent.site,prior.request.model);
    if(url&&prior.request.stores.includes(intent.site))return launch(url,intent.site+' search',prior);
  }
  if(intent.kind==='select'){
    const row=prior.rows[intent.index];
    if(row){
      const fresh=await checkPage(row,h.signal,h.read,prior.request.model);
      if(!ready())return stopped;
      const state=compareRefresh(row,fresh);
      const review={...prior,rows:prior.rows.map((r,i)=>i===intent.index?fresh:r)};
      // A store page can still be explicitly handed off without a price.
      // No external action is performed on the page.
      if(state==='unchanged'||state==='unverified'&&!row.listing&&row.reason==='approved merchant access unavailable'&&
          fresh.reason===row.reason)
        return launch(row.url,row.site,review);
      return {review,state:'recheck required',change:state};
    }
  }
  return {review:prior,state:'choice required'};
}
