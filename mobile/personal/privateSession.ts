import {outboundLimits} from './deviceCall.ts';

// No storage, provider, model-authored facts or tool port. The approved
// callback and the caller's result must describe the same live turn.
export type Line={role:'user'|'model';body:string};
type Entry=Line&{at:number;validUntil:number;listenerScope?:string};
type PhoneModel=(question:string,history:Entry[],approved:(text:string,until?:number)=>void,
  phoneOnly:true,options:{privateSession:true;signal:AbortSignal})=>Promise<string>;
export function temporarySession(model:PhoneModel){
  let lines:Entry[]=[],revision=0,job:AbortController|undefined;
  function clear(){
    const active=job;
    revision++;lines=[];job=undefined;
    active?.abort();
  }
  // The transcript and the context use the same lifetime. An expired
  // pair is also a conversation boundary. Never join the two sides of
  // a deleted or restricted turn, including after a wall-clock change.
  function snapshot(now=Date.now()){
    let start=lines.length,until=Infinity;
    for(let i=lines.length-2;i>=0;i-=2){
      const user=lines[i],answer=lines[i+1];
      const end=Math.min(user.validUntil,answer.validUntil);
      if(!(user.at<=now&&answer.at<=now&&now<end))break;
      until=Math.min(until,end);
      start=i;
    }
    if(start)lines=lines.slice(start);
    return {rows:lines.map(({role,body})=>({role,body})),until};
  }
  async function reply(raw:string){
    const question=raw.trim();
    if(!question||question.length>2000)throw Error('Enter a question up to 2,000 characters.');
    if(job)throw Error('Wait for this reply or clear the chat.');
    const current=new AbortController();
    job=current;
    const owns=()=>job===current&&!current.signal.aborted;
    try{
      const now=Date.now();
      snapshot(now);
      const history:Entry[]=[];
      const restricted=!!outboundLimits(question);
      if(!restricted)for(let i=lines.length-2;i>=0&&history.length<6;i-=2){
        const who=lines[i],reply=lines[i+1];
        if(!who.listenerScope||who.at>now||Math.min(who.validUntil,reply.validUntil)<=now)break;
        history.unshift({...who},{...reply});
      }
      let approved='',expiry=0,count=0;
      const answer=await model(question,history,(text,until=Infinity)=>{
        if(owns()){count++;approved=text;expiry=until;}
      },true,{privateSession:true,signal:current.signal});
      if(!owns())return;
      const at=Date.now(),validUntil=at+900000;
      if(at<now||count!==1||!answer.trim()||answer!==approved||!(at<expiry)||history.some(r=>r.validUntil<=at))
        throw Error('Unverified conversational wording');
      // A generated follow-up may depend on every supplied turn.
      // Quoting it again must not extend any of their lifetimes.
      const deadline=Math.min(expiry,validUntil,...history.map(r=>r.validUntil));
      // Keep the normal listener timestamp contract. Both context and
      // display check the earlier deadline on the paired model row.
      lines.push({role:'user',body:question,at,validUntil,
        listenerScope:restricted?undefined:'temporary-'+revision},
        {role:'model',body:answer.trim(),at,validUntil:deadline});
      lines=lines.slice(-20);
      return snapshot(at).rows;
    }catch(error){if(owns())throw error;}
    finally{if(owns())job=undefined;}
  }
  return {reply,clear,snapshot};
}

export function nameFromSpeech(text:string,isFinal:boolean,parse:(text:string,expecting:boolean)=>{name?:string;skip?:boolean}|undefined){
  if(!isFinal)return;
  const result=parse(text,true);
  return result?.skip?undefined:result?.name;
}

// The Android bridge supplies labels only. Absence from the list cannot prove absence in the image.
export async function describeReviewedPhoto(uri:string,question:string,describe:(uri:string)=>Promise<string>){
  if(!uri)throw Error('Choose a photo first.');
  const result=await describe(uri);
  if(!question.trim())return result;
  const target=/^(?:is there|can you see|do you see|is this|does this (?:photo|image) (?:show|have)) (?:a |an |any )?([\p{L} -]{1,55}?)(?: in (?:this|the) (?:photo|image|picture))?[?.!]*$/iu.exec(question.trim())?.[1]?.trim();
  if(!target)return 'I can only check basic labels for this photo. '+result;
  const labels=result.split(': ').slice(1).join(': ').replace(/\.$/,'').split(/[,;\n]/).map(s=>s.trim().toLowerCase());
  return labels.includes(target.toLowerCase())?'The phone identified “'+target+'” as a possible match. '+result:
    'I can’t confirm “'+target+'” from these labels. '+result;
}
