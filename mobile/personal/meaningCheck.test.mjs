import {test} from 'node:test';
import assert from 'node:assert/strict';
import {meaningCheck} from './meaningCheck.ts';

test('semantic assessment is scoped to the intended value and information source',()=>{
  const fact={kind:'clarification',field:'departure terminal',known:['Private name']};
  const check=meaningCheck(fact,'Kis terminal se nikalna hai?','mixed');
  assert.doesNotMatch(JSON.stringify(check.messages),/Private name/);
  const valid={intent:'supply_information',source:'reader',focus:'exact',language:'Hinglish',time:'present'};
  assert.ok(check.accepts(JSON.stringify(valid)));
  for(const patch of [{time:'past'},{time:'unclear'},{time:undefined},{intent:'offer_help'},{source:'writer'},{focus:'opposite'},{focus:'extra'},
    {source:'unclear'},{language:'English'},{intent:'confirm_yes_no'},{intent:'explain_a_term'},{intent:'declare_result'},{action:'send'}]){
    assert.ok(!check.accepts(JSON.stringify({...valid,...patch})));
  }
  for(const raw of ['','null','true','{"intent":'])assert.ok(!check.accepts(raw));
  assert.equal(meaningCheck({kind:'reminder',receipt:'private'},'','hi'),undefined);
  assert.ok(check.accepts(JSON.stringify({...valid,time:'future'})));
  const follow=meaningCheck({kind:'followup'},'Could you share the current status?','en-IN');
  assert.ok(!follow.accepts(JSON.stringify({...valid,language:'English',time:'future'})));
  assert.ok(follow.accepts(JSON.stringify({...valid,language:'English'})));
});

test('review hints derive from the proposed sentence without echoing the requested language',()=>{
  const data={kind:'clarification',field:'arrival airport'};
  for(const [sentence,alphabet,form] of [
    ['कौन सा हवाई अड्डा है?','Devanagari','present copula'],
    ['Aap kahan utarenge?','Latin','possible future suffix'],
    ['वहाँ कब गए थे?','Devanagari','past auxiliary'],
  ]){
    const review=meaningCheck(data,sentence,'en');
    const evidence=JSON.parse(review.messages.at(-1).content);
    assert.equal(evidence.alphabet,alphabet);
    assert.equal(evidence.form,form);
    assert.ok(!review.accepts('{}'));
  }
});

test('participant questions keep the reader as the source without unrelated itinerary context',()=>{
  const request=meaningCheck({kind:'clarification',field:'person in the conversation'},
    'Aap kiski baat kar rahe hain?', 'mixed');
  assert.doesNotMatch(JSON.stringify(request.messages),/traveller|destination|boarding/i);
  const observation={time:'present',intent:'supply_information',source:'reader',focus:'exact',language:'Hinglish'};
  assert.equal(request.rejection(JSON.stringify(observation)),undefined);
  for(const changes of [{focus:'extra'},{source:'writer'},{intent:'confirm_yes_no'},{language:'English'}])
    assert.ok(request.rejection(JSON.stringify({...observation,...changes})));
});
