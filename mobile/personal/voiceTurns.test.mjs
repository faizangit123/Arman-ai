import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceTurn, meetingFollowUp, recognitionRetryDelay, newSpeechSegments, segmentWords} from './voiceTurns.ts';

test('a second acoustic segment keeps tomorrow as the date of the requested calendar work',()=>{
  const frame=newSpeechSegments();
  segmentWords(frame,'Prepare me for tomorrow');
  frame.ended=true;
  segmentWords(frame,'Prepare me for tomorrow');
  segmentWords(frame,'Check');
  assert.equal(segmentWords(frame,'Check my schedule and save the summary'),'Prepare me for tomorrow Check my schedule and save the summary');
  assert.equal(segmentWords(frame,'Actually cancel that'),'Actually cancel that');
});

test('a disconnected or busy Android recognizer gets two bounded retries on its existing service',()=>{
  for(const code of [8,11]){
    assert.ok(recognitionRetryDelay(code,0)>0);
    assert.ok(recognitionRetryDelay(code,1)>recognitionRetryDelay(code,0));
    assert.equal(recognitionRetryDelay(code,2),0);
  }
  for(const code of [undefined,1,2,7,9,10,12,13])assert.equal(recognitionRetryDelay(code,0),0);
});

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
import {meetingPrefix,spokenClause} from './voiceTurns.ts';
test('same Android window replaces its interim clause with Meet, Meeting, then an empty final',()=>{
  let previous='',anchor='';
  for(const part of ['Get me ready for my','Get me ready for my next','Meet','Meeting',' Meeting']){
    anchor=meetingPrefix(previous,part)||anchor;previous=part;
  }
  assert.deepEqual(spokenClause(anchor,previous),{text:'Get me ready for my next Meeting',waiting:false});
  assert.equal(meetingPrefix('Get me ready for my next','Open calendar'),'');
});
import {spokenIntent} from './spokenIntent.ts';
test('overlapping recognition windows keep one meeting goal and support a bilingual follow-up',()=>{
  const prefix=spokenClause('','Hey Arman, get me ready for my next.');
  assert.ok(prefix.waiting);
  const complete=spokenClause(prefix.text,'my next meeting');
  assert.deepEqual(voiceTurn('wake',complete.text),{kind:'command',text:'get me ready for my next meeting'});
  const hindi=spokenClause('Meri agli','agli meeting ki tayari karo');
  assert.equal(spokenIntent(hindi.text),'Get me ready for my next meeting');
  for(const [phrase,field] of [['Where are we meeting?','location'],['Aur woh kahan hai?','location'],['मीटिंग कितने बजे है?','start'],['meeting ka agenda kya hai','agenda']]){
    assert.equal(meetingFollowUp(spokenIntent(voiceTurn('talk',phrase).text)),field);
  }
  assert.equal(spokenIntent(spokenClause(prefix.text,'rehne do').text),'Cancel');
});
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
