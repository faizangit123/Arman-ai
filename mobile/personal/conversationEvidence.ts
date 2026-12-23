import type {Message} from './assistant';
import type {Observation} from './semanticReply';

// The receipt describes the tool outcome. The transcript separately records
// whether the answer covered everything. Neither implies audio was heard.
export function answerScope(primary:Observation|undefined,other:Observation[],until:number,withheld:boolean){
  const facts=primary?[primary,...other]:other;
  const missing=facts.some(v=>v.kind==='failure'&&
    (v.state==='permission required'||v.state==='unverified'||v.state==='interrupted'));
  const partialResult=withheld||missing&&facts.some(v=>v.kind!=='failure');
  return {...(partialResult?{partialResult:true}:{}),...(Number.isFinite(until)?{validUntil:until}:{})};
}
export function expiredTurn(row:Message,now=Date.now()){
  return row.validUntil!==undefined&&(!Number.isSafeInteger(row.validUntil)||row.validUntil<=now||
    row.validUntil>now+900000||row.at!==undefined&&(row.at>now||row.at>=row.validUntil));
}
// Do not let a historical number become a new premise. Drop the paired
// question too so it cannot be interpreted as an outstanding instruction.
export function conversationContext(rows:Message[],now=Date.now()){
  const out:Message[]=[];
  for(const row of rows){
    if(row.interfaceOnly||row.partialResult||expiredTurn(row,now)){
      if(row.role==='model'&&out.at(-1)?.role==='user')out.pop();
      continue;
    }
    out.push(row);
  }
  return out.slice(-6);
}

export function resultPhase(phase:string,pose:string,complete:boolean,partial:boolean){
  if(phase==='Idle'&&partial)return 'Review';
  if(pose&&['Idle','Working','Executing'].includes(phase))return pose;
  return phase==='Idle'&&complete?'Complete':phase;
}
