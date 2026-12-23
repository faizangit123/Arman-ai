// A successful intent launch is never a provider, install or delivery receipt.
type Launcher={execute:(kind:string,target:string)=>Promise<unknown>};
const names:Record<string,string[]>={maps:['Maps'],youtube:['YouTube'],web:['Google'],mail:['Mail app','Gmail browser'],
  calendar:['Calendar','Google Calendar'],store:['Google Play']};

export async function androidHandoff(api:Launcher,kind:string,target:string,appName?:string){
  const expected=kind==='launcher'?appName:kind==='app'?target:undefined;
  const allowed=expected?[expected]:Object.prototype.hasOwnProperty.call(names,kind)?names[kind]:[];
  if(!allowed.length||typeof target!=='string'||kind==='launcher'&&!target.trim())throw Error('Invalid Android destination');
  const receipt=await api.execute(kind,target) as Record<string,unknown>|null;
  if(!receipt||receipt.stage!=='handoff'||receipt.kind!==kind||receipt.target!==target||
    typeof receipt.destination!=='string'||!allowed.includes(receipt.destination))
    throw Error('Android handoff unverified');
  return {kind:'handoff' as const,destination:receipt.destination,state:'Android handoff' as const};
}
