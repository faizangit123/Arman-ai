export const sources = {
  agenda:'Calendar and conflicts', alerts:'Important notification previews', whatsapp:'WhatsApp previews',
  mail:'Important unread email', work:'Unfinished work', reminders:'Scheduled reminders', notes:'Saved notes',
  files:'Imported preparation files',apps:'Launchable apps',preferences:'Personal preferences',contacts:'Matching contacts',
} as const;
export type Source=keyof typeof sources;
export type Operation=Source|'brief'|'save'|'remind'|'draft'|'slot'|'meetingAlerts'|'program';
export const labels:Record<Operation,string>={...sources,brief:'Prepare your briefing',save:'Save briefing to notes',remind:'Schedule work reminder',draft:'Prepare a message for review',slot:'Find preparation time',meetingAlerts:'Set reminders for calendar meetings',program:'Carry out requested steps'};
export type ToolQuery={source:Source;match:string};
export type Selection={tools:Source[];queries:ToolQuery[];operations:Operation[]};
export type Plan={sources:Source[];day:0|1;save:boolean;remind:boolean;origin:string;queries:ToolQuery[];slot:boolean};
export type Node={tool:Operation;needs:Operation[];state:'queued'|'running'|'done'|'blocked'|'review'|'skipped';text:string;attempts:number;retryAfter?:number;finished?:number};
export type GoalPerson={id:string;name:string;number:string};
export type Goal={id:string;number?:number;priority?:'normal'|'high';paused?:boolean;deadline?:number;revision?:number;request:string;created:number;day:number;origin:string;nodes:Node[];cancelled:boolean;at?:number;approved?:boolean;mailbox?:string;reviewedPlan:boolean;conflict?:boolean;slot?:number;queries?:ToolQuery[];people?:GoalPerson[];meetingAlerts?:import('./meetingAlerts').MeetingBatch;program?:import('./actionProgram').Program;draft?:{kind:'email'|'sms'|'whatsapp';recipient:string}};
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
export function draftTarget(text:string):Goal['draft']{
  const m=/\b(?:then |and )?(?:draft|prepare|compose) (?:an? )?(email|sms|text|whatsapp)(?: (?:summary|message|briefing|draft))? (?:for|to) ([^,;!?]{1,100}?)[.!?]*$/i.exec(text);
  if(!m||/\b(?:and|then)\b/i.test(m[2]))return;
  return {kind:/email/i.test(m[1])?'email':/whatsapp/i.test(m[1])?'whatsapp':'sms',recipient:m[2].trim()};
}
const own=(o:object,k:unknown)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
export function validSelection(raw:string,request:string):Selection|undefined {
  try{
    const obj=JSON.parse(raw);
    if(!Array.isArray(obj.calls)||obj.calls.length>14)return;
    const tools:Source[]=[],queries:ToolQuery[]=[],operations:Operation[]=[];
    for(const call of obj.calls){
      if(!call||!own(labels,call.tool)||typeof call.match!=='string')return;
      if(operations.includes(call.tool))continue;
      operations.push(call.tool);
      if(!own(sources,call.tool))continue;
      tools.push(call.tool);
      const match=call.match.trim();
      if(match&&match.length<=100&&request.toLocaleLowerCase().includes(match.toLocaleLowerCase()))queries.push({source:call.tool,match});
    }
    return {tools,queries,operations};
  }catch{return;}
}
const signals:Record<Source,RegExp>={
  agenda:/schedule|calendar|appointments?|meetings?|day ahead|दिनचर्या|शेड्यूल|कार्यक्रम/i,
  alerts:/important messages|notifications?|important updates|zaroori messages|ज़रूरी संदेश/i,
  whatsapp:/whats\s?app|व्हाट्सऐप/i,mail:/\b(?:gmail|outlook|e-?mails?|inbox|mailbox)\b|ईमेल/i,
  work:/unfinished|open items|open work|to-?dos?|checklists?|commitments?|outstanding|pending (?:work|tasks)|baaki|अधूरे|बाकी/i,
  reminders:/scheduled reminders|my reminders|upcoming reminders|mere reminders/i,notes:/my notes|saved notes|mere notes|मेरे नोट/i,
  files:/prep(?:aration)? files|imported (?:files|documents)|uploaded documents/i,apps:/installed apps|available apps/i,preferences:/preferences|my preferences|मेरी पसंद/i,
  contacts:/contacts?|address book|संपर्क/i,
};
export function requestedMatch(text:string,source:Source){
  const names:Partial<Record<Source,string>>={notes:'notes',files:'(?:files|documents)',contacts:'contacts?',work:'(?:tasks|items)',apps:'apps'};
  const term=names[source];if(!term)return;
  const result=new RegExp('\\b'+term+'\\s+(?:about|named|matching|containing|for)\\s+(.+?)(?=\\s+(?:and|then|aur)\\s+|[,;.!?]|$)','i').exec(text);
  return result?.[1].trim().slice(0,100);
}
export function explicitSources(goal:string){
  // A destination for an outgoing draft does not authorize reading the inbox.
  const request=draftTarget(goal)?goal.replace(/\b(?:draft|prepare|compose) (?:an? )?(?:email|sms|text|whatsapp)\b.+$/i,''):goal;
  return (Object.keys(sources) as Source[]).filter(s=>signals[s].test(request));
}
export function permittedEffects(goal:string){
  return {save:/\b(?:save|keep|write down|store)\b.{0,35}\b(?:brief(?:ing)?|summary|plan|notes?|it)\b/i.test(goal),
    remind:/(?:remind me|reminder for|yaad dila|याद दिला)/i.test(goal)&&signals.work.test(goal)};
}
export function goalCandidate(goal:string){
  if(goal.length>1800||/["“”]|\b(?:don['’]t|do not|not|without|except|unless|only|instead of|never|mat|nahi|skip|exclude|send|forward|reply|call|delete|install|move my|reschedule|cancel my)\b|नहीं|मत पढ़/i.test(goal))return false;
  if(/\b(?:messages|emails|mail|notifications)\s+(?:from|about|matching|containing)\s|\b(?:notes|files) from /i.test(goal))return false;
  const planning=/plan|brief|prepare|organize|organise|get me ready|tayyar|taiyar|तैयार|योजना/i.test(goal);
  return (planning&&/(tomorrow|today|day ahead|my day|aaj|kal|आज|कल)/i.test(goal))||
    (explicitSources(goal).length>0&&permittedEffects(goal).save)||
    /(?:catch me up|help me (?:prioriti[sz]e|prepare|organize)|what (?:should|do) I need to (?:focus on|tackle)|get (?:me )?on top of|किस पर ध्यान|क्या करना चाहिए)/i.test(goal)||
    (explicitSources(goal).length>=2&&/\band\b|\bthen\b|,|\baur\b|और/i.test(goal)&&!/^make a .+ checklist with/i.test(goal));
}
export function assemble(goal:string,model:Selection,origin:string):Plan {
  const requested=explicitSources(goal);
  const effects=permittedEffects(goal);
  const day=/tomorrow|\bkal\b|कल/.test(goal.toLowerCase())?1:0;
  // The model can order explicitly requested sources. For an underspecified goal its
  // inferred sources are shown for permission before the first private read.
  const chosen=requested.length?[...model.tools.filter(id=>requested.includes(id)),...requested]:model.tools;
  const reads=[...new Set(chosen.length?chosen:['agenda','work','reminders'] as Source[])];
  const queries=reads.flatMap(source=>{
    const match=requestedMatch(goal,source)??(source==='contacts'||/\b(?:named|matching|containing|about|related to)\b/i.test(goal)?model.queries.find(q=>q.source===source)?.match:undefined);
    return match&&['notes','files','contacts','apps','work'].includes(source)?[{source,match}]:[];
  });
  const slot=reads.includes('agenda')&&(model.operations.includes('slot')||/organi[sz]e|free time|preparation time|plan my (?:day|schedule)|find time/i.test(goal));
  return {sources:reads,queries,day,...effects,slot,origin};
}
export function makeGoal(text:string,plan:Plan,now=Date.now()):Goal{
  const date=new Date(now);date.setHours(0,0,0,0);date.setDate(date.getDate()+plan.day);
  const nodes:Node[]=[];
  function add(tool:Operation,needs:Operation[]=[]){nodes.push({tool,needs,state:'queued',text:'',attempts:0});}
  plan.sources.forEach(id=>add(id));
  const slot=plan.slot;
  if(slot)add('slot',['agenda']);
  add('brief',slot?[...plan.sources,'slot']:plan.sources);
  if(plan.save)add('save',['brief']);
  if(plan.remind)add('remind',['work']);
  const draft=draftTarget(text);if(draft)add('draft',['brief']);
  return {id:now.toString(36)+'-'+Math.random().toString(36).slice(2,9),request:text,created:now,day:+date,origin:plan.origin,nodes,cancelled:false,reviewedPlan:explicitSources(text).length>0,draft,queries:plan.queries};
}
export function taskOnHold(goal:Goal,now=Date.now()){
  return !!goal.paused||goal.deadline!==undefined&&now>=goal.deadline&&
    goal.nodes.some(n=>n.state!=='done'&&n.state!=='skipped');
}
export function hasStepResult(node:Node){
  // The work query deliberately returns an empty string for zero open items.
  return node.state==='done'&&typeof node.text==='string'&&
    (!!node.text.trim()||(node.tool==='work'&&node.attempts>0&&!!node.finished));
}
export function stateOf(goal:Goal){
  if(goal.cancelled)return 'Cancelled';
  if(taskOnHold(goal))return goal.paused?'Paused':'Time limit reached';
  if(!goal.reviewedPlan)return 'Review proposed sources';
  if(goal.nodes.some(n=>n.state==='running'||n.state==='queued'))return 'In progress';
  if(goal.nodes.some(n=>n.state==='review'))return 'Waiting for reminder review';
  if(!goal.nodes.some(hasStepResult)||goal.nodes.some(n=>n.state==='done'&&!hasStepResult(n)))return 'Needs attention';
  if(goal.meetingAlerts?.rows.some(r=>r.status==='unavailable')&&!goal.nodes.some(n=>n.state==='blocked'))return 'Completed with omissions';
  if(goal.nodes.some(n=>n.state==='blocked'))return 'Needs attention';
  if(goal.program?.delivery?.state==='review')return 'Waiting for recipient review';
  if(goal.program?.delivery?.state==='attempting'||goal.program?.delivery?.state==='uncertain')return 'Check communication outcome';
  if(goal.program?.delivery?.state==='cancelled')return 'Cancelled';
  return goal.nodes.some(n=>n.state==='skipped'&&n.text.startsWith('Omitted'))?'Completed with omissions':'Completed';
}
export function canNarrow(g:Goal){
  return g.reviewedPlan&&!g.cancelled&&!taskOnHold(g)&&g.nodes.some(n=>n.tool in sources&&n.state==='blocked')&&g.nodes.some(n=>n.tool in sources&&n.state==='done');
}
/** Rebuild dependent work from observed results, keeping submitted actions final. */
export function narrowPlan(g:Goal){
  if(!canNarrow(g))throw Error('There must be a verified source and an unavailable source to narrow this plan.');
  const omitted=new Set<Operation>();
  for(const n of g.nodes){
    if((n.tool in sources&&n.state==='blocked')||(n.tool!=='brief'&&n.needs.some(id=>omitted.has(id)))){
      if(n.state==='done')continue;
      n.state='skipped';n.text='Omitted from the revised plan. '+n.text;delete n.retryAfter;omitted.add(n.tool);
    }else if(n.tool==='brief'||n.state==='blocked'&&n.needs.length){
      n.state='queued';n.text='';
    }
  }
}
