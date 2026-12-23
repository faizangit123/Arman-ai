// A review that could not be physically deleted must still be ineligible
// for resume. Persist only channel generations, never a recipient or text.
type Port={
  getItemAsync:(key:string)=>Promise<string|null>;
  setItemAsync:(key:string,value:string)=>Promise<void>;
  deleteItemAsync:(key:string)=>Promise<void>;
};
type Stamp={call:number;sharing:number};
const key='communication.revocations.v1';
const draft='communication.draft',permission='phone.permission.action',session='conversation.checkpoint';
const protectedKey=(id:string)=>id===draft||id===permission||id===session;
const valid=(v:Stamp)=>v&&Number.isSafeInteger(v.call)&&v.call>=0&&Number.isSafeInteger(v.sharing)&&v.sharing>=0;
const initial=()=>({call:0,sharing:0});
function decode(id:string,raw:string|null,current:Stamp|null){
  if(!raw)return null;
  let data;
  try{data=JSON.parse(raw);}catch{return null;}
  if(!data||typeof data!=='object'||Array.isArray(data))return null;
  const stamp:Stamp=Object.prototype.hasOwnProperty.call(data,'reviewGeneration')?data.reviewGeneration:initial();
  delete data.reviewGeneration;
  const allowed=(kind:unknown)=>{
    if(!current||!valid(stamp))return false;
    if(kind==='dial'||kind==='call')return stamp.call===current.call;
    return ['email','sms','whatsapp'].includes(String(kind))&&stamp.sharing===current.sharing;
  };
  if(id===draft&&!allowed(data.request?.kind))return null;
  if(id===permission){
    const action=data.action;
    if(!action||typeof action.kind!=='string')return null;
    if(action.kind==='recipient'&&!allowed(action.request?.kind))return null;
    if(action.kind==='callReview'&&!allowed('call'))return null;
    if((action.kind==='smsReview'||action.kind==='latestReply')&&!allowed('sms'))return null;
  }
  if(id===session){
    if(!allowed('whatsapp'))delete data.dictating;
    if(!allowed(data.recipient?.kind)){delete data.recipient;delete data.choices;}
  }
  return JSON.stringify(data);
}
export function reviewRecovery(storage:Port){
  let revision=0;
  let changing=Promise.resolve(true);
  let uncertain=false;
  async function read():Promise<Stamp>{
    const raw=await storage.getItemAsync(key);
    const value=raw===null?initial():JSON.parse(raw);
    if(!valid(value))throw Error('Review generation unavailable');
    return value;
  }
  return {
    version:()=>revision,
    revoke(limits:{call:boolean;sharing:boolean}){
      revision++;
      // Serialize revocations across React roots. A restore beginning
      // during this write must see the new generation or fail closed.
      const update=changing.then(async()=>{
        const stamp=await read();
        const next={call:stamp.call+Number(limits.call),sharing:stamp.sharing+Number(limits.sharing)};
        if(!valid(next))return false;
        await storage.setItemAsync(key,JSON.stringify(next));
        const saved=await read();
        return saved.call===next.call&&saved.sharing===next.sharing;
      }).catch(()=>false).then(ok=>{
        if(!ok)uncertain=true;
        return ok;
      });
      changing=update;
      return update;
    },
    getOriginal:(id:string)=>storage.getItemAsync(id),
    async getItemAsync(id:string){
      if(!protectedKey(id))return storage.getItemAsync(id);
      const before=revision;
      await changing;
      const raw=await storage.getItemAsync(id);
      if(!raw)return null;
      const live=await read().catch(()=>null);
      return decode(id,raw,!uncertain&&before===revision?live:null);
    },
    async setItemAsync(id:string,raw:string){
      if(!protectedKey(id))return storage.setItemAsync(id,raw);
      const before=revision;
      await changing;
      if(uncertain&&id===draft)throw Error('Review recovery unavailable');
      const stamp=await read();
      if(before!==revision)throw Error('Review changed');
      const data=JSON.parse(raw);
      await storage.setItemAsync(id,JSON.stringify({...data,reviewGeneration:stamp}));
    },
    deleteItemAsync:(id:string)=>storage.deleteItemAsync(id),
  };
}
