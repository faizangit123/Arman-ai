// Offline replay of exact, synthetic selector responses on identical histories.
// Never publish text, execute commands or infer new answers from this comparison.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {transfers} from './transferCases.mjs';

const directory='D:/AV7-build/tmp/';
const previous=pathToFileURL(directory+'arman-frozen-c37b121/');
const current=new URL('../',import.meta.url);
const sha=data=>createHash('sha256').update(data).digest('hex');
const [report]=JSON.parse(readFileSync(directory+'int-engine/talk-decision-v3-outcome-raw58-transfer65/direct-results.json'));
if(report.error||report.frozen!=='c37b121'||report.model!=='four'||
    report.source_sha256['transferCases.mjs']!==sha(readFileSync(new URL('transferCases.mjs',import.meta.url))))
  throw Error('Unexpected archived panel');
const source='conversationEvidence.ts';
if(sha(readFileSync(new URL(source,current)))!==report.source_sha256[source])
  throw Error('Changed candidate source');
const readers=await Promise.all([previous,current].map(folder=>import(new URL(source,folder))));
const days=t=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].flatMap((day,i)=>
  new RegExp('\\b'+day+'\\b','i').test(t)||t.includes(['रविवार','सोमवार','मंगलवार','बुधवार','गुरुवार','शुक्रवार','शनिवार'][i])?[i]:[]);
for(const sample of report.outputs){
  const fixture=transfers.find(t=>t.id===sample.id);
  if(!fixture||sample.snapshot!==sha(JSON.stringify(fixture)))throw Error('Mismatched history');
  if(!fixture.prior?.length)continue;
  const [a,b]=[sample.dialogue.frozen[0],sample.dialogue.current[0]];
  if(!a.binding||JSON.stringify(a.binding)!==JSON.stringify(b.binding))continue;
  const history=fixture.prior.map((body,i)=>({body,role:'user',at:50+i,validUntil:900050+i,listenerOnly:true,listenerScope:'fixture'}));
  const replay=readers.map(({listenerRecall})=>{
    const lookup=listenerRecall(history,fixture.ask,100,b.stages[0].reason==='recall'?'recall':undefined,days);
    if(!lookup)return {status:'missing'};
    const result=lookup.select(JSON.stringify(b.binding),days,100);
    return result?.event?{status:'bound',ids:result.event.clauses,slots:result.current.map(s=>s.subject)}:
      {status:result==='dialogue'?'dialogue':'unresolved'};
  });
  console.log(JSON.stringify({group:sample.id,prior:replay[0],current:replay[1]}));
}
