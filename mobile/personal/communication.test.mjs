import assert from 'node:assert/strict';
import test from 'node:test';
import {communicationRequest,phoneNumber} from './communication.ts';

test('understands contact-based draft and dial requests',()=>{
  assert.deepEqual(communicationRequest('Arman, send a WhatsApp message to my friend and tell him I will arrive at 7 PM.'),{kind:'whatsapp',recipient:'my friend',body:'I will arrive at 7 PM.'});
  assert.deepEqual(communicationRequest('Call my brother.'),{kind:'dial',recipient:'my brother',body:''});
  assert.deepEqual(communicationRequest('Text Robin: Coffee & tea?'),{kind:'sms',recipient:'Robin',body:'Coffee & tea?'});
  assert.equal(communicationRequest('How should I call my brother?'),undefined);
});
test('only ordinary phone numbers are eligible for a handoff',()=>{
  assert.equal(phoneNumber('+1 (202) 555-0146'),'+12025550146');
  for(const value of ['*123#','112','+12345678;ext=98','555,123456','my brother']) assert.equal(phoneNumber(value),undefined);
});
