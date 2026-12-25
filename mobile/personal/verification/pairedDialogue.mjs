// Workstation only. Model text never enters app arms or real user data.
import {details} from './detailCases.mjs';
import {development,evaluation} from './languageCases.mjs';
import {followup} from './groundedFollowup.mjs';
import {grounded} from './groundedCases.mjs';
import {followup as languageFollowup} from './reasoningFollowup.mjs';
import {holdout as safetyHoldout} from './safetyHoldout.mjs';
import {finalPanel} from './fluencyHoldout.mjs';
import {trial as vision,hold as heldVision} from './vision137.mjs';
import {continuity} from './continuity134.mjs';
import {trial,reserved} from './architecture122.mjs';
import {memory,hold} from './memory117.mjs';
import {confirmation as voiceConfirmation} from './voiceConfirmation.mjs';
import {delivery} from './voiceDelivery.mjs';
import {spokenPlans} from './spokenPlans.mjs';
import {challenges} from './reasoningCases.mjs';
import {pairs,sequences} from './pairedCases.mjs';
import {confirmation} from './confirmationCases.mjs';
import {holdout} from './holdoutCases.mjs';
import {mixedTurns} from './mixedCases.mjs';
import {listenerFollowup} from './listenerFollowup.mjs';
import {confirmation71} from './confirmation71.mjs';
import {listenerCases} from './listenerCases.mjs';
import {spoken} from './spokenCases.mjs';
import {continuation} from './continuationCases.mjs';
import {wording,controlled} from './wordingCases.mjs';
import {transfers} from './transferCases.mjs';
import {registerTurns} from './registerCases.mjs';
import {auditDialogue} from './dialogueAudit.mjs';
import {createHash} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';

import {development as newDevelopment,final as newEvaluation} from './directCases.mjs';
export const seed=58391;
const labels={hi:'Hindi in Devanagari',mixed:'conversational Hinglish in Latin script',en:'English'};
const defaults={temperature:0.35,budget:80};
export function directInput(sample,previous,settings=defaults){
  if(!labels[sample.lang]||!Number.isInteger(settings.budget)||settings.budget<1||settings.budget>160)
    throw Error('Invalid direct input');
  return {
    messages:[{role:'system',content:'Answer the user naturally and briefly in '+labels[sample.lang]+'. /no_think'},
      ...previous.map(({role,content})=>({role,content})),{role:'user',content:sample.ask}],
    ...(settings.repeat_penalty!==undefined?{repeat_penalty:settings.repeat_penalty,repeat_last_n:settings.repeat_last_n}:{}),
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
    repeat_penalty:input.repeat_penalty,repeat_last_n:input.repeat_last_n,
    truncated:answer.finish_reason==='length',budget:input.max_tokens,temperature:input.temperature,
    seed:input.seed,promptTokens:usage?.prompt_tokens,previous:previous.length};
}
export async function compare(port,prior,generate){
  if(!Number.isInteger(port)||port<1||port>65535||process.env.ARMAN_TALK_REV!=='decision-v3-outcome-raw58')throw Error('Isolated panel required');
  const current=new URL('../',import.meta.url);
  const controls=['direct','current','off','frozen','plannerOff'];
  const results=[];
  const panel=process.env.ARMAN_CONFIRMATION;
  const panels=new Map([
    ['arch122',trial],['hold123',reserved],['vision137',vision],['hold138',heldVision],['continuity134',continuity],['memory117',memory],['hold118',hold],['confirm113',voiceConfirmation],['delivery110',delivery],['repair107',spokenPlans],['spoken106',spokenPlans],
    ['voice105',[languageFollowup[0],challenges.find(t=>t.id==='m'),...safetyHoldout.slice(0,2),...finalPanel]],
    ['guard104',[...languageFollowup.filter(t=>['r','u','y'].includes(t.id)),challenges.find(t=>t.id==='m'),...safetyHoldout]],
    ['guard103',[...languageFollowup,...challenges.filter(row=>['b','m'].includes(row.id))]],
    ['answer98',languageFollowup],['reason93',challenges],['direct86dev',newDevelopment],['direct86',newEvaluation],
    ['recheck84',details],['details83',details],['baseline80',development],['language80',evaluation],
    ['grounded76',grounded],['followup77',followup],
    ['confirm',confirmation],['holdout',holdout],['pilot62',mixedTurns],['pilot63',registerTurns],
    ['transfer65',transfers],['wording66',wording],['continuation67',continuation],['spoken68',spoken],
    ['review69',[]],['warm69',[]],['listener70',listenerCases],['listener71',confirmation71],['listener72',listenerFollowup],['regression73',listenerFollowup.slice(0,4)],
  ]);
  // Current-only observed failure paths and a synthetic stop after
  // local decoding. Never count them as fresh paired outcomes.
  panels.set('anchor74',[listenerFollowup[1],listenerFollowup[3],
    {id:'handoff',interrupt:0,stopAfterDraft:true,turns:[
      {lang:'en',ask:'My sister Mira will carry a green umbrella on Wednesday.'},
      {lang:'mixed',ask:'Mira kya le jayegi aur kis din?'},
    ]}]);
  panels.set('detail82',evaluation.filter(row=>['trim','string','pack','samosa','hall','privacy'].includes(row.id)));
  panels.set('focus90',newEvaluation.filter(row=>['c','d','e','h','i','l'].includes(row.id)));
  panels.set('bounded79',[followup[0],followup[1],grounded[0],grounded[1]]);
  panels.set('repair78',[followup[0],followup[1],followup[3],followup[5],grounded[0],grounded[1]]);
  const suite=panel?panels.get(panel):[...pairs,...sequences];
  if(!suite)throw Error('Unknown panel');
  if(panel==='repair107'||panel==='arch122'||panel==='hold123'||['continuity134','vision137','hold138'].includes(panel)||panel==='memory117'||panel==='hold118'||panel==='confirm113'||panel==='delivery110'||panel==='spoken106'||panel==='voice105'||panel==='guard104'||panel==='guard103'||panel==='reason93'||panel==='answer98'){
    const start=performance.now();
    const probe='नील blue';
    const response=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
      method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(180000),
      body:JSON.stringify({messages:[{role:'user',content:'Copy this text into the value field: '+probe}],
        temperature:0,enable_thinking:false,stream:false,max_tokens:40,response_format:{type:'json_schema',
        json_schema:{name:'probe',strict:true,schema:{type:'object',required:['value'],additionalProperties:false,
          properties:{value:{type:'string',enum:[probe]}}}}}})});
    if(!response.ok)throw Error('Structured inference unavailable');
    const answer=(await response.json()).choices[0];
    if(answer.finish_reason!=='stop'||JSON.parse(answer.message.content).value!==probe)throw Error('Incompatible generation');
    appendFileSync(join(process.env.ARMAN_AUDIT_DIR,'prefill.json'),JSON.stringify({ms:Math.round(performance.now()-start),structured:true,stop:true}));
  }else if(panel==='focus90'||panel==='direct86'||panel==='direct86dev'||panel==='recheck84'||panel==='details83'||panel==='detail82'||panel==='baseline80'||panel==='language80'||panel==='bounded79'||panel==='repair78'||panel==='followup77'||panel==='grounded76'||panel==='listener70'||panel==='listener71'||panel==='listener72'||panel==='regression73'||panel==='anchor74'){
    const first=await direct(port,{lang:'en',ask:'Name one season.'},[],{temperature:0,budget:10});
    appendFileSync(join(process.env.ARMAN_AUDIT_DIR,'prefill.json'),JSON.stringify({ms:first.ms}));
  }
  for(const [index,fixture] of suite.entries()){
    const turns=fixture.turns??[fixture];
    const previous=(fixture.prior??[]).map(content=>({role:'user',content}));
    const order=panel==='baseline80'?(index%2?['current','direct']:['direct','current']):panel==='repair107'||panel==='focus90'||panel==='recheck84'||panel==='detail82'||panel==='bounded79'||panel==='repair78'||panel==='regression73'||panel==='anchor74'?['current']:controls.slice(index%5).concat(controls.slice(0,index%5));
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
      const before=globalThis.isolatedCalls??0;
      dialogue[arm]=await auditDialogue(port,frozen?new URL('./',prior):current,index,
        (lang,obs)=>generate(frozen,lang,obs),arm,fixture);
      for(const [j,t] of dialogue[arm].entries()){
        if(panel==='repair107'||panel==='arch122'||panel==='hold123'||['continuity134','vision137','hold138'].includes(panel)||panel==='memory117'||panel==='hold118'||panel==='confirm113'||panel==='delivery110'||panel==='spoken106'||panel==='voice105'||panel==='guard104'||panel==='guard103'||panel==='direct86'||panel==='focus90'||panel==='reason93'||panel==='answer98'){
          if(turns.length!==1)throw Error('Per-turn isolation required');
          t.calls=(globalThis.isolatedCalls??0)-before;
          if(t.calls<(t.decodes?.length??0))throw Error('Missing inference count');
          if(arm==='off'&&t.calls)throw Error('Disabled inference');
        }
        if(t.expected!==turns[j].lang)throw Error('Different synthetic input');
        // Record a mistaken route. Every operation boundary is closed.
        t.deniedPort=!!(t.route?.delegations||t.route?.target?.startsWith('public:')||t.route?.target?.startsWith('phone:'));
        if(t.engine&&t.engine!=='off'&&t.engine!==process.env.ARMAN_CANDIDATE)throw Error('Unexpected app engine');
        if(t.injected&&!t.injectionObserved){
          if(panel!=='anchor74'&&panel!=='grounded76')throw Error('Missing interruption');
          t.unreachedStop=true;
        }
        if(arm==='off'&&(t.route.plans||t.attempts||t.checks||t.intentCalls))throw Error('Disabled arm inferred');
      }
    }
    // When raw ran first, match the actual writer's settings even if
    // the handler chose recall or used a longer decode. Never pick by quality.
    const settings=dialogue.current.map(t=>t.generation?.[0]??defaults);
    if(raw?.some((r,i)=>r.budget!==settings[i].budget||r.temperature!==settings[i].temperature||r.repeat_penalty!==settings[i].repeat_penalty||r.repeat_last_n!==settings[i].repeat_last_n)){
      provisional=raw.map(r=>({budget:r.budget,temperature:r.temperature,ms:r.ms}));
      raw=await unaided(settings);
    }
    const report={id:fixture.id,order,sequence:!!fixture.turns,
      snapshot:createHash('sha256').update(JSON.stringify(fixture)).digest('hex'),raw,provisional,dialogue};
    results.push(report);
    appendFileSync(join(process.env.ARMAN_AUDIT_DIR,'partial.jsonl'),JSON.stringify(report)+'\n');
    console.error('Completed comparison group',index+1,'of',suite.length);
  }
  if(panel==='warm69'){
    // Measure cold runtime readiness separately from the handler budget.
    // Do not touch user history, prefill test prompts or reuse answers.
    const warm=await direct(port,{lang:'en',ask:'Name one geometric shape.'},[],{temperature:0,budget:12});
    appendFileSync(join(process.env.ARMAN_AUDIT_DIR,'prefill.json'),JSON.stringify({ms:warm.ms}));
  }
  if(suite===wording||suite===continuation||suite===spoken||panel==='listener70'||panel==='listener71'||panel==='listener72'||panel==='review69'||panel==='warm69'){
    // No diagnostic answer is routed to a user, a journal or a tool.
    // These are separate synthetic intermediate inputs, never natural wins.
    for(const sample of controlled){
      const [row]=await auditDialogue(port,current,0,undefined,undefined,sample);
      if(!row.controlled||row.raw[0]!==sample.draft)throw Error('Missing controlled draft');
      appendFileSync(join(process.env.ARMAN_AUDIT_DIR,'controlled.jsonl'),JSON.stringify({id:sample.id,row})+'\n');
    }
  }
  return results;
}
