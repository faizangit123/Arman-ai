export const sources = {
  agenda:'Calendar and conflicts', alerts:'Important notification previews', whatsapp:'WhatsApp previews',
  mail:'Important unread email', work:'Unfinished work', reminders:'Scheduled reminders', notes:'Saved notes',
  files:'Imported preparation files',apps:'Launchable apps',preferences:'Personal preferences',
} as const;
export type Source=keyof typeof sources;
export type Operation=Source|'brief'|'save'|'remind'|'draft'|'slot';
export const labels:Record<Operation,string>={...sources,brief:'Prepare your briefing',save:'Save briefing to notes',remind:'Schedule work reminder',draft:'Prepare a message for review',slot:'Find preparation time'};
export type Plan={sources:Source[];day:0|1;save:boolean;remind:boolean;origin:string};
export type Node={tool:Operation;needs:Operation[];state:'queued'|'running'|'done'|'blocked'|'review'|'skipped';text:string;attempts:number};
export type Goal={id:string;request:string;created:number;day:number;origin:string;nodes:Node[];cancelled:boolean;at?:number;approved?:boolean;mailbox?:string;reviewedPlan:boolean;slot?:number;draft?:{kind:'email'|'sms'|'whatsapp';recipient:string}};
export function availableSlot(day:number,events:{start:number;end:number}[],now=Date.now()){
  const start=new Date(day),end=new Date(day);start.setHours(9);end.setHours(17);
  let cursor=Math.max(+start,Math.ceil((now+60000)/900000)*900000);
  for(const event of [...events].sort((a,b)=>a.start-b.start)){
    if(event.end<=cursor)continue;
    if(event.start>=cursor+1800000)break;
    cursor=Math.ceil(event.end/900000)*900000;
  }
  return cursor+1800000<=+end?cursor:undefined;
}
export function slotCommand(at:number){
  const date=new Date(at),p=(n:number)=>String(n).padStart(2,'0');
  return 'Schedule a meeting called Preparation time on '+date.getFullYear()+'-'+p(date.getMonth()+1)+'-'+p(date.getDate())+' at '+p(date.getHours())+':'+p(date.getMinutes())+' for 30 minutes';
}
export function draftTarget(text:string):Goal['draft']{
  const m=/\b(?:then |and )?(?:draft|prepare|compose) (?:an? )?(email|sms|text|whatsapp)(?: (?:summary|message|briefing|draft))? (?:for|to) ([^,;!?]{1,100}?)[.!?]*$/i.exec(text);
  if(!m||/\b(?:and|then)\b/i.test(m[2]))return;
  return {kind:/email/i.test(m[1])?'email':/whatsapp/i.test(m[1])?'whatsapp':'sms',recipient:m[2].trim()};
}
const own=(o:object,k:unknown)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
export function validSelection(raw:string):Source[] {
  try{
    const obj=JSON.parse(raw);
    if(!Array.isArray(obj.tools)||obj.tools.length>Object.keys(sources).length||!obj.tools.every((s:unknown)=>own(sources,s)))return [];
    return [...new Set<Source>(obj.tools)];
  }catch{return [];}
}
const signals:Record<Source,RegExp>={
  agenda:/schedule|calendar|appointments?|meetings?|day ahead|दिनचर्या|शेड्यूल|कार्यक्रम/i,
  alerts:/important messages|notifications?|important updates|zaroori messages|ज़रूरी संदेश/i,
  whatsapp:/whats\s?app|व्हाट्सऐप/i,mail:/\b(?:gmail|outlook|e-?mails?|inbox|mailbox)\b|ईमेल/i,
  work:/unfinished|open items|open work|to-?dos?|checklists?|commitments?|outstanding|pending (?:work|tasks)|baaki|अधूरे|बाकी/i,
  reminders:/scheduled reminders|my reminders|upcoming reminders|mere reminders/i,notes:/my notes|saved notes|mere notes|मेरे नोट/i,
  files:/prep(?:aration)? files|imported (?:files|documents)|uploaded documents/i,apps:/installed apps|available apps/i,preferences:/preferences|my preferences|मेरी पसंद/i,
};
export function explicitSources(goal:string){
  // A destination for an outgoing draft does not authorize reading the inbox.
  const request=draftTarget(goal)?goal.replace(/\b(?:draft|prepare|compose) (?:an? )?(?:email|sms|text|whatsapp)\b.+$/i,''):goal;
  return (Object.keys(sources) as Source[]).filter(s=>signals[s].test(request));
}
export function permittedEffects(goal:string){
  return {save:/\b(?:save|keep|write down|store)\b.{0,35}\b(?:brief|summary|plan|note|it)\b/i.test(goal),
    remind:/(?:remind me|reminder for|yaad dila|याद दिला)/i.test(goal)&&signals.work.test(goal)};
}
export function goalCandidate(goal:string){
  if(goal.length>1800||/["“”]|\b(?:don['’]t|do not|not|without|except|unless|only|instead of|never|mat|nahi|skip|exclude|send|forward|reply|call|delete|install|move my|reschedule|cancel my)\b|नहीं|मत पढ़/i.test(goal))return false;
  if(/\b(?:messages|emails|mail|notifications|notes|files)\s+(?:from|about|matching|containing)\s/i.test(goal))return false;
  const planning=/plan|brief|prepare|organize|organise|get me ready|tayyar|taiyar|तैयार|योजना/i.test(goal);
  return (planning&&/(tomorrow|today|day ahead|my day|aaj|kal|आज|कल)/i.test(goal))||
    /(?:catch me up|help me (?:prioriti[sz]e|prepare|organize)|what (?:should|do) I need to (?:focus on|tackle)|get (?:me )?on top of|किस पर ध्यान|क्या करना चाहिए)/i.test(goal)||
    (explicitSources(goal).length>=2&&/\band\b|\bthen\b|,|\baur\b|और/i.test(goal)&&!/^make a .+ checklist with/i.test(goal));
}
export function assemble(goal:string,model:Source[],origin:string):Plan {
  const requested=explicitSources(goal);
  const effects=permittedEffects(goal);
  const day=/tomorrow|\bkal\b|कल/.test(goal.toLowerCase())?1:0;
  // The model can order explicitly requested sources. For an underspecified goal its
  // inferred sources are shown for permission before the first private read.
  const chosen=requested.length?[...model.filter(id=>requested.includes(id)),...requested]:model;
  return {sources:[...new Set(chosen.length?chosen:['agenda','work','reminders'] as Source[])],day,...effects,origin};
}
export function makeGoal(text:string,plan:Plan,now=Date.now()):Goal{
  const date=new Date(now);date.setHours(0,0,0,0);date.setDate(date.getDate()+plan.day);
  const nodes:Node[]=[];
  function add(tool:Operation,needs:Operation[]=[]){nodes.push({tool,needs,state:'queued',text:'',attempts:0});}
  plan.sources.forEach(id=>add(id));
  const slot=plan.sources.includes('agenda')&&/organi[sz]e|free time|preparation time|plan my (?:day|schedule)|find time/i.test(text);
  if(slot)add('slot',['agenda']);
  add('brief',slot?[...plan.sources,'slot']:plan.sources);
  if(plan.save)add('save',['brief']);
  if(plan.remind)add('remind',['work']);
  const draft=draftTarget(text);if(draft)add('draft',['brief']);
  return {id:now.toString(36)+'-'+Math.random().toString(36).slice(2,9),request:text,created:now,day:+date,origin:plan.origin,nodes,cancelled:false,reviewedPlan:explicitSources(text).length>0,draft};
}
export function stateOf(goal:Goal){
  if(goal.cancelled)return 'Cancelled';
  if(!goal.reviewedPlan)return 'Review proposed sources';
  if(goal.nodes.some(n=>n.state==='running'||n.state==='queued'))return 'In progress';
  if(goal.nodes.some(n=>n.state==='review'))return 'Waiting for reminder review';
  if(goal.nodes.some(n=>n.state==='blocked'))return 'Needs attention';
  return 'Completed';
}
