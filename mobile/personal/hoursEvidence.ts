// A posted weekday and a local clock reading are evidence of a schedule,
// never proof of the venue's status now or a holiday exception.
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const days=(s:string)=>weekdays.filter(w=>new RegExp('\\b(?:'+w+'|'+w.slice(0,3)+')\\b','i').test(s));
const clock=/\b(?:[01]?\d|2[0-3]):[0-5]\d(?:\s*[ap]\.?m\.?)?|\b(?:1[0-2]|0?[1-9])\s*[ap]\.?m\.?(?![a-z])/gi;
export function scheduleIntent(keys:string[]){
  const day=days(keys.join(' '));
  if(day.length!==1||!keys.some(k=>/^(?:opens?|opening|closes?|closing|hours|timings?|khulta|band)$/.test(k)))return;
  const entity=keys.filter(k=>!days(k).length&&!/^(?:time|times|hours|timings?|opens?|opening|closes?|closing|khulta|band|hota|hoti|late|visit|weekend|this|next|there|it|or|shut|does|din|baje)$/.test(k));
  if(!entity.length)return;
  return {day:day[0],entity};
}
export function scheduleLine(line:string){
  const on=days(line);
  if(on.length!==1)return;
  const times=line.match(clock)??[];
  const closed=/\bclosed\b/i.test(line)&&!times.length;
  if(!closed&&!times.length)return;
  return {day:on[0],closed,times};
}
export function compareSchedule(a:string,b:string|undefined,hi:boolean){
  const left=scheduleLine(a),right=b?scheduleLine(b):undefined;
  const caution=hi?'Holiday aur special timings confirm nahi hue.':'Check local dates and holiday exceptions.';
  if(!left||!right||left.day!==right.day)return caution;
  const same=left.closed===right.closed&&left.times.length===right.times.length&&
    left.times.every((t,i)=>t.replace(/[.\s]/g,'').toLowerCase()===right.times[i].replace(/[.\s]/g,'').toLowerCase());
  return (same?(hi?'Dono mein wahi schedule dikha. ':'Both list the same clock times or closure. '):
    (hi?'Dono listings match nahi hui. ':'The posted hours don’t match exactly. '))+caution;
}
