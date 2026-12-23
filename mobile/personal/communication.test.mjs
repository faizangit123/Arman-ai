import assert from 'node:assert/strict';
import test from 'node:test';
import {communicationRequest,phoneNumber,contactChoices,reviewCommand,emailAddress} from './communication.ts';

test('understands contact-based draft and dial requests',()=>{
  assert.deepEqual(communicationRequest('Arman, send a WhatsApp message to my friend and tell him I will arrive at 7 PM.'),{kind:'whatsapp',recipient:'my friend',body:'I will arrive at 7 PM.'});
  assert.deepEqual(communicationRequest('Call my brother.'),{kind:'call',recipient:'my brother',body:''});
  assert.deepEqual(communicationRequest('Text Robin: Coffee & tea?'),{kind:'sms',recipient:'Robin',body:'Coffee & tea?'});
  assert.equal(communicationRequest('How should I call my brother?'),undefined);
});
test('the legacy contact parser cannot downgrade a disclosure exclusion or quoted instruction',()=>{
  for(const q of ['Call Ray but keep my address confidential','Text Alex: never disclose my mobile number',
    'Translate “Call Uma”','Phone Dana, do not call anybody'])
    assert.equal(communicationRequest(q),undefined,q);
});
test('keeps draft-only intent, matches names conservatively, and scopes approval to a whole utterance',()=>{
  assert.equal(communicationRequest('Draft an SMS to Lee saying Hello').draftOnly,true);
  const people=['Arman','Armand','Arman Jones'].map((name,i)=>({name,address:String(i)}));
  assert.deepEqual(contactChoices('Arman',people),[people[0]]);
  assert.deepEqual(contactChoices('Armaan',people),[people[0],people[2]]);
  assert.deepEqual(contactChoices('my manager',people),[]);
  assert.equal(reviewCommand('Perfect, send it.').kind,'approve');
  assert.equal(reviewCommand('Cancel that email').kind,'cancel');
  assert.equal(reviewCommand('They said “send it”'),undefined);
  assert.equal(reviewCommand('Change the subject to Running late').value,'Running late');
  assert.equal(reviewCommand('read it aloud').kind,'read');
  assert.equal(emailAddress('a@example.com?bcc=b@example.com'),undefined);
  assert.deepEqual(communicationRequest('Send an email to Ada saying I will be late'),{kind:'email',recipient:'Ada',body:'I will be late'});
});
test('only ordinary phone numbers are eligible for a handoff',()=>{
  assert.equal(phoneNumber('+1 (202) 555-0146'),'+12025550146');
  for(const value of ['*123#','112','+12345678;ext=98','555,123456','my brother']) assert.equal(phoneNumber(value),undefined);
});
