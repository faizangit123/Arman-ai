import test from 'node:test';
import assert from 'node:assert/strict';
import {joinFollowUp, completeFollowUp, meetingFollowUp,meetingHypothesis} from './voiceTurns.ts';
import {spokenIntent} from './spokenIntent.ts';
import {messageCursor,selectedEmailReply} from './messageCursor.ts';
import {playbackRequest} from './dialogue.ts';
import {selectPreview} from './conversational.ts';

test('split and overlapping Android hypotheses preserve the start of a read',()=>{
  for(const [prefix,tail,expected] of [
    ['What','time is it?','what time is it'],
    ['what time','time is it','what time is it'],
    ['aur','woh kahan hai','aur woh kahan hai'],
    ['aur kitne','kitne baje hai','aur kitne baje hai'],
  ]){
    const joined=joinFollowUp(prefix,tail);
    assert.equal(joined,expected);
    assert.equal(completeFollowUp(joined),true);
    assert.equal(playbackRequest(joined,'Reading your notes.'),expected);
    assert.equal(playbackRequest(joined,'You asked '+expected),undefined);
  }
  assert.equal(joinFollowUp('what','send it'),'send it');
  assert.equal(completeFollowUp('what time'),false);
});

test('English, Hinglish and Hindi meeting turns resolve in meeting context',()=>{
  for(const [text,expected] of [['Aur, where is it?','location'],['और वो कहाँ है?','location'],
    ['When does it start?','start'],['aur woh kitne baje hai','start'],['aur uska agenda kya hai','agenda']]){
    assert.equal(meetingFollowUp(spokenIntent(text)),expected);
  }
});

test('spoken mailbox and preview navigation uses the displayed order and handles boundaries',()=>{
  assert.equal(spokenIntent('mera Gmail dikhao'),'Check Gmail');
  assert.equal(spokenIntent('mere WhatsApp ke messages padho'),'Show WhatsApp messages');
  assert.deepEqual(messageCursor('dusra wala padho',-1,2),{index:1,available:true});
  assert.deepEqual(messageCursor('read the next one',1,2),{index:2,available:false});
  assert.deepEqual(messageCursor('pichhla padho',1,2),{index:0,available:true});
  assert.deepEqual(messageCursor('read the first message',-1,0),{index:0,available:false});
  assert.equal(messageCursor('send the first one',0,2),undefined);
});

test('dictated Hinglish preserves the reviewed reply and an ambiguous target needs selection',()=>{
  const first={key:'a',name:'Mira',reply:true,important:false,body:'When?'};
  const second={...first,key:'b',name:'Sam'};
  const text=spokenIntent('iska reply likho: By 8, Mira!');
  assert.equal(selectPreview(text,[first,second]).item,undefined);
  assert.deepEqual(selectPreview(text,[first]),{item:first,body:'By 8, Mira!'});
  assert.equal(spokenIntent('rehne do'),'Cancel');
});

test('a WhatsApp follow-up cannot target a previously selected email',()=>{
  const text=spokenIntent('iska reply likho: Thanks, I can meet at eight.');
  assert.equal(selectedEmailReply(text,'email'),'Thanks, I can meet at eight.');
  assert.equal(selectedEmailReply(text,'whatsapp'),undefined);
  assert.equal(selectedEmailReply(text,null),undefined);
});

test('tapping a displayed WhatsApp preview selects only its numbered position and source',()=>{
  assert.deepEqual(messageCursor('Read preview 6',-1,8,'whatsapp'),{index:5,available:true});
  assert.deepEqual(messageCursor('Read preview 6',-1,2,'whatsapp'),{index:5,available:false});
  assert.equal(messageCursor('Read preview 6',-1,8,'email'),undefined);
  assert.equal(messageCursor('Read preview 0',0,8,'whatsapp'),undefined);
});

test('meeting context can use the alternate Android actually supplied for spoken Aur',()=>{
  const results=[{transcript:'Four where is it'},{transcript:'Or where is it'}];
  assert.equal(meetingHypothesis(results,true),'Or where is it');
  assert.equal(meetingHypothesis(results,false),'Four where is it');
  assert.equal(meetingHypothesis([results[0]],true),'Four where is it');
  assert.equal(meetingHypothesis([results[0],{transcript:'send it'}],true),'Four where is it');
});
