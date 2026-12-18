import test from 'node:test';
import assert from 'node:assert/strict';
import {isSetupStage,nextSetupStep,previousSetupStep,stages} from './setupPath.ts';
test('Onboarding order and persisted stage validation',()=>{
 let current='welcome',visited=[];
 while(current){visited.push(current);current=nextSetupStep(current,false)}
 assert.deepEqual(visited,['welcome','personalize','accounts','access','voice','ready']);
 for(const stage of stages)assert.ok(isSetupStage(stage));
 for(const invalid of ['complete',null,'unknown',''])assert.ok(!isSetupStage(invalid));
});
test('Optional steps can be skipped without an implicit microphone request',()=>{
 assert.equal(nextSetupStep('accounts',true),'access');
 assert.equal(nextSetupStep('access',true),'voice');
 assert.equal(nextSetupStep('voice',true),null);
 assert.equal(nextSetupStep('welcome',true),null);
});
test('Back follows the setup order without restarting the opening',()=>{
 for(let i=1;i<stages.length;i++)assert.equal(previousSetupStep(stages[i]),stages[i-1]);
 assert.equal(previousSetupStep('welcome'),'welcome');
});
