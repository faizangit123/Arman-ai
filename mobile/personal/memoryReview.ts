import type {StoredFact} from './factStore';
import type {Fact} from './personalFacts';

export type MemoryReview={fact:Fact;previous:StoredFact|null;action:'add'|'replace'|'remove';issued:number};
const same=(a:Fact,b:Fact)=>a.kind===b.kind&&a.label===b.label&&a.source===b.source&&a.value===b.value&&a.due===b.due;
const sameVersion=(a:StoredFact,b:StoredFact)=>a.id===b.id&&a.created===b.created&&a.expires===b.expires&&same(a,b);

// Review includes the existing value even for implicitly keyed locations.
// Never convert a stale add into an overwrite or delete by identifier alone.
export function prepareMemory(items:StoredFact[],fact:Fact,replace?:number,remove=false,now=Date.now()):MemoryReview|undefined{
  const byId=replace===undefined?undefined:items.find(item=>item.id===replace);
  const place=fact.kind==='place'?items.find(item=>item.kind==='place'&&item.label===fact.label):undefined;
  if(replace!==undefined&&!byId||remove&&(!byId||!same(byId,fact))||!remove&&place&&byId&&place.id!==byId.id)return;
  const previous=byId??place??null;
  return {fact:{...fact},previous:previous?{...previous}:null,action:remove?'remove':previous?'replace':'add',issued:now};
}
export function currentMemory(items:StoredFact[],review:MemoryReview,now=Date.now()){
  if(!Number.isSafeInteger(review.issued)||review.issued>now||now-review.issued>=300000||
    review.previous?.expires&&review.previous.expires<=now)return false;
  const next=prepareMemory(items,review.fact,review.previous?.id,review.action==='remove',now);
  return !!next&&review.action===next.action&&
    (review.previous?!!next.previous&&sameVersion(review.previous,next.previous):next.previous===null);
}
export function verifyMemory(items:StoredFact[],review:MemoryReview,id:number){
  if(!Number.isSafeInteger(id)||id<=0||review.previous&&id!==review.previous.id)return false;
  const matches=items.filter(item=>item.id===id);
  return review.action==='remove'?matches.length===0:matches.length===1&&same(matches[0],review.fact);
}
