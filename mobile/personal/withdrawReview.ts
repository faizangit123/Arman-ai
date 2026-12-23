// Serialise this operation with saves. A corrupt pending permission
// must not prevent removal of a separately saved draft, or vice versa.
type Storage={
  revoke?:(limits:Denial)=>Promise<boolean>;
  getOriginal?:(key:string)=>Promise<string|null>;
  getItemAsync:(key:string)=>Promise<string|null>;
  deleteItemAsync:(key:string)=>Promise<void>;
};
export type Denial={call:boolean;sharing:boolean};
export function deniedChannel(kind:unknown,limits:Denial){
  if(kind==='call'||kind==='dial')return limits.call;
  if(kind==='sms'||kind==='email'||kind==='whatsapp')return limits.sharing;
  // No unknown request can be revived as a valid communication.
  return true;
}
export function deniedRecovery(action:unknown,limits:Denial){
  if(!action||typeof action!=='object'||!('kind' in action)||typeof action.kind!=='string')return true;
  if(action.kind==='recipient'){
    const req='request' in action&&action.request;
    return !req||typeof req!=='object'||!('kind' in req)||deniedChannel(req.kind,limits);
  }
  if(action.kind==='callReview')return limits.call;
  if(action.kind==='smsReview'||action.kind==='latestReply')return limits.sharing;
  return false;
}
export async function withdrawReview(storage:Storage,limits:Denial){
  async function discard(key:string,permission:boolean){
    const raw=await (storage.getOriginal?storage.getOriginal(key):storage.getItemAsync(key));
    if(raw===null)return;
    let value;
    try{value=JSON.parse(raw);}catch{/* Malformed review state cannot be resumed. */}
    const remove=permission?deniedRecovery(value?.action,limits):deniedChannel(value?.request?.kind,limits);
    if(remove)await storage.deleteItemAsync(key);
  }
  // Revoke resume rights first. Still try both physical removals if
  // marker persistence fails, and report the incomplete cleanup.
  const revoked=storage.revoke?await storage.revoke(limits).catch(()=>false):true;
  const done=await Promise.allSettled([
    discard('phone.permission.action',true),
    discard('communication.draft',false),
  ]);
  return revoked&&done.every(row=>row.status==='fulfilled');
}
