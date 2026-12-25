import {noteArgument,groundedCall} from './deviceCall.ts';
import type {DeviceCall} from './deviceCall';
import type {Handoff} from './communication';
import {communicationRequest} from './communication';
import {deviceIntent} from './deviceIntent';
import {type Source} from './goalPlan';

type Input={from:number}|{literal:string}|{collect:number[]};
export type Instruction=
  |{tool:'read';source:Source;match:string;tomorrow:boolean}
  |{tool:'note';input:Input}
  |{tool:'open';kind:'maps'|'store'|'app'|'youtube'|'web'|'calendar'|'mail'|'inbox';target:string}
  |{tool:'review';request:Handoff;input:Input};
export type ProgramStep={instruction:Instruction;label:string;state:'waiting'|'running'|'done'|'failed';result?:string;output?:string};
export type Program={steps:ProgramStep[];model:boolean;delivery?:{state:'review'|'attempting'|'recorded'|'uncertain'|'cancelled';detail:string}};

/** Only split at explicit action boundaries. Dictated message text stays opaque. */
function expandReads(part:string){
  const read=/^(?:check|read|show|look at|pull up|list|summari[sz]e)\s+/i.exec(part);
  if(!read)return [part];
  const split=part.split(/\s*,?\s+(?:and|aur|plus|और)\s+|,\s*(?=(?:check|save|keep|open|text|email|whatsapp)\b)/i);
  if(split.length===1)return [part];
  const mapped=split.map((chunk,i)=>i&&!instruction(chunk,i)?read[0]+chunk:chunk);
  // A topic like "notes about research and planning" is one lookup.
  if(!mapped.every((chunk,i)=>instruction(chunk,i)))return [part];
  return mapped;
}
export function clauses(text:string){
  if(text.length>1200||/["“”]|\b(?:if|unless|except|never|don['’]t|do not|mat|nahi)\b/i.test(text))return;
  const parts=text.split(/(?:\s*,?\s+and then\s+|\s*,?\s+then\s+|\s*,?\s+(?:aur )?phir\s+|\s*;\s*)/i).map(v=>v.trim().replace(/[,.!?]+$/,'').replace(/^(?:(?:please|can you|could you|would you|kindly)\s+)+/i,'')).flatMap(expandReads);
  if(parts.every((p,i)=>instruction(p,i)?.tool==='read')&&!/then|phir|;/i.test(text))return;
  if(parts.length>=2&&parts.length<=6&&parts.every(Boolean))return parts;
}
const reference=/^(?:it|that|this|(?:the |that |this )?(?:result|summary|note|briefing|schedule))$/i;
function useText(value:string,index:number):Input{
  if(reference.test(value)&&index>0)return {from:index-1};
  return {literal:value};
}
function instruction(text:string,index:number):Instruction|undefined{
  const group=/^(?:(?:save|keep|store|combine|write down) (?:both|these|them|everything|all (?:of )?(?:them|that)|the results)(?: (?:together |in |as |into |to |a |one |my )*notes?)?|(text|email|sms|whatsapp) (?:both|them|the results) to (.{1,100}))$/i.exec(text);
  if(group&&index>=2){
    const input={collect:Array.from({length:index},(_,i)=>i)};
    if(!group[1])return {tool:'note',input};
    return {tool:'review',input,request:{kind:/email/i.test(group[1])?'email':/whatsapp/i.test(group[1])?'whatsapp':'sms',recipient:group[2],body:''}};
  }
  const read=/^(?:read|check|show|pull up|summari[sz]e|look (?:up|at)|find|list)\s+(?:(?:my|the|me|today.s|tomorrow.s)\s+)*(calendar|schedule|meetings|reminders|notes|contacts?|address book|unfinished work|pending tasks|important messages|notifications|imported files|gmail|outlook|inbox|unread emails|whatsapp (?:messages|previews))(?:\s+(?:for )?(today|tomorrow)|\s+(?:named|matching|about|for) (.{1,100}))?$/i.exec(text);
  if(read){
    const name=read[1].toLowerCase(),source:Source=/calendar|schedule|meetings/.test(name)?'agenda':/pending|unfinished/.test(name)?'work':/important messages|notifications/.test(name)?'alerts':name==='imported files'?'files':/contact|address/.test(name)?'contacts':/whatsapp/.test(name)?'whatsapp':/gmail|outlook|inbox|email/.test(name)?'mail':name==='notes'?'notes':'reminders';
    if((source==='contacts'&&!read[3])||(read[3]&&!['contacts','notes'].includes(source)))return;
    return {tool:'read',source,match:read[3]??'',tomorrow:/tomorrow/i.test(text)};
  }
  const note=noteArgument(text);
  if(note)return {tool:'note',input:useText(note,index)};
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
    if(!op){const call=await interpret(text);if(call){
      const verified=groundedCall(JSON.stringify({tool:call.kind,target:call.target,body:call.body}),text);
      if(verified){op=modelInstruction(verified);model=true;}
    }}
    if(!op)throw Error('I could not identify step '+(index+1)+' (“'+text+'”). No steps were started.');
    if((op.tool==='note'||op.tool==='review')&&'collect' in op.input&&steps.some(s=>s.instruction.tool!=='read'))
      throw Error('I can combine read results before saving or sharing. Which sources should I include?');
    if(index<parts.length-1&&(op.tool==='open'||op.tool==='review'))throw Error('Put the app handoff or communication last so you can continue there. No steps were started.');
    steps.push({instruction:op,label:text,state:'waiting'});
  }
  return {steps,model};
}
export function inputText(input:Input,steps:ProgramStep[]){
  if('literal' in input)return input.literal;
  if('collect' in input){
    return input.collect.map(i=>{
      const step=steps[i];
      if(step?.state!=='done'||step.instruction.tool!=='read'||!step.result)throw Error('I need the result of step '+(i+1)+' before combining these sources.');
      return step.label+'\n'+(step.output||step.result);
    }).join('\n\n');
  }
  const source=steps[input.from];
  if(source?.state!=='done'||!source.output)throw Error('The earlier step has no verified content.');
  return source.output;
}
export function describeInstruction(op:Instruction){
  const describe=(i:Input)=>'literal' in i?i.literal:'collect' in i?'combined results from steps '+i.collect.map(x=>x+1).join(', '):'verified content from step '+(i.from+1);
  switch(op.tool){
    case 'read':return 'Read '+op.source+(op.match?' matching '+op.match:'')+(op.source==='agenda'?(op.tomorrow?' tomorrow':' today'):'');
    case 'note':return 'Save to phone notes · '+describe(op.input);
    case 'open':return 'Open '+op.kind+(op.target?' · '+op.target:'');
    case 'review':return 'Review '+op.request.kind+' to '+op.request.recipient+(op.request.body||'from' in op.input||'collect' in op.input?' · '+describe(op.input):'');
  }
}

/** Resolve a reference against the reviewed snapshot, never against the
 * current inbox/calendar. Only source output can become a new draft. */
export function programReference(request:string,program:Program){
  const target=/^(?:please )?(read|repeat|save|remember|email|whatsapp|sms|text|suno|padho|batao)\s+(?:me\s+)?(?:the\s+)?(?:(first|second|third|fourth|fifth|sixth|last|pehla|dusra|teesra|pichla)\s+(?:result|step|one|answer)|(?:step|result)\s+([1-6])|(?:that|it|this|these results|both results))(?:\s+as a note|\s+to (.{1,120}?))?[.!?]*$/i.exec(request.trim());
  if(!target)return;
  const verb=target[1].toLowerCase();
  const recipient=target[4]?.trim();
  const share=['text','sms','email','whatsapp'].includes(verb);
  if(share!==!!recipient||recipient&&/\b(?:and|except|but|unless)\b/i.test(recipient))return;
  const available=program.steps.filter(s=>s.state==='done'&&s.output&&['read','note'].includes(s.instruction.tool));
  const ordinal=['first','second','third','fourth','fifth','sixth'].indexOf(target[2]?.toLowerCase());
  const hindi=['pehla','dusra','teesra'].indexOf(target[2]?.toLowerCase());
  const index=target[3]?Number(target[3])-1:Math.max(ordinal,hindi);
  const group=/\b(?:both|these) results\b/i.test(request);
  const step=index<0?available[available.length-1]:program.steps[index];
  const reads=available.filter(s=>s.instruction.tool==='read');
  if(group&&(reads.length<2||reads.length!==program.steps.filter(s=>s.instruction.tool==='read').length))return {issue:'I need all the requested results first. Resume the missing steps or choose one result.'} as const;
  if(!step||!available.includes(step))return {issue:'That step has no verified content. Choose a completed lookup or note.'} as const;
  const text=group?reads.map(s=>s.label+'\n'+s.output).join('\n\n'):step.output!;
  if(share&&recipient){
    const kind=verb==='email'?'email':verb==='whatsapp'?'whatsapp':'sms';
    return {draft:{kind,recipient,body:text}} as const;
  }
  return {text,save:verb==='remember'||verb==='save'} as const;
}
