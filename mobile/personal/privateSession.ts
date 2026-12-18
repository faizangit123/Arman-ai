// Session has no persistence or tool interface. Give the model only this window's completed pairs.
export type Line={role:'user'|'model';body:string};
type PhoneModel=(question:string,history:Line[],stream:undefined,phoneOnly:true)=>Promise<string>;
export function temporarySession(model:PhoneModel){
  let lines:Line[]=[],revision=0,working=false;
  function clear(){revision++;lines=[];working=false;}
  async function reply(raw:string){
    const question=raw.trim();
    if(!question||question.length>2000)throw Error('Enter a question up to 2,000 characters.');
    if(working)throw Error('Wait for this reply or clear the chat.');
    working=true;
    const token=revision;
    try{
      const answer=await model(question,lines.slice(-6).map(r=>({...r})),undefined,true);
      if(token!==revision)return;
      if(!answer.trim())throw Error('No answer received.');
      lines.push({role:'user',body:question},{role:'model',body:answer.trim()});
      lines=lines.slice(-20);
      return lines.map(r=>({...r}));
    }catch(error){if(token===revision)throw error;}
    finally{if(token===revision)working=false;}
  }
  return {reply,clear};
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
