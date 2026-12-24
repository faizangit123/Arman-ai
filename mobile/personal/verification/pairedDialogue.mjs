// Workstation only. Model text never enters app arms or real user data.
import {pairs,sequences} from './pairedCases.mjs';
import {confirmation} from './confirmationCases.mjs';
import {holdout} from './holdoutCases.mjs';
import {mixedTurns} from './mixedCases.mjs';
import {registerTurns} from './registerCases.mjs';
import {auditDialogue} from './dialogueAudit.mjs';
import {createHash} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';

export const seed=58391;
const labels={hi:'Hindi in Devanagari',mixed:'conversational Hinglish in Latin script',en:'English'};
const defaults={temperature:0.35,budget:80};
export function directInput(sample,previous,settings=defaults){
  if(!labels[sample.lang]||!Number.isInteger(settings.budget)||settings.budget<1||settings.budget>160)
    throw Error('Invalid direct input');
  return {
    messages:[{role:'system',content:'Answer the user naturally and briefly in '+labels[sample.lang]+'. /no_think'},
      ...previous.map(({role,content})=>({role,content})),{role:'user',content:sample.ask}],
    enable_thinking:false,seed,stream:false,temperature:settings.temperature,max_tokens:settings.budget,
  };
}
async function direct(port,sample,previous,settings){
  const start=performance.now();
  const input=directInput(sample,previous,settings);
  const response=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),
    redirect:'error',signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw Error('Direct arm unavailable');
  const {choices:[answer],model,usage}=await response.json();
  if(model!==process.env.ARMAN_CANDIDATE)throw Error('Mismatched direct arm');
  return {text:answer.message.content,ms:Math.round(performance.now()-start),engine:model,
    truncated:answer.finish_reason==='length',budget:input.max_tokens,temperature:input.temperature,
    seed:input.seed,promptTokens:usage?.prompt_tokens,previous:previous.length};
}
export async function compare(port,prior,generate){
  if(!Number.isInteger(port)||port<1||port>65535||process.env.ARMAN_TALK_REV!=='decision-v3-outcome-raw58')throw Error('Isolated panel required');
  const current=new URL('../',import.meta.url);
  const controls=['direct','current','off','frozen','plannerOff'];
  const results=[];
  const suite=process.env.ARMAN_CONFIRMATION==='pilot63'?registerTurns:
    process.env.ARMAN_CONFIRMATION==='pilot62'?mixedTurns:
    process.env.ARMAN_CONFIRMATION==='holdout'?holdout:
    process.env.ARMAN_CONFIRMATION==='confirm'?confirmation:[...pairs,...sequences];
  for(const [index,fixture] of suite.entries()){
    const turns=fixture.turns??[fixture];
    const previous=(fixture.prior??[]).map(content=>({role:'user',content}));
    const order=controls.slice(index%5).concat(controls.slice(0,index%5));
    const dialogue={};
    async function unaided(settings){
      // Each sequential arm owns its private, ephemeral transcript.
      const history=[...previous],out=[];
      for(const [j,sample] of turns.entries()){
        const row=await direct(port,sample,history,settings?.[j]);
        out.push(row);
        history.push({role:'user',content:sample.ask});
        if(j!==fixture.interrupt&&!row.truncated)history.push({role:'assistant',content:row.text});
      }
      return out;
    }
    let raw,provisional;
    for(const arm of order){
      if(arm==='direct'){
        raw=await unaided(dialogue.current?.map(t=>t.generation?.[0]));
        continue;
      }
      const frozen=arm==='frozen';
      dialogue[arm]=await auditDialogue(port,frozen?new URL('./',prior):current,index,
        (lang,obs)=>generate(frozen,lang,obs),arm,fixture);
      for(const [j,t] of dialogue[arm].entries()){
        if(t.expected!==turns[j].lang)throw Error('Different synthetic input');
        // Record a mistaken route. Every operation boundary is closed.
        t.deniedPort=!!(t.route?.delegations||t.route?.target?.startsWith('public:')||t.route?.target?.startsWith('phone:'));
        if(t.engine&&t.engine!=='off'&&t.engine!==process.env.ARMAN_CANDIDATE)throw Error('Unexpected app engine');
        if(t.injected&&!t.injectionObserved)throw Error('Missing interruption');
        if(arm==='off'&&(t.route.plans||t.attempts||t.checks||t.intentCalls))throw Error('Disabled arm inferred');
      }
    }
    // When raw ran first, match the actual writer's settings even if
    // the handler chose recall or used a longer decode. Never pick by quality.
    const settings=dialogue.current.map(t=>t.generation?.[0]??defaults);
    if(raw.some((r,i)=>r.budget!==settings[i].budget||r.temperature!==settings[i].temperature)){
      provisional=raw.map(r=>({budget:r.budget,temperature:r.temperature,ms:r.ms}));
      raw=await unaided(settings);
    }
    const report={id:fixture.id,order,sequence:!!fixture.turns,
      snapshot:createHash('sha256').update(JSON.stringify(fixture)).digest('hex'),raw,provisional,dialogue};
    results.push(report);
    appendFileSync(join(process.env.ARMAN_AUDIT_DIR,'partial.jsonl'),JSON.stringify(report)+'\n');
    console.error('Completed comparison group',index+1,'of',suite.length);
  }
  return results;
}
