// A progress update, an already spoken answer and an interrupted answer
// have different consequences. Never infer playback from a text match.
export type Lead={text:string;answer?:boolean;played?:boolean};
export function remainingReply(verified:string,lead:Lead|null){
  if(!lead?.answer)return {prefix:'',rest:verified};
  if(!lead.played||!lead.text||!verified)return;
  if(verified===lead.text)return {prefix:lead.text,rest:''};
  const prefix=lead.text+' ';
  if(!verified.startsWith(prefix))return;
  return {prefix,rest:verified.slice(prefix.length)};
}
export function mayReadStatus(status:string,approved:string,muted:boolean,busy:boolean){
  return !!status.trim()&&status===approved&&!muted&&!busy;
}
