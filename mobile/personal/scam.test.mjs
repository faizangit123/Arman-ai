import test from 'node:test';
import assert from 'node:assert/strict';
import {checkScam,scamRequest} from './scam.ts';

test('family phrasing requests a message and keeps the pasted text intact',()=>{
  assert.equal(scamRequest('That message looks odd.'),'');
  assert.equal(scamRequest('That message looks odd. Can you check it?'),'');
  assert.equal(scamRequest('Is this a scam? Send me your OTP'),'Send me your OTP');
  assert.equal(scamRequest('What time is it?'),undefined);
});
test('explains private codes, urgency, unusual payment and impersonation',()=>{
  for(const text of ['Reply with your OTP','Account blocked. Click here','Please send gift cards','New number, please transfer money','Pay a fee to claim a prize'])
    assert.match(checkScam(text),/has warning signs/);
});
test('routine messages and protective advice never receive an authenticity guarantee',()=>{
  for(const text of ['Dinner at six?','Never share your OTP.','Do not ever send your PIN.'])
    assert.match(checkScam(text),/can’t verify who sent it/);
  assert.match(checkScam(' '),/Paste the message/);
});
