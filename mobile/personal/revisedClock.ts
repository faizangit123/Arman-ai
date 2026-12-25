// A time-only change keeps the reviewed calendar date. Refuse gaps and
// repeated local times at a daylight-saving boundary without choosing a fold.
export function revisedClock(prior:number,hour:number,minute:number,now=Date.now()){
  if(!Number.isSafeInteger(prior)||prior<=now||![hour,minute].every(Number.isInteger)||
      hour<0||hour>23||minute<0||minute>59)return;
  const date=new Date(prior);
  const at=date.setHours(hour,minute,0,0);
  if(!(at>now)||date.getHours()!==hour||date.getMinutes()!==minute)return;
  const local=(t:number)=>{
    const d=new Date(t);
    return [d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getMinutes()].join('/');
  };
  for(const delta of [-86400000,86400000]){
    const shift=new Date(at+delta).getTimezoneOffset()-date.getTimezoneOffset();
    if(shift&&local(at+shift*60000)===local(at))return;
  }
  return at;
}
