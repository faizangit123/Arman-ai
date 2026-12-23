import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewApproval,followUpTarget,matchesReview,draftObservation,preservesDraft,sameFollowUp} from './draftReview.ts';

const mail={destination:{name:'Casey',address:'casey@example.test'},subject:'Meeting notes',
  request:{kind:'email',recipient:'Casey',body:'Please check page 6',goalId:'old'},
  mailAccount:'one',fromAddress:'desk@example.test',sendAt:600,watchHours:18,
  attachment:{uri:'test'},cc:['old@example.test'],forward:true,notificationKey:'old'};
test('a follow-up cannot inherit an approval, second recipient, thread, job, timing or file',()=>{
  const target=followUpTarget(mail,'one');
  assert.equal(followUpTarget(mail,'other'),undefined);
  assert.equal(followUpTarget({...mail,subject:'Hi\nCC: other'},'one'),undefined);
  assert.deepEqual(target.request,{kind:'email',recipient:'casey@example.test',body:''});
  assert.deepEqual(Object.keys(target).sort(),['destination','fromAddress','mailAccount','request','subject']);
  assert.equal(matchesReview(target,target,500),false);
  assert.equal(sameFollowUp(mail,{...mail,destination:{...mail.destination,address:'new@example.test'}}),false);
});
test('only the current reviewed object can submit and it cannot outlive a scheduled time',()=>{
  assert.equal(matchesReview(mail,mail,500),true);
  assert.equal(matchesReview(mail,{...mail},500),false);
  assert.equal(matchesReview(mail,mail,600),false);
  assert.equal(draftObservation(mail,false).stage,'schedule review');
  assert.equal(draftObservation(mail,false,true).stage,'dismissed');
  const sms={...mail,sendAt:undefined,request:{kind:'sms',body:'Hi',draftOnly:true}};
  assert.equal(draftObservation(sms,true).stage,'app review');
  assert.equal(draftObservation({...sms,request:{...sms.request,draftOnly:false}},true).stage,'review');
});
test('a wording revision cannot introduce an amount, replace a link or drop a time',()=>{
  assert.ok(preservesDraft('Tomorrow at 9:30','At 9:30 tomorrow'));
  assert.ok(!preservesDraft('Tomorrow at 9:30','Tomorrow'));
  assert.ok(!preservesDraft('Thanks','Thanks for ₹500'));
  assert.ok(!preservesDraft('See https://a.test','View https://b.test'));
});

test('a request to review or an approval for another channel never authorizes delivery',()=>{
  const call={...mail,request:{kind:'call',draftOnly:true}};
  for(const phrase of ['yes','go ahead','confirm','do that','place the call','send the message','open dialer'])
    assert.equal(reviewApproval(mail,phrase),undefined);
  assert.equal(reviewApproval(mail,'yes, send the email'),'direct');
  assert.equal(reviewApproval({...mail,notificationKey:undefined},'Open draft'),'composer');
  assert.equal(reviewApproval(call,'call now'),'composer');
  assert.equal(reviewApproval(call,'send it'),undefined);
  assert.equal(reviewApproval({...call,request:{kind:'call'}},'call now'),'direct');
});
