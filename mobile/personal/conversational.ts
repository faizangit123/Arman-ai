export const voiceLanguages:Record<string,string>={'en-IN-x-hinglish':'Hinglish · Hindi + English','en-US':'English (US)','en-IN':'English (India)','hi-IN':'हिन्दी','bn-IN':'বাংলা','ta-IN':'தமிழ்','te-IN':'తెలుగు','ur-PK':'اردو','es-ES':'Español','fr-FR':'Français','de-DE':'Deutsch','ar-SA':'العربية'};
export function speechChunks(text:string,limit=1800){
  const chunks:string[]=[];
  let rest=text.trim();
  while(rest.length>limit){
    const window=rest.slice(0,limit);
    const ends=Array.from(window.matchAll(/[.!?।]\s+|\n+/g));
    const last=ends[ends.length-1];
    const cut=last && last.index!>limit/3?last.index!+1:window.lastIndexOf(' ') || limit;
    let n=cut>0?cut:limit;
    // Android uses UTF-16 offsets. Keep a surrogate pair together even for
    // very long tokens with no whitespace.
    if(/[\uD800-\uDBFF]/.test(rest[n-1])&&/[\uDC00-\uDFFF]/.test(rest[n]))n=n===1?2:n-1;
    chunks.push(rest.slice(0,n).trim());rest=rest.slice(n).trimStart();
  }
  if(rest)chunks.push(rest);return chunks;
}

// A progress utterance belongs to the live voice surface. It must never
// stand in for the answer saved in chat, even if the two have the same text.
export type ReplyCaption<T>={message:T;playing:boolean};
// Muting speech must not persist a protected reply in the general status.
// Only an explicitly muted turn may show a whole approved answer. The
// voiced path below continues to require a confirmed Android range.
export function mutedCaption<T extends {role:string;body:string;validUntil?:number;transient?:true}>(
    rows:T[],current:T|null,approved:string,until:number,now:number){
  if(!current?.transient||current.role!=='model'||rows.includes(current)||
    !Number.isSafeInteger(until)||current.validUntil!==until||!(now<until)||current.body!==approved)return '';
  return approved;
}
// A protected reply is deliberately absent from the saved transcript.
// Reveal only the range actually reported for its active utterance.
// Neither a matching string in old history nor a progress utterance
// grants this surface permission to display a draft or a stale range.
export function transientCaption<T extends {role:string;body:string}>(rows:T[],current:T|null,
    binding:ReplyCaption<T>|null,approved:string,target:string,spoken:string){
  if(!current||current.role!=='model'||!binding?.playing||binding.message!==current||
      rows.includes(current)||!approved||current.body!==approved||target!==approved.trim()||
      !spoken||!target.startsWith(spoken)||spoken.length<target.length&&!/\s/u.test(target[spoken.length]))return '';
  return spoken;
}
export function transcriptCaption<T extends {role:string;body:string}>(message:T,last:boolean,
    binding:ReplyCaption<T>|null,target:string,spoken:string){
  if(!last||message.role!=='model')return message.body;
  if(binding)return binding.message!==message?message.body:binding.playing?spoken:'';
  return target&&target===message.body.trim()?spoken:message.body;
}

// Range offsets refer to the original chunk. Reveal complete words, including
// combining marks and punctuation, and never roll back a previous boundary.
export function captionPlayback(text:string,rangesOnly=false){
  const ends=Array.from(text.matchAll(/\S+/gu),m=>m.index!+m[0].length);
  let started=false,finished=false,ranged=false,index=-1;
  const visible=()=>index<0?'':text.slice(0,ends[index]);
  return {
    start(){
      if(!finished&&!started){started=true;if(!rangesOnly&&ends.length)index=0;}
      return visible();
    },
    sawSpokenRange(){
      return started&&!finished&&ranged&&index>=0;
    },
    range(end:number){
      if(!started||finished||!Number.isInteger(end)||end<1||end>text.length)return visible();
      ranged=true;
      // A private range may end halfway through a word. Wait for the
      // rest of it rather than revealing characters ahead of the engine.
      if(rangesOnly){
        while(index+1<ends.length&&ends[index+1]<=end)index++;
      }else{
        while(index+1<ends.length&&ends[index]<end)index++;
      }
      return visible();
    },
    tick(){
      if(!rangesOnly&&started&&!ranged&&!finished&&index+1<ends.length)index++;
      return visible();
    },
    finish(){
      if(started)index=ends.length-1;
      finished=true;
      return visible();
    },
  };
}

export function nameReply(text:string,expecting:boolean){
  const words=text.trim().replace(/[.!?।]+$/,'');
  if(expecting && /^(?:skip(?: for now)?|later|no thanks|never mind|cancel)$/i.test(words))return {skip:true} as const;
  const match=/^(?:(?:please )?call me|my (?:preferred )?name is|you can call me|मेरा नाम)\s+(.+)$/i.exec(words);
  if(!match && !expecting)return;
  const name=(match?.[1] ?? words.replace(/^(?:I'm|I’m|I am|it's|it’s)\s+/i,'')).replace(/ है$/,'').trim();
  if(!name || name.length>45 || !/^[\p{L}\p{M}]+(?:[ ’'-][\p{L}\p{M}]+){0,3}$/u.test(name) ||
    (!match && /^(?:hi|hello|what|when|who|where|how|yes|no|do|get|can|could|please|prepare|show|open|check|read|send|call|help|remind|tell|set|cancel|connect|summari[sz]e)\b/i.test(name)))return;
  return {name} as const;
}

export type WhatsPreview={key:string;name:string;body:string;important:boolean;reply:boolean};
export function whatsappList(text:string){
  if(!/\bwhats\s?app\b/i.test(text) || !/^(?:(?:please|can you|could you) )?(?:catch me up|bring me up to date|any (?:new|important)|read|check|show|summari[sz]e|list|what(?:’s|'s| are| is))\b/i.test(text))return;
  return {important:/\b(?:urgent|important|priority)\b/i.test(text)};
}
export function selectPreview(text:string,items:WhatsPreview[]){
  const m=/^(?:please )?(?:reply|respond)(?: to)?\s+(.+?)(?:\s+(?:saying|with|that)\s+|:\s*)([\s\S]+)$/i.exec(text.trim());
  const pick=m || /^(?:please )?(?:reply|respond)(?: to)?\s+(.+?)[.!?]*$/i.exec(text.trim());
  if(!pick)return;
  const who=pick[1].replace(/^(?:(?:message|number|option)\s+)/i,'').trim();
  const ordinal=who.toLowerCase().replace(/^the /,'').replace(/ (?:one|message|conversation)$/,'');
  const n=Number(who) || Math.max(['','one','two','three','four','five','six','seven','eight'].indexOf(who.toLowerCase()),
    ['','first','second','third','fourth','fifth','sixth','seventh','eighth'].indexOf(ordinal));
  const matches=n>0?(items[n-1]?[items[n-1]]:[]):/^(it|that|them|this one)$/i.test(who)?items:items.filter(i=>i.name.toLowerCase()===who.toLowerCase());
  return {item:matches.length===1?matches[0]:undefined,body:m?.[2]?.trim()};
}
