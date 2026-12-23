type Channel='call'|'dial'|'sms'|'whatsapp'|'directSms'|'notificationReply';
type Port={
  reserveChannel:(kind:Channel,number:string,body:string)=>Promise<string>;
  revokeChannel:(id:string)=>void;
  communicate:(kind:Channel,number:string,body:string,id:string)=>Promise<unknown>;
  sendSms:(number:string,body:string,id:string)=>Promise<unknown>;
};
type Receipt={id:string;kind:Channel;checked:number;stage:'requested'|'submitted'|'handoff'};
// Native grants last for five seconds. A slow modem acknowledgement is
// independent of the dispatch deadline. Never resubmit to repair a receipt.
export async function reviewedChannel(port:Port,kind:Channel,number:string,body:string,
    current:()=>boolean,signal:AbortSignal){
  const live=()=>!signal.aborted&&current();
  if(!live())throw Error('Review interrupted');
  const start=Date.now();
  const id=await port.reserveChannel(kind,number,body);
  if(typeof id!=='string'||!id.trim())throw Error('Review unavailable');
  const revoke=()=>port.revokeChannel(id);
  if(!live()||Date.now()-start>=5000){revoke();throw Error('Review interrupted');}
  signal.addEventListener('abort',revoke);
  try{
    const raw=await (kind==='directSms'?port.sendSms(number,body,id):port.communicate(kind,number,body,id)) as Receipt|null;
    const stage=kind==='directSms'||kind==='notificationReply'?'submitted':kind==='call'?'requested':'handoff';
    if(!raw||raw.id!==id||raw.kind!==kind||raw.stage!==stage||!Number.isSafeInteger(raw.checked)||
       raw.checked<start||raw.checked>Date.now()||Date.now()-raw.checked>60000||signal.aborted||kind==='notificationReply'&&!live())
      throw Error('Communication unconfirmed. Check the destination before any retry.');
    return {kind,stage,checked:raw.checked};
  }finally{
    signal.removeEventListener('abort',revoke);
    if(!signal.aborted)revoke();
  }
}
