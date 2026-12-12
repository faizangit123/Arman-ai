import type {DeviceCall} from './deviceCall';
import type {Handoff} from './communication';
import {communicationRequest} from './communication';
import {deviceIntent} from './deviceIntent';
import {type Source} from './goalPlan';

type Input={from:number}|{literal:string};
export type Instruction=
  |{tool:'read';source:Source;match:string;tomorrow:boolean}
  |{tool:'note';input:Input}
  |{tool:'open';kind:'maps'|'store'|'app'|'youtube'|'web'|'calendar'|'mail'|'inbox';target:string}
  |{tool:'review';request:Handoff;input:Input};
export type ProgramStep={instruction:Instruction;label:string;state:'waiting'|'running'|'done'|'failed';result?:string;output?:string};
export type Program={steps:ProgramStep[];model:boolean;delivery?:{state:'review'|'attempting'|'recorded'|'uncertain'|'cancelled';detail:string}};

export function clauses(text:string){
  if(text.length>1200||/["“”]|\b(?:if|unless|except|never|don['’]t|do not|mat|nahi)\b/i.test(text))return;
  const parts=text.split(/(?:\s*,?\s+and then\s+|\s*,?\s+then\s+|\s*,?\s+(?:aur )?phir\s+|\s*;\s*)/i).map(v=>v.trim().replace(/[,.!?]+$/,''));
  if(parts.length>=2&&parts.length<=6&&parts.every(Boolean))return parts;
}
const reference=/^(?:it|that|this|(?:the |that |this )?(?:result|summary|note|briefing|schedule))$/i;
function useText(value:string,index:number):Input{
  if(reference.test(value)&&index>0)return {from:index-1};
  return {literal:value};
}
function instruction(text:string,index:number):Instruction|undefined{
  const read=/^(?:read|check|show|summari[sz]e|look (?:up|at)|find|list)\s+(?:(?:my|the|me|today.s|tomorrow.s)\s+)*(calendar|schedule|meetings|reminders|notes|contacts?|address book|gmail|outlook|inbox|unread emails|whatsapp (?:messages|previews))(?:\s+(?:for )?(today|tomorrow)|\s+(?:named|matching|about|for) (.{1,100}))?$/i.exec(text);
  if(read){
    const name=read[1].toLowerCase(),source:Source=/calendar|schedule|meetings/.test(name)?'agenda':/contact|address/.test(name)?'contacts':/whatsapp/.test(name)?'whatsapp':/gmail|outlook|inbox|email/.test(name)?'mail':name==='notes'?'notes':'reminders';
    if((source==='contacts'&&!read[3])||(read[3]&&!['contacts','notes'].includes(source)))return;
    return {tool:'read',source,match:read[3]??'',tomorrow:/tomorrow/i.test(text)};
  }
  const note=/^(?:remember|(?:make|write|save|take) a note (?:that|saying)|note down)\s+(.+)$/i.exec(text);
  if(note)return {tool:'note',input:useText(note[1],index)};
  const save=/^(?:save|keep|store|write down)\s+(.+?)(?: (?:as a note|in (?:my )?notes|to (?:my )?notes))?$/i.exec(text);
  if(index>0&&save&&reference.test(save[1]))return {tool:'note',input:{from:index-1}};
  const share=/^(email|text|sms|whatsapp)\s+(it|that|this|(?:that|this|the) (?:result|summary|note|schedule))\s+to\s+(.+)$/i.exec(text);
  if(index>0&&share)return {tool:'review',request:{kind:/email/i.test(share[1])?'email':/whatsapp/i.test(share[1])?'whatsapp':'sms',recipient:share[3],body:''},input:{from:index-1}};
  const outgoing=communicationRequest(text);
  if(outgoing)return {tool:'review',request:outgoing.kind==='dial'?{...outgoing,kind:'call',draftOnly:true}:outgoing,input:useText(outgoing.body,index)};
  const action=deviceIntent(text);
  if(action&&action.kind!=='unsupported'&&action.kind!=='news'&&action.kind!=='scheduleWorkbook')
    return {tool:'open',kind:action.kind,target:action.value};
}
function modelInstruction(call:DeviceCall):Instruction{
  if(call.kind==='note')return {tool:'note',input:{literal:call.target}};
  if(call.kind==='app'||call.kind==='maps'||call.kind==='store')return {tool:'open',kind:call.kind,target:call.target};
  return {tool:'review',request:{kind:call.kind,recipient:call.target,body:call.body},input:{literal:call.body}};
}
export function usesActionProgram(parts:string[]){
  return parts.every((part,i)=>!!instruction(part,i))||parts.some((part,i)=>i>0&&['open','review'].includes(instruction(part,i)?.tool??''));
}
export async function compileProgram(parts:string[],interpret:(request:string)=>Promise<DeviceCall|undefined>):Promise<Program>{
  const steps:ProgramStep[]=[];
  let model=false;
  for(const [index,text] of parts.entries()){
    let op=instruction(text,index);
    if(!op){const call=await interpret(text);if(call){op=modelInstruction(call);model=true;}}
    if(!op)throw Error('I could not identify step '+(index+1)+' (“'+text+'”). No steps were started.');
    if(index<parts.length-1&&(op.tool==='open'||op.tool==='review'))throw Error('Put the app handoff or communication last so you can continue there. No steps were started.');
    steps.push({instruction:op,label:text,state:'waiting'});
  }
  return {steps,model};
}
export function inputText(input:Input,steps:ProgramStep[]){
  if('literal' in input)return input.literal;
  const source=steps[input.from];
  if(source?.state!=='done'||!source.output)throw Error('The earlier step has no verified content.');
  return source.output;
}
export function describeInstruction(op:Instruction){
  const describe=(i:Input)=>'literal' in i?i.literal:'verified content from step '+(i.from+1);
  switch(op.tool){
    case 'read':return 'Read '+op.source+(op.match?' matching '+op.match:'')+(op.source==='agenda'?(op.tomorrow?' tomorrow':' today'):'');
    case 'note':return 'Save to phone notes · '+describe(op.input);
    case 'open':return 'Open '+op.kind+(op.target?' · '+op.target:'');
    case 'review':return 'Review '+op.request.kind+' to '+op.request.recipient+(op.request.body||'from' in op.input?' · '+describe(op.input):'');
  }
}
