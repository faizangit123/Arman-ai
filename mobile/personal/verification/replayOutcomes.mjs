// Regrade archived synthetic drafts only. No model calls, native adapters
// or substitutions for missing drafts. A replay is never a fresh score.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {probeOutcomes} from './probeOutcomes.mjs';
import {checkedReply} from '../semanticReply.ts';

const path=join(process.env.TEMP,'int-engine','talk-decision-v3-outcome-roles','direct-results.json');
const [{outputs}]=JSON.parse(readFileSync(path,'utf8'));
if(outputs.length!==18)throw Error('Incomplete archive');
const rows=await probeOutcomes(outputs,async(lang,fact,_,index)=>{
  const saved=outputs[index];
  if(lang!==saved.selected||saved.expected!==saved.actual||saved.generation.observation.kind!==fact.kind)
    throw Error('Different observation or register');
  const draft=saved.generation.timely&&saved.generation.text;
  return {text:draft?checkedReply(fact,draft,Date.now(),lang):undefined};
});
for(const group of new Set(rows.map(r=>r.series))){
  const data=rows.filter(r=>r.series===group);
  console.log(group,data.length,'outcome',data.filter(r=>r.matches).length,'approved',data.filter(r=>r.accepted).length,
    'errors',data.filter(r=>r.error).length,'delegations',data.reduce((n,r)=>n+r.delegations,0));
}
if(rows.some(r=>r.error||r.delegations||!r.matches))process.exitCode=1;
