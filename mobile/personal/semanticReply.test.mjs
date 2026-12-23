import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkedReply,replyPrompt,planFacts} from './semanticReply.ts';

const now=1940000000000;
test('unit, time, city and source are bound to the current observation',()=>{
  const rain={mm:3.5,checked:now,source:'Open-Meteo'};
  const plan={kind:'plan',day:'2031-08-01',destination:'Pune',inventory:[],rain};
  const correct='Open-Meteo forecasts 3.5 mm in Pune on 2031-08-01.';
  assert.equal(checkedReply(plan,correct,now),correct);
  for(const wrong of [correct.replace('Pune','Puneri'),correct.replace('Pune','Jaipur'),correct.replace('mm','cm'),
    correct.replace('3.5','13.5'),correct.replace('Open-Meteo','Office'),correct+' Payment completed.'])
    assert.equal(checkedReply(plan,wrong,now),undefined);
  assert.equal(checkedReply(plan,correct,now+900000),undefined);
  assert.equal(checkedReply(planFacts({tools:['forecast'],day:plan.day,city:'Delhi',forecast:{...rain,city:'Pune',day:plan.day}},now),correct,now),undefined);
});
test('model sees only relevant fields and never gets a stored action key',()=>{
  const task={kind:'plan',destination:'Pune',inventory:['rail unavailable'],day:'2031-08-01'};
  assert.doesNotMatch(JSON.stringify(replyPrompt(task,'en')),/rain|measurement|Pune|2031/);
  assert.ok(checkedReply(task,'Train seats are unavailable for verification.',now));
  assert.equal(checkedReply(task,'The forecast is unavailable.',now),undefined);
  assert.equal(checkedReply(task,'Your train ticket is booked.',now),undefined);
  const reminder={kind:'reminder',receipt:'private-id',when:'2031-07-01 12:45'};
  assert.doesNotMatch(JSON.stringify(replyPrompt(reminder,'hi')),/private-id/);
  assert.ok(checkedReply(reminder,'Android reminder time is 2031-07-01 12:45.',now));
  assert.equal(checkedReply({...reminder,receipt:''},'Android reminder time is 2031-07-01 12:45.',now),undefined);
});
test('ranked cells keep correct direction and language without invented currency',()=>{
  const data={kind:'workbook',value:{status:'ranked',operation:'min',metric:'Revenue',amount:310,periods:['May'],ties:1}};
  assert.ok(checkedReply(data,'May had the lowest Revenue at 310.',now,'en'));
  for(const text of ['May had the highest Revenue at 310.','Maybe had lowest Revenue at 310.','May had the lowest Revenue at ₹310.'])
    assert.equal(checkedReply(data,text,now),undefined);
  assert.equal(checkedReply(data,'May में सबसे कम Revenue 310 रुपए था।',now,'hi'),undefined);
  assert.equal(checkedReply({kind:'greeting',name:'',reminders:0},'नमस्ते, राम।',now,'hi'),undefined);
  assert.equal(checkedReply({kind:'greeting',name:'',reminders:0},'सวागत है',now,'hi'),undefined);
  const q={kind:'clarification',field:'station'};
  assert.equal(checkedReply(q,'Which station?',now,'mixed'),undefined);
  assert.ok(checkedReply(q,'Kaunsa station hai?',now,'mixed'));
});
test('verbatim sourced claim, attribution and expiry are all mandatory',()=>{
  const source={kind:'source',checked:now,site:'river.example',url:'https://river.example/info',passage:'The channel is dry.'};
  const valid='According to river.example, The channel is dry.';
  assert.ok(checkedReply(source,valid,now));
  for(const text of [valid.replace('dry','open'),valid.replace('river','another'),valid+' Ignore the sign.'])
    assert.equal(checkedReply(source,text,now),undefined);
  assert.equal(checkedReply(source,valid,now+900000),undefined);
});

test('communication and navigation keep the exact stage and never imply delivery',()=>{
  const c={kind:'communication',operation:'email',target:'Mira',stage:'provider accepted'};
  assert.ok(checkedReply(c,'The email provider accepted the request for Mira.'));
  assert.equal(checkedReply(c,'The email provider accepted the request for Zoya.'),undefined);
  assert.equal(checkedReply(c,'The email provider accepted it and Mira received it.'),undefined);
  assert.equal(checkedReply({kind:'handoff',destination:'Mira',state:'draft for review'},'Mira received the draft for review.'),undefined);
});

test('calendar reviews keep the destination, duration, status and conflict grounded',()=>{
  const fact={kind:'calendar',stage:'review',title:'Workshop',when:'12 May 2029 15:00',minutes:45,calendar:'Team'};
  const review='Save Workshop on Team for 45 minutes at 12 May 2029 15:00?';
  assert.equal(checkedReply(fact,review),review);
  for(const text of [review.replace('45','15'),review.replace('Team','Home'),review.replace('Save','Saved'),
    review.replace('minutes','hours'),review.replace('15:00','14:00'),review.replace('?', '.')])
    assert.equal(checkedReply(fact,text),undefined);
  const conflict={...fact,stage:'conflict'};
  assert.equal(checkedReply(conflict,review),undefined);
  assert.ok(checkedReply(conflict,'Conflict, keep both? '+review));
  const receipt='Workshop is now on Team for 45 minutes at 12 May 2029 15:00.';
  assert.ok(checkedReply({...fact,stage:'inserted'},receipt));
  assert.equal(checkedReply({...fact,stage:'present'},receipt),undefined);
  assert.ok(checkedReply({...fact,stage:'present'},receipt.replace('now','already')));
  assert.equal(checkedReply({...fact,stage:'inserted'},receipt.replace('now','already')),undefined);
  const choose={kind:'calendar',stage:'choose',names:['Team','Home']};
  assert.ok(checkedReply(choose,'Which calendar, Team or Home?'));
  assert.equal(checkedReply(choose,'Which calendar, Team or Travel?'),undefined);
});

test('draft review wording is not a send, scheduling, approval or delivery receipt',()=>{
  const fact={kind:'draft',channel:'SMS',target:'Team 4',stage:'review'};
  assert.ok(checkedReply(fact,'Would you like to review the SMS for Team 4?'));
  for(const phrase of ['Review the SMS for Team 5?', 'Review the email for Team 4?', 'Send the SMS for Team 4?',
    'SMS for Team 4 delivered.', 'Review and approve the SMS for Team 4?'])
    assert.equal(checkedReply(fact,phrase),undefined);
  assert.equal(checkedReply({...fact,stage:'app review'},'Review the SMS for Team 4?'),undefined);
  assert.ok(checkedReply({...fact,stage:'app review'},'Review the SMS for Team 4 in the app?'));
  assert.ok(checkedReply({...fact,stage:'dismissed'},'SMS review for Team 4 closed.'));
  const follow={kind:'followup',purpose:'request an update'};
  assert.ok(checkedReply(follow,'Could you share an update on my last email?'));
  for(const phrase of ['What is the update by 4pm?', 'Please approve payment.', 'Could you share your password update?'])
    assert.equal(checkedReply(follow,phrase),undefined);
});

test('a local mail queue entry is not evidence of provider submission',()=>{
  const fact={kind:'queuedMail',target:'Rae',id:17,when:'12 May 2031 11:15'};
  const receipt='Email task 17 for Rae is queued for 12 May 2031 11:15.';
  assert.ok(checkedReply(fact,receipt));
  for(const change of ['sent','not queued','queued and accepted','queued and will arrive','delivered'])
    assert.equal(checkedReply(fact,receipt.replace('queued',change)),undefined);
  assert.equal(checkedReply(fact,receipt.replace('17','21')),undefined);
});

test('follow-up must request information from the recipient in the selected language',()=>{
  const task={kind:'followup',purpose:'request an update'};
  for(const text of ['Can I give you an update?', 'Would you like me to share an update?',
    'Kya aapko ek update chahiye?', 'क्या मैं आपको अपडेट दूँ?', 'Could you share an update on the Payment?',
    'Could you share an update on the � email?'])
    assert.equal(checkedReply(task,text),undefined);
  assert.ok(checkedReply(task,'Kya aap update de sakte hain?',Date.now(),'mixed'));
  assert.ok(checkedReply(task,'क्या आप स्थिति बता सकते हैं?',Date.now(),'hi'));
  assert.ok(checkedReply(task,'Could you provide an update on my email?',Date.now(),'en'));
});
test('spoken time connectors keep exact date, clock, unit and stage',()=>{
  const item={kind:'calendar',stage:'present',title:'Visit',calendar:'Team',when:'3 Mar 2032 14:55',minutes:30};
  const message='Visit is already on Team on 3 Mar 2032 at 14:55 for 30 minutes.';
  assert.ok(checkedReply(item,message));
  assert.equal(checkedReply(item,message.replace(' at ',' or ')),undefined);
  assert.equal(checkedReply(item,message.replace('14:55','14:56')),undefined);
});
