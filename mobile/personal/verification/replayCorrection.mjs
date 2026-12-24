// Isolate the lexical correction veto on the same synthetic first draft.
// No inference, no real account and no rewriting of the user's words.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {pairs} from './pairedCases.mjs';
import ts from 'typescript';

const tag=process.argv[2];
if(!['four','2507','phi4mini'].includes(tag))throw Error('Synthetic run required');
const root='D:/AV7-build/tmp/';
const output=join(root,'int-engine/talk-decision-v3-outcome-raw58'+(tag==='four'?'':'-'+tag));
const [report]=JSON.parse(readFileSync(join(output,'direct-results.json'),'utf8'));
if(report.error||report.model!==tag)throw Error('Unavailable trial');
async function load(base,current){
  const source=readFileSync(new URL('onDevice.ts',base));
  if(current){
    // A later production writer must not silently replace the measured
    // guard. An archived copy is eligible only at the recorded digests.
    for(const filename of ['onDevice.ts','conversationEvidence.ts','deviceCall.ts','meaning.ts']){
      const digest=createHash('sha256').update(readFileSync(new URL(filename,base))).digest('hex');
      if(digest!==report.source_sha256[filename])throw Error('Different correction guard');
    }
  }
  const {correctionScope}=await import(new URL('conversationEvidence.ts',base));
  const text=source.toString('utf8');
  const a=text.indexOf(current?'        const polarity=corrections?.prose':'        if(corrections&&(/');
  const b=text.indexOf('        if(askingAdvice&&!facts&&',a);
  if(a<0||b<=a)throw Error('No matching veto');
  const body='(function(draft,corrections,facts){let issue;do{'+text.slice(a,b)+'}while(false);return Boolean(issue);})';
  const veto=runInNewContext(ts.transpile(body,{target:ts.ScriptTarget.ES2022}),{});
  return (fixture,draft,bound)=>{
    const time=Date.now(),history=fixture.prior.map((body,i)=>({role:'user',body,at:time+i,
      validUntil:time+i+900000,listenerScope:'synthetic',listenerOnly:true}));
    const scope=correctionScope(history,fixture.ask,time+history.length);
    return veto(draft.trim(),scope,bound);
  };
}
const before=await load(pathToFileURL(join(root,'arman-frozen-188f19c/onDevice.ts')),false);
const measured=process.argv.includes('--archive')?
  pathToFileURL(join(root,'arman-veto-58/onDevice.ts')):new URL('../onDevice.ts',import.meta.url);
const after=await load(measured,true);
const results=[];
for(const sample of report.outputs.filter(s=>!s.sequence)){
  const fixture=pairs.find(p=>p.id===sample.id);
  if(createHash('sha256').update(JSON.stringify(fixture)).digest('hex')!==sample.snapshot)throw Error('Different input');
  for(const mode of ['current','frozen','plannerOff']){
    const [turn]=sample.dialogue[mode];
    const draft=turn.raw[0];
    if(!draft)continue;
    const bound=!!turn.stages?.some(s=>s.stage==='evidence'&&s.reason==='recall');
    const incomplete=turn.decodes?.find(d=>d.phase==='draft')?.truncated;
    results.push({fixture:fixture.id,mode,bound,incomplete,before:before(fixture,draft,bound),after:after(fixture,draft,bound)});
  }
}
console.log(JSON.stringify(results));
