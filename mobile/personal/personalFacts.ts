export type Fact={kind:'commitment'|'preference'|'place';label:string;value:string;due?:number;source:string};
export function extractFact(text:string,now=new Date()):Fact|undefined{
  const source=text.trim();
  if(!source || source.length>480 || /(?:password|passcode|one.time (?:code|password)|private key|api key|bank account|pin number|\b\d{12,}\b)/i.test(source))return;
  const place=/^(?:remember (?:that )?)?my (home|office|work|school) (?:address )?is (.{3,180})[.!]?$/i.exec(source);
  if(place)return {kind:'place',label:place[1].toLowerCase(),value:place[2].trim(),source};
  const pref=/^(?:remember (?:that )?)?I prefer (.{3,180})[.!]?$/i.exec(source);
  if(pref)return {kind:'preference',label:'preference',value:pref[1].trim(),source};
  const action=/^(?:I (?:need|have|promised) to|(?:mom|dad|my manager) asked me to) (.+?) (?:by |at )?(today|tonight|tomorrow)(?: (?:by |at )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?[.!]?$/i.exec(source);
  const reverse=/^(?:I (?:need|have|promised) to|(?:mom|dad|my manager) asked me to) (.+?) (?:by|at) (\d{1,2})(?::(\d{2}))?\s*(am|pm)? (today|tonight|tomorrow)[.!]?$/i.exec(source);
  if(!action && !reverse)return;
  const value=(reverse?reverse[1]:action![1]).trim(),day=(reverse?reverse[5]:action![2]).toLowerCase();
  const hour=reverse?reverse[2]:action![3],minute=Number((reverse?reverse[3]:action![4]) || 0);
  const period=(reverse?reverse[4]:action![5])?.toLowerCase();
  if(!hour)return {kind:'commitment',label:day,value,source};
  let h=Number(hour);
  if(minute>59 || h>(period || day==='tonight'?12:23) || h<(period || day==='tonight'?1:0))return;
  if(period || day==='tonight')h=h%12+(period==='pm' || !period && day==='tonight'?12:0);
  const due=new Date(now);if(day==='tomorrow')due.setDate(due.getDate()+1);due.setHours(h,minute,0,0);
  if(due.getTime()<=now.getTime() || due.getHours()!==h)return;
  return {kind:'commitment',label:day,value,source,due:due.getTime()};
}
