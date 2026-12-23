import assert from 'node:assert/strict';
import test from 'node:test';
import {assemble,canNarrow,makeGoal,narrowPlan,stateOf} from './goalPlan.ts';

test('revising a partial plan keeps its evidence, omits missing dependencies and preserves approvals',()=>{
  const request='Check my calendar and unfinished work, save the summary and remind me about unfinished work';
  const plan=assemble(request,{tools:['agenda','work'],operations:[],queries:[]},'Phone');
  const goal=makeGoal(request,plan);
  const step=tool=>goal.nodes.find(n=>n.tool===tool);
  step('agenda').state='done';
  step('agenda').text='Planning meeting at 11';
  for(const tool of ['work','remind','save'])step(tool).state='blocked';
  step('brief').state='done';
  assert.equal(canNarrow(goal),true);
  narrowPlan(goal);
  assert.equal(step('agenda').text,'Planning meeting at 11');
  assert.equal(step('work').state,'skipped');
  assert.equal(step('remind').state,'skipped');
  assert.equal(step('brief').state,'queued');
  assert.equal(step('save').state,'queued');
  assert.equal(goal.approved,undefined);
  step('brief').state='done';step('save').state='done';
  assert.equal(stateOf(goal),'Needs attention');
  step('brief').text='Planning meeting at 11';
  step('save').text='Saved and verified in phone notes.';
  assert.equal(stateOf(goal),'Completed with omissions');
  assert.throws(()=>narrowPlan(goal));
});
