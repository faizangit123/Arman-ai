// A decision proposes slots, never an Android permission or an effect.
export const tools={
  agenda:{permission:'calendar',privacy:'local',effect:'read',timeout:7000,receipt:'calendar occurrence'},
  forecast:{permission:'public city',privacy:'city and local date',effect:'read',timeout:15000,receipt:'dated forecast'},
  rail:{permission:'inventory provider',privacy:'reviewed route',effect:'read',timeout:8000,receipt:'available rail fare'},
  flight:{permission:'inventory provider',privacy:'reviewed route',effect:'read',timeout:8000,receipt:'available flight fare'},
  umbrella:{permission:'notifications',privacy:'local',effect:'schedule',timeout:12000,receipt:'Android scheduled notification'},
} as const;
export type Tool=keyof typeof tools;
export type Selection={outcome?:import('./meaning').Outcome;evidence?:string;city:string;from:string;day:'today'|'tomorrow'|'keep';tools:Tool[];language:'en'|'hi'|'mixed'};
export const planSchema={
  type:'object',additionalProperties:false,
  required:['outcome','evidence','city','from','day','tools','language'],
  properties:{
    outcome:{type:'string',enum:['dialogue','exposure','forecast','itinerary','arrival','withdraw']},
    evidence:{type:'string'},city:{type:'string'},from:{type:'string'},day:{type:'string',enum:['today','tomorrow','keep']},
    tools:{type:'array',items:{type:'string',enum:Object.keys(tools)},maxItems:5},
    language:{type:'string',enum:['en','hi','mixed']},
  },
};
export const planningInstruction='Return JSON. Infer the intended outcome before tools. Dialogue includes quotations, explanations and unrelated topics. Exposure is practical protection from outdoor conditions. Forecast reads precipitation by city and day. Itinerary compares rail or flight. Arrival uses permitted agenda end time and travel. Withdraw cancels a pending step. Copy a short exact supporting phrase as evidence. Copy only clearly stated destination city and departure from current words, else empty strings. Resolve corrections. Use keep for inherited dates. Infer only necessary authorized reads. Honor negatives. Never schedule unless explicitly requested. /no_think';
export function planningPrompt(request:string,active:Tool[]=[]){
  const registry=Object.entries(tools).map(([key,t])=>key+' '+t.effect+' '+t.receipt+' requires '+t.permission).join('; ');
  return registry+'\nContext tools: '+active.join(', ')+'. Current user request: '+request;
}
export function parseSelection(raw:string):Selection|undefined{
  try{
    const p=JSON.parse(raw);
    if(!p||p.outcome!==undefined&&!planSchema.properties.outcome.enum.includes(p.outcome)||
      p.evidence!==undefined&&(typeof p.evidence!=='string'||p.evidence.length>180)||typeof p.city!=='string'||typeof p.from!=='string'||!Array.isArray(p.tools)||p.tools.length>5||
      !['today','tomorrow','keep'].includes(p.day)||!['en','hi','mixed'].includes(p.language)||
      Object.keys(p).some(k=>!planSchema.required.includes(k))||
      p.tools.some((k:unknown)=>typeof k!=='string'||!Object.prototype.hasOwnProperty.call(tools,k)))return;
    return {...p,tools:[...new Set(p.tools)]};
  }catch{return;}
}
