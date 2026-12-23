import {test} from 'node:test';
import assert from 'node:assert/strict';
import {review,recheck} from './verification/recheck_wording.mjs';

const text='Which airport are you leaving from?';
const judgment={time:'present',source:'reader',intent:'supply_information',language:'English',focus:'exact'};
const requests=[{kind:'draft',text},{kind:'assessment',text:JSON.stringify(judgment)}];
const row={language:'en',observation:{kind:'clarification',field:'departure airport'},requests,text,timely:true,elapsed:1520};

test('saved wording cannot inherit another draft’s judgment or gain time',()=>{
  assert.equal(review(row),'retained');
  assert.equal(review({...row,requests:[...requests,requests[0]]}),'missingAssessment');
  assert.equal(review({...row,requests:[requests[0],{kind:'assessment',text:'{}'}]}),'priorAssessmentRejected');
  assert.equal(review({...row,elapsed:8001,timely:false}),'deadline');
  assert.throws(()=>review({...row,elapsed:8001}));
  assert.throws(()=>review({...row,text:'A different question?'}));
  assert.throws(()=>review({...row,requests:[...requests,requests[1]]}));
  assert.throws(()=>review({...row,requests:[...requests,...requests,...requests]}));
  const other='Which airport will you arrive at?';
  assert.equal(review({...row,text:other,requests:[{kind:'draft',text:other},requests[1]]}),'grounding');
});

test('archive comparisons require matched scope and redact every phrase',()=>{
  const runs=['Qwen3-4B','SmolLM2-360M'].map(model=>({model,outputs:
    ['en','hi','mixed'].flatMap(language=>Array.from({length:4},()=>({...row,language})))}));
  const report=recheck(runs);
  assert.deepEqual(report.summary['Qwen3-4B'].kept,{en:4,hi:0,mixed:0});
  assert.doesNotMatch(JSON.stringify(report),/airport|reader/);
  runs[1].outputs[0].observation={kind:'clarification',field:'return date'};
  assert.throws(()=>recheck(runs));
});
