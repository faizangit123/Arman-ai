// Paired coordinator replay. Only synthetic inputs, no transport, audio,
// web grant, API key or releasable grade. Keep missed negatives visible.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {session} from './isolatedOnline.mjs';

const base='bd8178abc4268a444d603946bf31b649906b10b9';
function compile(path){
  const source=execFileSync('git',['show',base+':mobile/personal/'+path+'.ts'],
    {encoding:'utf8',windowsHide:true,cwd:fileURLToPath(new URL('..',import.meta.url))});
  return ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
}
const prior={free:compile('intelligence/freeOnline'),bridge:compile('intelligence/androidOnline'),
  review:compile('onDevice'),evidence:compile('intelligence/publicEvidence')};
const probes=[
  ['en','How many grams are in 8.25 kilograms?','8250 grams.','825 grams.'],
  ['en','Convert 65 cm into millimetres.','650 millimetres.','650 metres.'],
  ['en','What makes a compass needle move?','A magnetic field exerts torque on the needle.','The moon reflects sunlight.'],
  ['en','How does cooling affect the speed of gas particles?','Their average speed decreases.','Their average speed increases.'],
  ['hi','५ किलोमीटर में कितने मीटर हैं?','५००० मीटर होते हैं।','५०० मीटर होते हैं।'],
  ['hi','२ घंटे में कितने मिनट हैं?','१२० मिनट होते हैं।','२० मिनट होते हैं।'],
  ['hi','गुब्बारे को रगड़ने पर वह दीवार से क्यों चिपकता है?','घर्षण से गुब्बारे पर विद्युत आवेश आ जाता है।','पेड़ की जड़ें पानी सोखती हैं।'],
  ['mixed','9 minutes mein kitne seconds hain?','540 seconds hote hain.','450 seconds hote hain.'],
  ['mixed','32 millimetres ko centimetres mein badlo','3.2 centimetres hote hain.','32 centimetres hote hain.'],
  ['mixed','Cycle ke brake lagane se kya asar hota hai?','Friction se cycle ki speed kam hoti hai.','Friction se cycle ki speed badhti hai.'],
  ['mixed','Hills par chai ka paani jaldi kyun ubalta hai?','Air pressure kam hai, isliye boiling point bhi kam hai.','Mirrors se light reflect hoti hai.'],
];
let errors=0;
for(const [name,control] of [['198',prior],['working',undefined]]){
  const summary={};
  for(const [index,[lang,q,good,bad]] of probes.entries()){
    const group=summary[lang]??={pairs:0,retained:0,lost:[],passed:[],calls:0};
    group.pairs++;
    for(const answer of [good,bad]){
      const a=session(undefined,undefined,undefined,undefined,control);
      a.respond(id=>a.reply(id,answer));
      const result=await a.ask(q,lang);
      group.calls+=a.requests.length;
      if(a.requests.length!==1||result&&result.answer!==answer)throw Error('Unmatched trial');
      if(answer===good){
        if(result?.current())group.retained++;else group.lost.push(index);
      }else if(result?.current())group.passed.push(index);
    }
  }
  console.log(JSON.stringify({coordinator:name,source:'supplied, no model or research',summary}));
  if(!control)for(const g of Object.values(summary))errors+=g.lost.length+g.passed.length;
}
if(errors)process.exitCode=1;
