import {test} from 'node:test';
import assert from 'node:assert/strict';
import {meaningCheck} from './meaningCheck.ts';

test('semantic assessment is scoped to the intended value and information source',()=>{
  const fact={kind:'clarification',field:'departure terminal',known:['Private name']};
  const check=meaningCheck(fact,'Kis terminal se nikalna hai?','mixed');
  assert.doesNotMatch(JSON.stringify(check.messages),/Private name/);
  const valid={intent:'supply_information',source:'reader',focus:'exact',language:'mixed',time:'neutral'};
  assert.ok(check.accepts(JSON.stringify(valid)));
  for(const patch of [{time:'past'},{time:'unclear'},{time:undefined},{intent:'offer_help'},{source:'writer'},{focus:'opposite'},{focus:'extra'},
    {source:'unclear'},{language:'en'},{intent:'confirm_yes_no'},{intent:'explain_a_term'},{intent:'declare_result'},{action:'send'}]){
    assert.ok(!check.accepts(JSON.stringify({...valid,...patch})));
  }
  for(const raw of ['','null','true','{"intent":'])assert.ok(!check.accepts(raw));
  assert.equal(meaningCheck({kind:'reminder',receipt:'private'},'','hi'),undefined);
  assert.ok(check.accepts(JSON.stringify({...valid,time:'planned'})));
  const follow=meaningCheck({kind:'followup'},'Could you share the current status?','en-IN');
  assert.ok(!follow.accepts(JSON.stringify({...valid,language:'en',time:'planned'})));
  assert.ok(follow.accepts(JSON.stringify({...valid,language:'en'})));
});
