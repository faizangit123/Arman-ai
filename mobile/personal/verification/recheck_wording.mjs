// Local, synthetic meaningAudit logs only. Never invoke a model or a tool.
// Count whether an archived accepted draft survives the current gates. The
// prior assessment is evidence of that draft alone, not a new model judgment.
import {readFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {checkedReply,languageMatches} from '../semanticReply.ts';
import {meaningCheck} from '../meaningCheck.ts';

const digest=createHash('sha256');
const sources=['onDevice.ts','semanticReply.ts','meaningCheck.ts'].map(name=>{
  const text=readFileSync(new URL('../'+name,import.meta.url),'utf8');
  digest.update(text);
  return text;
});
const revision=digest.digest('hex').slice(0,16);
// Only compile the trusted claim validator from the checkout. Archived
// records stay inert and can never select a path or supply program source.
const tree=ts.createSourceFile('onDevice.ts',sources[0],ts.ScriptTarget.ES2022,true);
const methods=tree.statements.filter(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='executionClaim');
if(methods.length!==1)throw Error('Missing claim validator');
const claim=runInNewContext(ts.transpile(methods[0].getText(tree),{target:ts.ScriptTarget.ES2022})+'\nexecutionClaim');
const registers=['en','hi','mixed'];
const known=new Set(['clarification','followup','reminderReview','workbook','summaryCount','failure','search','status']);
function valid(value){if(!value)throw Error('Invalid synthetic wording record');}

export function review(row){
  const {language,observation,requests,text,timely,elapsed}=row;
  valid(registers.includes(language)&&known.has(observation.kind)&&!row.disabled&&
    Number.isSafeInteger(elapsed)&&elapsed>=0&&timely===(elapsed<=8000)&&Array.isArray(requests));
  let draft,assessment,count=0;
  for(const step of requests){
    valid(typeof step.text==='string'&&step.text.length<4096);
    if(step.kind==='draft'){
      valid(++count<=2);
      draft=step.text.trim();
      assessment=undefined;
    }else{
      valid(step.kind==='assessment'&&draft&&assessment===undefined);
      assessment=step.text;
    }
  }
  valid(text===null||text&&draft===text);
  if(!timely)return 'deadline';
  if(row.issue)return 'generationIssue';
  if(!text)return 'alreadyWithheld';
  if(claim(text))return 'claim';
  if(!languageMatches(text,language))return 'register';
  if(!checkedReply(observation,text,Date.now(),language))return 'grounding';
  const judge=meaningCheck(observation,text,language);
  if(judge){
    if(!assessment)return 'missingAssessment';
    if(judge.rejection(assessment))return 'priorAssessmentRejected';
  }else valid(assessment===undefined);
  return 'retained';
}

export function recheck(runs){
  valid(Array.isArray(runs)&&runs.length===2);
  const summary={};
  let scope;
  for(const model of ['Qwen3-4B','SmolLM2-360M']){
    const rows=runs.find(r=>r.model===model)?.outputs.filter(r=>r.observation);
    valid(rows?.length===12&&registers.every(lang=>rows.filter(r=>r.language===lang).length===4));
    const key=JSON.stringify(rows.map(r=>[r.language,r.observation]));
    valid(!scope||key===scope);
    scope=key;
    const outcomes={},kept={en:0,hi:0,mixed:0};
    for(const row of rows){
      const reason=review(row);
      outcomes[reason]=(outcomes[reason]??0)+1;
      if(reason==='retained')kept[row.language]++;
    }
    summary[model]={outcomes,kept};
  }
  return {revision,scope:'Archived wording only. No new inference, timing, actions or audio.',summary};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const path=process.argv[2],info=statSync(path);
    valid(info.isFile()&&info.size<=2_000_000);
    console.log(JSON.stringify(recheck(JSON.parse(readFileSync(path,'utf8')))));
  }catch{
    console.error('Missing, unsupported or unmatched synthetic wording records.');
    process.exitCode=1;
  }
}
