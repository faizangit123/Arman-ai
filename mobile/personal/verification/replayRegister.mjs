// Isolate one veto from the synthetic matched runs. This does not infer,
// approve a turn, send a command or copy raw wording to any output.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {pairs} from './pairedCases.mjs';
import {fragmented,languageMatches} from '../semanticReply.ts';

const root='D:/AV7-build/tmp/';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function readGate(base){
  const file=readFileSync(new URL('onDevice.ts',base),'utf8');
  const program=ts.createSourceFile('source.ts',file,ts.ScriptTarget.Latest,true);
  const functions=program.statements.filter(n=>ts.isFunctionDeclaration(n)&&
    ['dialogueIssue','weekdays'].includes(n.name?.text)).map(n=>n.getText(program));
  if(functions.length!==2)throw Error('Missing guard');
  return runInNewContext(ts.transpile(functions.join('\n')+'\ndialogueIssue;',{
    target:ts.ScriptTarget.ES2022}),{fragmented,languageMatches});
}
const prior=readGate(pathToFileURL(root+'arman-frozen-188f19c/onDevice.ts'));
const current=readGate(new URL('../onDevice.ts',import.meta.url));
for(const tag of ['four','2507','phi4mini']){
  const input=root+'int-engine/talk-decision-v3-outcome-raw58'+(tag==='four'?'':'-'+tag);
  const [model]=JSON.parse(readFileSync(input+'/direct-results.json','utf8'));
  if(model.model!==tag||model.error||model.source_sha256['pairedCases.mjs']!==sha(readFileSync(new URL('pairedCases.mjs',import.meta.url))))
    throw Error('Unmatched trial');
  const changes=[];
  for(const group of model.outputs.filter(g=>!g.sequence)){
    const fixture=pairs.find(f=>f.id===group.id);
    if(sha(JSON.stringify(fixture))!==group.snapshot)throw Error('Different snapshot');
    const row=group.dialogue.current[0];
    const raw=row.raw[0]?.trim();
    if(!raw||row.decodes?.find(d=>d.phase==='draft')?.truncated)continue;
    // Only the formality guard is tested here. Hold context and all
    // other functions fixed. Check that it really caused the first repair.
    const evaluate=fn=>fn(raw,fixture.lang,false,true,fixture.ask,fixture.prior.join('\n'));
    const before=evaluate(prior),after=evaluate(current);
    const actual=row.stages.find(s=>s.stage==='repair')?.reason;
    if(before&&before===actual&&before!==after)
      changes.push({id:group.id,guard:before.split('.')[0],stillBlocked:!!after});
  }
  console.log(JSON.stringify({tag,changes}));
}
