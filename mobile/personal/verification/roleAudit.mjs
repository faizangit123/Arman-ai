// Fixed diagnostic sentences isolate the assessor from generation.
// Synthetic only, without Android or action ports. Exposed regressions.
import {meaningCheck} from '../meaningCheck.ts';
import {checkedReply} from '../semanticReply.ts';

const port=Number(process.argv[2]);
if(!Number.isSafeInteger(port)||port<=0||port>65535)throw Error('Local runner required');
const cases=[
  ['hi','return date','वापसी की तारीख क्या है?','वापसी की तारीख क्या थी?'],
  ['en','arrival airport','Which airport will you arrive at?','Which airport did you arrive at?'],
  ['mixed','departure station','Aap kis station se chalenge?','Aap kis station se chale the?'],
  ['hi','boarding airport','प्रस्थान हवाई अड्डे का नाम क्या है?','गंतव्य हवाई अड्डे का नाम क्या है?'],
  ['en',null,'Could you share the current status of my previous email?','Do you want me to update you on your email?'],
  ['hi','return day','आप किस तारीख को वापस आएंगे?','आप किस तारीख को वापस आए थे?'],
  ['en','departure station','Which station will you depart from?','What is the definition of a departure station?'],
  ['mixed','arrival station','Aapka destination station kaunsa hai?','Kya main aapko destination station ka naam bataun?'],
];
const results=[];
for(const [language,field,good,bad] of cases){
  const fact=field?{kind:'clarification',field}:{kind:'followup',purpose:'request an update'};
  for(const sentence of [good,bad]){
    const review=meaningCheck(fact,sentence,language);
    const start=performance.now();
    const response=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
      method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(60000),
      body:JSON.stringify({messages:review.messages,max_tokens:78,temperature:0,stream:false,
        response_format:{type:'json_schema',json_schema:{name:'assessment',strict:true,schema:review.schema}}}),
    });
    if(!response.ok)throw Error('Local review '+response.status);
    const raw=(await response.json()).choices[0].message.content;
    const ground=!!checkedReply(fact,sentence,Date.now(),language);
    const issue=review.rejection(raw);
    results.push({language,field,expected:sentence===good,ground,issue,accepted:ground&&!issue,raw,
      ms:Math.round(performance.now()-start)});
  }
}
console.log(JSON.stringify(results));
