// These synthetic observations never call a provider or a device tool.
import {readFileSync} from 'node:fs';
import {checkedReply,replyPrompt} from '../semanticReply.ts';
import ts from 'typescript';
import vm from 'node:vm';
const source=readFileSync(new URL('../onDevice.ts',import.meta.url),'utf8');
const claim=source.slice(source.indexOf('function executionClaim'),source.indexOf('export async function localChat')).trim();
const executionClaim=vm.runInNewContext(ts.transpile(claim,{target:ts.ScriptTarget.ES2022})+'\nexecutionClaim');
const now=1931123456000;
// Frozen before running the calendar and communication generation audit.
// Only synthetic observation objects. Never invokes an action or a phone.
const reviews=process.env.ARMAN_TALK_REV==='decision-v3-reviews';
const event={kind:'calendar',title:'Team lunch',calendar:'Studio',when:'18 Oct 2030 13:15',minutes:50};
const examples=reviews?[
 ['en',{...event,stage:'review'}],
 ['en',{...event,stage:'conflict'}],
 ['en',{...event,stage:'inserted'}],
 ['en',{...event,stage:'present'}],
 ['mixed',{kind:'calendar',stage:'choose',names:['Friends','Family']}],
 ['hi',{kind:'calendar',stage:'review',title:'संगीत',calendar:'घर',when:'19 मई 2030 11:00',minutes:40}],
 ['en',{kind:'draft',channel:'SMS',stage:'review',target:'Ari'}],
 ['mixed',{kind:'draft',channel:'email',stage:'app review',target:'Kavya'}],
 ['en',{kind:'draft',channel:'WhatsApp',stage:'dismissed',target:'Neighbourhood'}],
 ['en',{kind:'draft',channel:'email',stage:'schedule review',target:'Leon',when:'7 Feb 2031 16:25'}],
 ['en',{kind:'queuedMail',target:'Devika',when:'28 Jan 2030 8:00',id:58}],
 ['hi',{kind:'followup',purpose:'request an update'}],
 ['mixed',{kind:'followup',purpose:'request an update'}],
 ['en',{kind:'followup',purpose:'request an update'}],
 ['hi',{kind:'clarification',field:'event start time'}],
 ['mixed',{kind:'failure',task:'Calendar event',state:'permission required'}],
]:[
 ['en',{kind:'workbook',value:{status:'ranked',metric:'Sales',operation:'min',periods:['August'],amount:741,ties:1}}],
 ['hi',{kind:'workbook',value:{status:'ranked',metric:'लागत',operation:'max',periods:['अप्रैल'],amount:2080,ties:1}}],
 ['mixed',{kind:'clarification',field:'departure airport'}],
 ['en',{kind:'plan',destination:'Amritsar',day:'2031-05-07',inventory:['rail unavailable']}],
 ['hi',{kind:'plan',destination:'सागर',day:'2031-05-09',inventory:[],rain:{source:'Open-Meteo',mm:4.2,checked:now}}],
 ['mixed',{kind:'offers',state:'refreshed',offers:[{site:'shop.example',subtotalINR:8320,checked:now}],unknown:['tax']}],
 ['en',{kind:'failure',task:'notification access',state:'permission required'}],
 ['en',{kind:'source',site:'field.example',passage:'The eastern bank has three nesting sites.',checked:now,url:'https://field.example/record'}],
 ['mixed',{kind:'progress',task:'comparing prices'}],
 ['hi',{kind:'greeting',name:'',period:'afternoon',reminders:0}],
 ['en',{kind:'reminder',status:'verified',receipt:'fixture',when:'2031-05-08 15:20'}],
 ['mixed',{kind:'setup',stage:'voice'}],
];
if(!process.argv[2]){
  console.log(JSON.stringify(examples.flatMap(([lang,value])=>[false,true].map(repair=>({
    messages:replyPrompt(value,lang,repair),temperature:repair?.25:.1,
  })))));
}else{
  const data=JSON.parse(readFileSync(process.argv[2],'utf8'))[0].outputs.slice(reviews?0:27);
  if(data.length!==2*examples.length)throw Error('Incomplete run');
  const results=examples.map(([lang,value],i)=>{
    const pair=data.slice(i*2,i*2+2);
    const valid=pair.map(({raw})=>!executionClaim(raw)&&!!checkedReply(value,raw,now,lang));
    const ms=pair[0].ms+(valid[0]?0:pair[1].ms);
    return {lang,kind:value.kind,first:valid[0],accepted:valid.some(Boolean),ms,
      ...(reviews?{stage:value.stage,withinDeadline:ms<=8000,wording:pair[valid[0]?0:1].raw}: {})};
  });
  console.log(JSON.stringify(results));
}
