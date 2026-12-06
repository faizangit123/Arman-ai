// Resolve references against the last displayed list, never against a newly
// sorted inbox. Zero-based positions are local to that account or preview list.
export function selectedEmailReply(text:string,source:'email'|'whatsapp'|null){
  if(source!=='email')return;
  return /^(?:reply|respond)(?: to (?:it|them|that email))? (?:saying|that|with) (.+)$/is.exec(text)?.[1];
}

export function messageCursor(text:string,current:number,length:number,source:'email'|'whatsapp'='email'){
  const phrase=text.trim().toLowerCase().replace(/[?.!।]+$/,'');
  let index:number;
  const numbered=source==='whatsapp' && /^read preview ([1-9]\d*)$/.exec(phrase);
  if(numbered)index=Number(numbered[1])-1;
  else if(/^(?:(?:read|open|show)(?: me)? (?:the )?next(?: (?:one|message|email))?|next one|agla (?:padho|dikhao)|अगला पढ़ो)$/.test(phrase))index=current+1;
  else if(/^(?:(?:read|open|show)(?: me)? (?:the )?(?:previous|last) one|previous one|pichhla padho|पिछला पढ़ो)$/.test(phrase))index=current-1;
  else{
    const match=/^(?:(?:read|open|show)(?: me)? (?:the )?(first|second|third|fourth)(?: one| message| email)?|(pehla|pehli|dusra|doosra|teesra|पहला|दूसरा|तीसरा)(?: wala)? (?:padho|dikhao|पढ़ो))$/.exec(phrase);
    if(!match)return;
    const word=match[1] || match[2];
    index=[['first','pehla','pehli','पहला'],['second','dusra','doosra','दूसरा'],['third','teesra','तीसरा'],['fourth']].findIndex(group=>group.includes(word));
  }
  return {index,available:index>=0 && index<length};
}
