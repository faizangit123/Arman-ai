import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceTurn, meetingFollowUp} from './voiceTurns.ts';

test('one wake phrase opens a conversation, including a stand-alone greeting', () => {
  assert.equal(voiceTurn('wake', 'Where is it?'), null);
  assert.deepEqual(voiceTurn('wake', 'Hey, Arman!'), {kind:'wake'});
  assert.deepEqual(voiceTurn('wake', 'Hey Armin where is it'), {kind:'command', text:'where is it'});
  assert.deepEqual(voiceTurn('wake', 'Hey Arman, get me ready for my next meeting.'), {kind:'command', text:'get me ready for my next meeting.'});
  assert.deepEqual(voiceTurn('talk', 'Where is it?'), {kind:'command', text:'Where is it?'});
  assert.deepEqual(voiceTurn('talk', 'End the conversation.'), {kind:'end'});
  assert.equal(voiceTurn('off', 'Hey Arman, read the brief.'), null);
});

test('meeting follow-ups match the requested fact and leave unrelated questions alone', () => {
  for (const [text, expected] of [
    ['Where is it?', 'location'], ['And where’s the meeting?', 'location'],
    ['When does it start?', 'start'], ['What’s on the agenda?', 'agenda'],
    ['Read me the brief aloud.', 'brief'], ['Where is my phone?', null],
  ]) assert.equal(meetingFollowUp(text), expected);
});
import {spokenClause} from './voiceTurns.ts';
test('Android pause preserves the next word and an explicit new request replaces the fragment',()=>{
  const first=spokenClause('','Get me ready for my next');
  assert.equal(first.waiting,true);
  assert.deepEqual(spokenClause(first.text,'meeting'),{text:'Get me ready for my next meeting',waiting:false});
  assert.equal(spokenClause(first.text,'Open Calendar').text,'Open Calendar');
  assert.equal(spokenClause(first.text,'cancel').text,'cancel');
  assert.equal(spokenClause('','Get me ready for my next.').waiting,true);
  assert.equal(spokenClause('Get me ready for my next.','meeting').text,'Get me ready for my next meeting');
  assert.equal(spokenClause(first.text,'Get me ready for my next meeting').text,'Get me ready for my next meeting');
});
