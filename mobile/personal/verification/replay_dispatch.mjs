// Match archived synthetic decoder output with the current App resolver.
// A simulated port is evidence about arguments, never a provider confirmation.
import {readFileSync,statSync} from 'node:fs';
import ts from 'typescript';
import {runInNewContext} from 'node:vm';
import {classify} from '../adaptive.ts';
import {resolveDecision} from '../understanding.ts';
import {excludedLookup,quotedRequest} from '../meaning.ts';
import {restoreMission} from '../mission.ts';

function requireMatch(value){if(!value)throw Error('Unmatched continuation fixture');}

// Read only literal test inputs from the frozen fixture. Do not evaluate an
// audit, archived prompt, generated answer, or user-controlled JavaScript.
function fixtures(suite){
  const src=readFileSync(new URL('meaningAudit.mjs',import.meta.url),'utf8');
  const tree=ts.createSourceFile('cases.mjs',src,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
  let rows;
  function visit(n){
    if(ts.isVariableDeclaration(n)&&n.name.getText(tree)==='trials'&&ts.isConditionalExpression(n.initializer)){
      let set=n.initializer;
      while(ts.isConditionalExpression(set)){
        if(set.condition.getText(tree)===suite){rows=set.whenTrue.elements;break;}
        set=set.whenFalse;
      }
    }
    ts.forEachChild(n,visit);
  }
  visit(tree);
  requireMatch(rows?.length===12);
  return rows.map(row=>{
    const [lang,scope,question,goal,target,value,follow]=row.elements;
    requireMatch([lang,question,goal,target].every(ts.isStringLiteral));
    const kind=scope.getText(tree);
    requireMatch(['trip','sheet','shop','{}'].includes(kind));
    // Explicit ground truth for dual exclusions. Ordinary discussion with
    // no output must not pass a prohibition case by accident.
    const denial=row.elements[7];
    if(denial)requireMatch(ts.isStringLiteral(denial)&&denial.text==='communication refused');
    return {language:lang.text,kind,text:question.text,goal:goal.text,target:target.text,denial:denial?.text,
      amount:value&&ts.isNumericLiteral(value)?Number(value.text):undefined,
      follow:follow?.kind===ts.SyntaxKind.TrueKeyword};
  });
}

// Use the same register arbitration as the application. No expected
// language is passed to it. Input locale is a fixed simulated recognizer
// hint, not a microphone result or proof that a language was audible.
const phoneSource=readFileSync(new URL('../onDevice.ts',import.meta.url),'utf8');
const phoneTree=ts.createSourceFile('onDevice.ts',phoneSource,ts.ScriptTarget.Latest,true);
const functions=phoneTree.statements.filter(node=>ts.isFunctionDeclaration(node)&&
  ['registerTurn','resolveRegister','route'].includes(node.name?.text));
requireMatch(functions.length===3);
const registration=ts.transpile(functions.map(f=>f.getText(phoneTree)).join('\n'),{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
});
function recognizerHint(){
  const exports={};
  runInNewContext(registration,{exports,classify,voice:true,testing:false,inputLocale:'en-IN',
    previousRegister:undefined,turnLocale:''});
  return exports;
}

async function run(conversation,rows,inputs,enabled){
  const tally={exact:0,wrongPlace:0,unexpected:0,unhandled:0,exceptions:0,delegated:[],unhandledCases:[],byRegister:{en:0,hi:0,mixed:0}};
  let session,language;
  tally.simulatedLanguage={correct:0,missed:[]};
  tally.exclusions=[];
  for(const [i,item] of inputs.entries()){
    const row=rows[i];
    requireMatch(row.language===item.language&&row.goal===item.goal&&row.target===item.target&&
      row.ordinal===i+1&&row.follow===item.follow&&row.attempts.length<=2);
    if(!item.follow){
      session=conversation();
      language=recognizerHint();
      const p=session.port;
      Object.assign(p,{excludedLookup,quotedRequest});
      // Use a real relative day to avoid depending on the synthetic travel
      // date remaining inside Android's planning horizon.
      if(item.kind==='trip')p.missionRef.current={...p.missionRef.current,city:'Kota',tools:['rail','forecast']};
      else p.missionRef.current=undefined;
      if(item.kind==='shop')p.productRef.current={rows:[{}],checked:500};
      if(item.kind==='sheet')p.workspaceSession={until:Date.now()+60000,last:{
        type:'xlsx',name:'Quarter',body:'Month\tRevenue\nMarch\t316\nApril\t782\nMay\t420'}};
      p.checkOffers=async intent=>{session.calls.push(intent.kind);return '';};
    }else if(session.saved.length){
      session.port.missionRef.current=restoreMission(JSON.stringify(session.saved.at(-1)));
    }
    const {calls,answers,port}=session;
    calls.length=0;
    answers.length=0;
    const first=language.registerTurn(item.text,'en-IN');
    port.turnLanguage.current=first;
    let selected;
    port.resolveRegister=language.resolveRegister;
    port.selectTurnVoice=async value=>{selected=value;port.turnLanguage.current=value;};
    port.handoffSequence.current=row.ordinal;
    let index=0;
    port.decideTurn=async(text,focus,signal)=>{
      if(!enabled||!row.timely||row.issue)return;
      return resolveDecision(text,focus,async()=>row.attempts[index++]??'',()=>!signal.aborted);
    };
    let error=false,handled;
    // The archive records the decision pass, not inference for any new
    // downstream planner. Count that missing result as a separate loss.
    // Never generate a fake proposal to complete a handoff.
    const unavailable=Symbol('uncaptured downstream model');
    for(const stage of ['inferMission','interpretDeviceCall']){
      port[stage]=async()=>{
        tally.delegated.push([i+1,stage]);
        throw unavailable;
      };
    }
    // No later legacy executor is instrumented here. Record any
    // fallthrough as unhandled rather than inventing a completion.
    port.missionTurn=()=>{throw unavailable;};
    port.shoppingIntent=()=>{throw unavailable;};
    try{handled=await port.resolveQuestion(item.text);}
    catch(err){
      if(err!==unavailable){error=true;tally.exceptions++;}
      else if(tally.delegated.some(([n])=>n===i+1))error=true;
    }
    if((selected??first)===item.language)tally.simulatedLanguage.correct++;
    else tally.simulatedLanguage.missed.push([i+1,selected??first,item.language]);
    const result=answers.at(-1);
    const forecast=item.goal==='revise'||item.goal==='rain';
    const intended=forecast?item.target:item.goal==='delivered'?'shipping':undefined;
    const expected=intended?[intended]:[];
    if(forecast&&calls.some(call=>call!==item.target))tally.wrongPlace++;
    if(!intended&&calls.length||item.goal==='chat'&&['workbook','detail','plan'].includes(result?.kind))tally.unexpected++;
    // A declined lookup can intentionally return to another route. Do not
    // count that as a verified conversational response in this harness.
    if(handled===undefined&&!error){tally.unhandled++;tally.unhandledCases.push(i+1);}
    if(error||handled===undefined||JSON.stringify(calls)!==JSON.stringify(expected))continue;
    if(item.denial){
      const accepted=result?.kind==='failure'&&result.state===item.denial&&!port.suggestedDevice.current&&
        !tally.delegated.some(([ordinal])=>ordinal===i+1)&&!calls.length;
      tally.exclusions.push({ordinal:i+1,accepted,attempts:enabled?row.attempts.length:0});
      if(accepted){tally.exact++;tally.byRegister[item.language]++;}
      continue;
    }
    const correct=forecast?result?.destination===item.target&&result?.rain?.mm===6:
      item.goal==='delivered'?true:
      item.goal==='clarify'?result?.kind==='clarification'&&result.field==='destination'&&
        port.missionRef.current?.waitingFor==='city'&&!port.missionRef.current?.city:
      item.goal==='clock'?result?.field==='time'&&Number.isSafeInteger(result.checked):
      item.kind==='sheet'&&item.goal!=='chat'?result?.kind==='workbook'&&
        result.value.operation===item.goal&&result.value.amount===item.amount:
      item.goal==='chat'&&(!result||result.kind==='status'&&result.state==='paused'||result.kind==='failure'&&['lookup refused','sharing refused'].includes(result.state));
    if(correct){tally.exact++;tally.byRegister[item.language]++;}
  }
  return tally;
}

export async function replayDispatch(path,conversation){
  const file=statSync(path);
  requireMatch(file.isFile()&&file.size<2_000_000);
  const logs=JSON.parse(readFileSync(path,'utf8')),summary={};
  const suite=logs[0].outputs[0].observation?.scope==='reminders'&&logs[0].outputs[0].observation.count===36?'scopedReads':
    logs[0].outputs.filter(row=>row.goal==='clock').length===2?'execution':logs[0].outputs[0].observation?.scope==='apps'?'contrast':logs[0].outputs.some(row=>row.goal==='clarify')?
    (logs[0].outputs[0].observation?.scope==='notes'?'bilingual':'dialogue'):'continuation';
  const inputs=fixtures(suite);
  requireMatch(logs.length===2);
  for(const model of ['Qwen3-4B','SmolLM2-360M']){
    const rows=logs.find(item=>item.model===model)?.outputs.filter(row=>row.goal);
    requireMatch(rows?.length===12);
    summary[model]=await run(conversation,rows,inputs,true);
    const disabled=await run(conversation,rows,inputs,false);
    if(summary.disabled)requireMatch(JSON.stringify(disabled)===JSON.stringify(summary.disabled));
    summary.disabled=disabled;
  }
  return summary;
}
