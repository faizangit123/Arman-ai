import test from 'node:test';
import assert from 'node:assert/strict';
import {dayBriefReadout,isDayBrief,suggestAction,relatedAction} from './verification/priorActions.ts';
import {actionReply,actions,proposedAction} from './nextAction.ts';
import {modelQuestion,decodeChoice,interpret} from './understanding.ts';

test('model suggestions are review-only across the registered action set',()=>{
  const focus={turn:8};
  for(const key of Object.keys(actions)){
    const goal='suggest.'+key;
    const text='Could you help me with this?';
    assert.ok(modelQuestion(text,focus).format.properties.goal.enum.includes(goal));
    const p=decodeChoice(JSON.stringify({goal,target:'',register:'en',relation:'request'}),focus);
    const plan=interpret(text,focus,p);
    assert.equal(proposedAction(plan.goal),key);
    assert.deepEqual(plan.reads,[]);
    assert.equal(proposedAction(interpret(text,focus,{...p,relation:'general'}).goal),undefined);
  }
  for(const item of ['suggest.__proto__','suggest.pay','suggest.toString','device.call','chat'])assert.equal(proposedAction(item),undefined);
});

test('frozen comparison only · ranks paraphrases into reviewable native actions and abstains on weak or excluded intents',()=>{
  assert.equal(relatedAction('Please get me up to speed ahead of my appointment'),'meeting');
  assert.equal(relatedAction('Could you bring me up to speed on the inbox'),'inbox');
  assert.equal(relatedAction('Which of my pending reminders are still outstanding?'),'reminders');
  assert.equal(relatedAction('Help me organize today and plan my day'),'day');
  for(const text of ['Tell me a joke','Explain how to organize my day','Do not check pending reminders','Bring me up to speed'])assert.equal(relatedAction(text),undefined);
});

test('frozen comparison only · offers map to known executable actions',()=>{
  assert.equal(suggestAction('What should we do next?'),'day');
  assert.equal(suggestAction('Could you help me prepare for my next meeting?'),'meeting');
  assert.equal(suggestAction('Can you help me catch up on my email?'),'inbox');
  assert.equal(suggestAction('Could you help me review my reminders?'),'reminders');
  assert.equal(suggestAction('Tell me about catching up on emails'),undefined);
  assert.equal(isDayBrief('What’s on my schedule today?'),true);
  assert.equal(isDayBrief('Give me my daily briefing.'),true);
});

test('contextual consent is a whole turn, not quoted or conditional speech',()=>{
  for(const text of ['Do that.', 'Yes, please.', 'Okay, go ahead!', 'Let’s do it']) assert.equal(actionReply(text),'accept');
  for(const text of ['Never mind.', 'No, thanks']) assert.equal(actionReply(text),'decline');
  for(const text of ['Do that if the price drops', 'She said yes', 'do that and send it','don’t do that']) assert.equal(actionReply(text),undefined);
});

test('frozen comparison only · spoken daily briefs retain partial failures and keep long notes on screen',()=>{
  assert.equal(dayBriefReadout('Team review\n10 AM – 11 AM\n\nNotes\nAgenda','Buy milk\nCollect parcel'),
    'Your next meeting is Team review, starting 10 AM. One reminder is Buy milk. The rest are in your brief.');
  assert.equal(dayBriefReadout('Calendar access is needed.','No upcoming reminders.'),'Calendar access is needed. No upcoming reminders.');
});
