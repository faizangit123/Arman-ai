import * as SecureStore from 'expo-secure-store';
import {currentMemory,verifyMemory,type MemoryReview} from './memoryReview';
import type {Fact} from './personalFacts';

export type StoredFact=Fact&{id:number;created:number;expires:number};
type Store={next:number;items:StoredFact[]};
const key='personal.facts.v1';
let queue=Promise.resolve();
async function update<T>(action:(store:Store)=>T,verify?: (items:StoredFact[],value:T)=>boolean){
  const next=queue.then(async()=>{
    const raw=await SecureStore.getItemAsync(key);
    const store:Store=raw?JSON.parse(raw):{next:1,items:[]};
    store.items=store.items.filter(x=>!x.expires || x.expires>Date.now());
    const value=action(store);
    const encoded=JSON.stringify(store);
    if(encoded!==raw && (raw || store.items.length))await SecureStore.setItemAsync(key,encoded);
    if(verify){
      const saved=await SecureStore.getItemAsync(key);
      if(!saved||!verify((JSON.parse(saved) as Store).items,value))throw Error('Memory write unverified');
    }
    return value;
  });
  queue=next.then(()=>{},()=>{});return next;
}
export function applyMemory(review:MemoryReview,active:()=>boolean){
  return update(store=>{
    if(!active()||!currentMemory(store.items,review))throw Error('Memory review expired');
    const {fact,previous}=review;
    if(review.action==='remove'&&previous){
      store.items=store.items.filter(x=>x.id!==previous.id);
      return previous.id;
    }
    const duplicate=store.items.find(x=>x.source===fact.source&&x.due===fact.due&&x.value===fact.value&&x.kind===fact.kind);
    if(!previous&&duplicate)return duplicate.id;
    if(!previous&&store.items.length>=40)throw Error('Memory storage full');
    const created=Date.now(),item={...fact,id:previous?.id??store.next++,created,
      expires:fact.kind==='commitment'?(fact.due||created)+30*86400000:0};
    store.items=store.items.filter(x=>x.id!==item.id);store.items.push(item);
    return item.id;
  },(items,id)=>verifyMemory(items,review,id));
}
export function listFacts(filter=''){
  const match=filter.trim().toLocaleLowerCase();
  return update(store=>store.items.filter(f=>!match || (f.value+' '+f.kind+' '+f.label).toLocaleLowerCase().includes(match)));
}
