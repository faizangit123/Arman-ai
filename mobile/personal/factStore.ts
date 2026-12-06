import * as SecureStore from 'expo-secure-store';
import type {Fact} from './personalFacts';

export type StoredFact=Fact&{id:number;created:number;expires:number};
type Store={next:number;items:StoredFact[]};
const key='personal.facts.v1';
let queue=Promise.resolve();
async function update<T>(action:(store:Store)=>T){
  const next=queue.then(async()=>{
    const raw=await SecureStore.getItemAsync(key);
    const store:Store=raw?JSON.parse(raw):{next:1,items:[]};
    store.items=store.items.filter(x=>!x.expires || x.expires>Date.now());
    const value=action(store);
    const encoded=JSON.stringify(store);
    if(encoded!==raw && (raw || store.items.length))await SecureStore.setItemAsync(key,encoded);
    return value;
  });
  queue=next.then(()=>{},()=>{});return next;
}
export function saveFact(fact:Fact,replace?:number){
  return update(store=>{
    const duplicate=store.items.find(x=>x.source===fact.source && x.due===fact.due);
    if(duplicate && replace===undefined)return duplicate;
    const existing=replace!==undefined?store.items.find(x=>x.id===replace):fact.kind==='place'?store.items.find(x=>x.kind==='place' && x.label===fact.label):undefined;
    if(replace!==undefined && !existing)throw Error('This memory is no longer available.');
    if(!existing && store.items.length>=40)throw Error('Your personal memory is full. Remove an older entry first.');
    const created=Date.now(),item={...fact,id:existing?.id ?? store.next++,created,
      expires:fact.kind==='commitment'?(fact.due || created)+30*86400000:0};
    store.items=store.items.filter(x=>x.id!==item.id);store.items.push(item);return item;
  });
}
export function listFacts(filter=''){
  const match=filter.trim().toLocaleLowerCase();
  return update(store=>store.items.filter(f=>!match || (f.value+' '+f.kind+' '+f.label).toLocaleLowerCase().includes(match)));
}
export function forgetFact(id:number){
  return update(s=>{const before=s.items.length;s.items=s.items.filter(f=>f.id!==id);return before!==s.items.length;});
}
