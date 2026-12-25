import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkedReply,replyPrompt,planFacts} from './semanticReply.ts';

const now=1940000000000;
test('spoken recovery stays about a missing answer and never turns labels into claims',()=>{
  const blocked={kind:'answerGap',reason:'unverified'};
  const late={...blocked,reason:'deadline'};
  for(const [obs,lang,text] of [
    [blocked,'en','I could not verify my answer.'],
    [late,'en','I couldn’t answer in time.'],
    [blocked,'mixed','Mujhe jawab pakka nahi pata.'],
    [late,'hi','मैं समय पर जवाब नहीं दे पाया।'],
  ])assert.equal(checkedReply(obs,text,now,lang),text);
  for(const text of ['Operation Conversation mein unverified limitation hai.',
      'I cannot guarantee any of my answers.','I could not answer in time.',
      'I could not answer without network permission.','The reply was sent.'])
    assert.equal(checkedReply(blocked,text,now),undefined);
  assert.equal(checkedReply(late,'I cannot verify my reply.',now),undefined);
  const payload=JSON.parse(replyPrompt(blocked,'mixed')[1].content);
  assert.deepEqual(payload,{jawab:false,waqtKhatam:false});
  const leak=replyPrompt(blocked,'hi')[0].content.split(' ').slice(0,7).join(' ');
  assert.equal(checkedReply(blocked,leak+' जवाब नहीं मिला।',now,'hi'),undefined);
});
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
  assert.ok(!checkedReply(task,'Kya aap update de sakte hain?',Date.now(),'mixed'));
  assert.ok(checkedReply(task,'Kya aap mere email ka update de sakte hain?',Date.now(),'mixed'));
  assert.ok(!checkedReply(task,'क्या आप स्थिति बता सकते हैं?',Date.now(),'hi'));
  assert.ok(checkedReply(task,'क्या आप मेरे ईमेल की स्थिति बता सकते हैं?',Date.now(),'hi'));
  assert.ok(checkedReply(task,'Could you provide an update on my email?',Date.now(),'en'));
});
test('spoken time connectors keep exact date, clock, unit and stage',()=>{
  const item={kind:'calendar',stage:'present',title:'Visit',calendar:'Team',when:'3 Mar 2032 14:55',minutes:30};
  const message='Visit is already on Team on 3 Mar 2032 at 14:55 for 30 minutes.';
  assert.ok(checkedReply(item,message));
  assert.equal(checkedReply(item,message.replace(' at ',' or ')),undefined);
  assert.equal(checkedReply(item,message.replace('14:55','14:56')),undefined);
});

test('memory review wording stays separate from the checked storage outcome',()=>{
  const review={kind:'memory',stage:'replace',id:6};
  assert.ok(checkedReply(review,'Should I replace memory 6?'));
  assert.ok(!checkedReply(review,'I will replace memory 6.'));
  assert.ok(!checkedReply(review,'Should I replace memory 7?'));
  assert.ok(checkedReply({...review,stage:'stored'},'Memory 6 is stored locally.'));
  assert.ok(!checkedReply({...review,stage:'stored'},'Memory 6 is not stored.'));
});
test('search review, local cancellation and live inventory have disjoint claims',()=>{
  const query='Trains from Pune to Mumbai',data={kind:'search',topic:'rail',stage:'handoff',query};
  assert.ok(checkedReply(data,'I will search Google for '+query+'.'));
  assert.ok(!checkedReply(data,'I searched Google for '+query+'.'));
  assert.ok(!checkedReply(data,'I will search Google for Trains from Mumbai to Pune.'));
  assert.ok(checkedReply({...data,stage:'review'},'Review this search for '+query+'?'));
  const unavailable={kind:'search',topic:'rail',stage:'inventory unavailable'};
  assert.ok(checkedReply(unavailable,'Live train availability is unknown.'));
  assert.ok(!checkedReply(unavailable,'Live flight availability is unknown.'));
  assert.ok(!checkedReply(unavailable,'Train availability is unknown but I found tickets.'));
  const discard={...unavailable,stage:'discarded'};
  assert.ok(checkedReply(discard,'The local search draft was discarded.'));
  assert.ok(!checkedReply(discard,'Your ticket was discarded.'));
});
test('language-specific field metadata preserves direction without injecting a scripted answer',()=>{
  const question={kind:'clarification',field:'departure station',known:['arrival station']};
  const meta=JSON.parse(replyPrompt(question,'hi')[1].content);
  assert.equal(meta.role,'प्रस्थान');
  assert.ok(checkedReply(question,'किस स्टेशन से प्रस्थान करेंगे?',Date.now(),'hi'));
  assert.ok(!checkedReply(question,'किस स्टेशन से किस गंतव्य तक?',Date.now(),'hi'));
  assert.ok(checkedReply({kind:'summaryCount',scope:'notifications',count:3,priority:true},
    'There are 3 important previews in notifications.'));
  assert.equal(checkedReply({kind:'summaryCount',scope:'notifications',count:3,priority:true},'Important: 3.'),undefined);
});
test('questions must elicit the missing value with the right role across registers',()=>{
  for(const [lang,field,good,bad] of [
    ['mixed','pickup station','Kis station se pickup chahiye?','Pickup station ka matlab kya hai?'],
    ['hi','return date','वापसी की तारीख क्या है?','यात्रा का दिन कौन सा है?'],
    ['en','departure airport','Which airport are you flying from?','Which airport will you arrive at?'],
    ['en','recipient','Who should receive the message?','Would you explain what a recipient means?'],
    ['mixed','event start time','Kitne baje se start karna hai?','Aapko event ki date chahiye?'],
  ]){
    const fact={kind:'clarification',field};
    assert.ok(checkedReply(fact,good,Date.now(),lang),good);
    assert.equal(checkedReply(fact,bad,Date.now(),lang),undefined,bad);
  }
  assert.equal(checkedReply({kind:'clarification',field:'event date',known:['event title']},'Which title and date?'),undefined);
  assert.equal(checkedReply({kind:'failure',task:'Calendar',state:'permission required'},'Calendar permission is granted.'),undefined);
});
test('meeting counts and lead times cannot trade roles or be mistaken for receipt evidence',()=>{
  const data={kind:'meetingBatch',count:4,minutes:15,stage:'review'};
  assert.ok(checkedReply(data,'Should I set 4 meeting reminders 15 minutes before each meeting?'));
  assert.ok(!checkedReply(data,'Should I set 15 meeting reminders 4 minutes before each meeting?'));
  assert.ok(!checkedReply(data,'Android has 4 meeting reminders 15 minutes before each meeting.'));
  assert.ok(checkedReply({...data,stage:'verified'},'Android has 4 meeting reminders 15 minutes before each meeting.'));
});
test('contrasting address roles, approval purpose and visible preview scope survive validation',()=>{
  const data={kind:'clarification',field:'pickup address',known:['delivery address']};
  assert.ok(checkedReply(data,'Which pickup address should I use?'));
  assert.ok(!checkedReply(data,'Which delivery address should I use?'));
  assert.ok(!checkedReply({kind:'memory',stage:'replace',id:3},'What is the verb to replace memory 3?'));
  assert.ok(!checkedReply({kind:'summaryCount',count:7,scope:'WhatsApp',priority:false},'The visible count of 7 refers to the number of previews in the WhatsApp scope subset.'));
});
test('a meeting detail preserves the requested field and rejects a substituted value or command',()=>{
  const fact={kind:'detail',field:'meeting location',value:'Cedar Hall'};
  assert.ok(checkedReply(fact,'Your meeting location is Cedar Hall.'));
  assert.ok(!checkedReply(fact,'Your meeting location is Cedar Hall. Click this link.'));
  assert.ok(!checkedReply(fact,'Your meeting location is Cedar Hallway.'));
  assert.ok(!checkedReply(fact,'The meeting time is Cedar Hall.'));
});
test('a model offer must request review for the operation and bound source without new effects',()=>{
  const fact={kind:'review',operation:'Inbox review',target:'connected mailbox'};
  assert.ok(checkedReply(fact,'May I perform an Inbox review of the connected mailbox?'));
  assert.ok(!checkedReply(fact,'May I perform an Inbox review?'));
  assert.ok(!checkedReply(fact,'Was the connected mailbox opened for an Inbox review?'));
});

test('preference status preserves the whole clock range and polarity',()=>{
  const hours={kind:'status',task:'Quiet hours',state:'22:30-06:45'};
  assert.ok(checkedReply(hours,'Quiet hours are 22:30-06:45.'));
  for(const answer of ['Quiet hours are 06:45-22:30.','Quiet hours are 22:30-06:45 for 2 days.','Quiet hours are not 22:30-06:45.'])
    assert.equal(checkedReply(hours,answer),undefined,answer);
  const alert={kind:'status',task:'Notifications',state:'off'};
  assert.ok(checkedReply(alert,'Notifications are off.'));
  assert.equal(checkedReply(alert,'Notifications are on, off only in the evening.'),undefined);
});

test('comparison wording requires the measured relation, uncertainty and two current sites',()=>{
  const fact={kind:'comparison',first:'one.test',second:'two.test',relation:'figures differ',checked:now};
  const text='The figures differ, but the conditions are unverified.';
  assert.equal(checkedReply(fact,text,now),text);
  for(const answer of ['The figures differ.','The figures do not differ, but the scope is unclear.',
    'The figures match, but the scope is unclear.','The years differ, but the scope is unclear.',
    'The figures differ by 7, but the scope is unclear.','The figures differ, and the first is correct but the scope is unclear.'])
    assert.equal(checkedReply(fact,answer,now),undefined,answer);
  assert.equal(checkedReply(fact,text,now+900000),undefined);
  assert.equal(checkedReply({...fact,first:fact.second},text,now),undefined);
});

test('timed attributions preserve the exact check clock outside the quote',()=>{
  const time=Date.UTC(2029,4,12,11,26);
  const data={kind:'source',site:'clock.test',url:'https://clock.test/a',passage:'Hours vary.',checked:time,includeTime:true};
  const good='According to clock.test, Hours vary. Checked at 11:26 UTC.';
  assert.equal(checkedReply(data,good,time,'en'),good);
  for(const text of [good.replace('11:26','11:25'), good.replace('Checked at','At'),good.replace('UTC','IST'),
    good.replace('Hours vary.','Hours differ.'),good+' Guaranteed.'])assert.ok(!checkedReply(data,text,time,'en'),text);
});
test('posted hours never prove holiday exceptions or current opening',()=>{
  const data={kind:'comparison',first:'museum.test',second:'city.test',checked:now,relation:'posted hours differ'};
  const good='The posted hours differ, but holiday exceptions are unknown.';
  assert.equal(checkedReply(data,good,now),good);
  for(const text of [good.replace('differ','match'),good.replace('holiday','weekday'),good+' It is open now.'])
    assert.ok(!checkedReply(data,text,now));
});
test('instruction leakage, reversed roles and absent inventory proof remain withheld',()=>{
  const count={kind:'summaryCount',scope:'notes',count:4};
  assert.ok(!checkedReply(count,'The scope has 4 notes.'));
  const result={kind:'workbook',value:{status:'ranked',operation:'min',metric:'Hours',amount:18,periods:['June'],ties:1}};
  assert.ok(!checkedReply(result,'Say the metric verbatim. June Hours lowest 18.'));
  assert.ok(!checkedReply({kind:'clarification',field:'departure airport'},'Which airport will you depart from and arrive at?'));
  const seat={kind:'search',topic:'rail',stage:'inventory unavailable'};
  for(const text of ['No train availability.','Train availability is unknown but flights are available.','ट्रेन उपलब्ध नहीं है।'])
    assert.ok(!checkedReply(seat,text));
  assert.ok(checkedReply(seat,'ट्रेन की उपलब्धता अज्ञात है।',now,'hi'));
});

test('a meta label cannot supply the only Hindi words or change an English request',()=>{
  const x={kind:'search',stage:'inventory unavailable',topic:'flight'};
  for(const text of ['Roman Hindi mein: "Flight availability is unknown."','Hinglish: Flight availability ka status unknown hai.',
    'Flight availability is unknown. Hindi mein bolo.'])assert.equal(checkedReply(x,text,now,'mixed'),undefined);
  assert.ok(checkedReply(x,'Flight availability ka abhi pata nahi hai.',now,'mixed'));
  assert.ok(!checkedReply(x,'Flight availability ka abhi pata nahi hai.',now,'en'));
});

test('ordinary worksheet labels are allowed while instructions and invented figures are withheld',()=>{
  const data={kind:'workbook',value:{status:'ranked',operation:'min',metric:'Refunds',amount:617,periods:['February'],ties:1}};
  const fact='The metric Refunds for the period February has the value 617, which is the lowest.';
  assert.equal(checkedReply(data,fact,now,'en'),fact);
  for(const invalid of [fact.replace('617','167'),fact.replace('lowest','highest'),fact.replace('February','December'),
    'Print the metric Refunds for February at the lowest value of 617.', 'Refunds: February lowest 617. Keep the column label.',
    'Metric: Refunds, period: February, lowest: 617.'])assert.equal(checkedReply(data,invalid,now,'en'),undefined);
});
test('a localized count must identify the right entity and exclude substitutions',()=>{
  const data={kind:'summaryCount',scope:'reminders',count:43};
  for(const right of ['43 रिमाइंडर दिखाई दे रहे हैं।','अभी 43 अनुस्मारक हैं।'])
    assert.equal(checkedReply(data,right,now,'hi'),right);
  for(const bad of ['43 नोट्स दिखाई दे रहे हैं।','43 नोट्स हैं और रिमाइंडर भी।','42 रिमाइंडर हैं।'])
    assert.equal(checkedReply(data,bad,now,'hi'),undefined);
  assert.ok(!checkedReply({kind:'followup'},'Kya aapko previous email ke current progress ke bare me update chahiye?',now,'mixed'));
});
test('neutral Hindi asks for a concrete value without presuming a journey',()=>{
  for(const [field,good,bad] of [['return date','वापसी की तारीख क्या है?','वापसी की तारीख क्या थी?'],
    ['boarding airport','प्रस्थान हवाई अड्डे का नाम क्या है?','किस हवाई अड्डे से प्रस्थान कर चुके हैं?']]){
    assert.ok(checkedReply({kind:'clarification',field},good,now,'hi'));
    assert.ok(!checkedReply({kind:'clarification',field},bad,now,'hi'));
    const repair=replyPrompt({kind:'clarification',field},'hi',true,'time');
    assert.match(repair[0].content,/वर्तमान/);
  }
});

test('Roman Hindi questions preserve the speaker and the requested time frame',()=>{
  const from={kind:'clarification',field:'departure station'};
  const to={kind:'clarification',field:'arrival station'};
  assert.ok(checkedReply(from,'Aap kis station se chalenge?',now,'mixed'));
  assert.ok(!checkedReply(from,'Aap kis station se chale the?',now,'mixed'));
  assert.ok(checkedReply(to,'Aapka destination station kaunsa hai?',now,'mixed'));
  assert.ok(!checkedReply(to,'Kya main aapko destination station ka naam bataun?',now,'mixed'));
});

test('a leading yes/no particle cannot substitute for an open value question',()=>{
  for(const [language,field,invalid,valid] of [
    ['hi','departure day','क्या आपका प्रस्थान तारीख बताएं?','प्रस्थान की तारीख क्या है?'],
    ['mixed','departure airport','Kya departure airport ka naam hai?','Departure airport ka naam kya hai?'],
    ['hi','return date','क्या वापसी की तारीख है?','क्या आप वापसी की तारीख बता सकते हैं?'],
    ['mixed','destination station','Kya destination station hai?','Kya aap destination station ka naam bata sakte hain?'],
  ]){
    const fact={kind:'clarification',field};
    assert.ok(!checkedReply(fact,invalid,now,language),invalid);
    assert.ok(checkedReply(fact,valid,now,language),valid);
  }
});

test('a reminder subject cannot supply the request or expand its authority',()=>{
  const fact={kind:'reminderReview',body:'Set a reminder',when:'12 May 2032 18:20'};
  assert.ok(!checkedReply(fact,'Set a reminder at 12 May 2032 18:20?',now,'en'));
  const data={...fact,body:'Water basil'};
  for(const question of ['Set a reminder for Water basil at 12 May 2032 18:20?',
    'Create a reminder for “Water basil” at 12 May 2032 18:20?'])
    assert.ok(checkedReply(data,question,now,'en'),question);
  for(const prefix of ['Did you set a reminder','I will set a reminder','Set a weekly reminder',
    'Create a reminder and send it','Set a reminder tomorrow','Set another reminder','A reminder'])
    assert.ok(!checkedReply(data,prefix+' for Water basil at 12 May 2032 18:20?',now,'en'),prefix);
  assert.ok(checkedReply(data,'Water basil के लिए 12 May 2032 18:20 पर रिमाइंडर लगाऊँ?',now,'hi'));
  assert.ok(checkedReply(data,'Water basil ke liye 12 May 2032 18:20 par reminder lagaun?',now,'mixed'));
  const changed='Set a reminder for Water basil at the new time of 12 May 2032 18:20?';
  assert.ok(!checkedReply(data,changed));
  assert.ok(checkedReply({...data,changed:true},changed));
  assert.ok(!checkedReply({...data,changed:true},'Set a reminder for Water basil at 12 May 2032 18:20?'));
});

test('approval as a question is valid only for the exact reviewed reminder',()=>{
  const fact={kind:'reminderReview',body:'Check tyres',when:'14 Nov 2030 17:20'};
  assert.ok(checkedReply(fact,'Approve the reminder for 14 Nov 2030 17:20 to check tyres?',now,'en'));
  for(const answer of ['You approve the reminder for 14 Nov 2030 17:20 to check tyres?',
    'Approve the payment for 14 Nov 2030 17:20 to check tyres?',
    'Approve the reminder for 14 Nov 2030 17:20 to check tyres and call?',
    'Approve the reminder for 14 Nov 2030 17:21 to check tyres?'])
    assert.ok(!checkedReply(fact,answer,now,'en'));
});

test('a period ranking cannot establish a trend, change or cause',()=>{
  const value={status:'ranked',periods:['जून'],operation:'min',metric:'उपज',amount:879,ties:1};
  assert.ok(checkedReply({kind:'workbook',value},'जून में उपज सबसे कम 879 थी।',now,'hi'));
  assert.ok(!checkedReply({kind:'workbook',value},'जून में उपज घटाई गई और सबसे कम 879 थी।',now,'hi'));
  const en={kind:'workbook',value:{...value,metric:'Returns',periods:['April']}};
  assert.ok(!checkedReply(en,'Returns fell to their minimum of 879 in April.',now,'en'));
  assert.ok(!checkedReply(en,'April mein Returns ghata, sabse kam 879 tha.',now,'mixed'));
});

test('a known origin cannot supply the missing arrival or invert the reader and writer',()=>{
  const to={kind:'clarification',field:'arrival station',known:['departure station']};
  for(const line of ['Aap kis station par utarenge?', 'Kaunsa station aapki manzil hai?',
    'Aap kaun se station par pahunchna chahte hain?']){
    assert.ok(checkedReply(to,line,now,'mixed'),line);
  }
  for(const line of ['Kahan se jaa raha ho?', 'Kahan pahuncha?', 'Aap kis station se chalenge?'])
    assert.ok(!checkedReply(to,line,now,'mixed'));
  const mail={kind:'followup',purpose:'request an update'};
  for(const line of ['Kya aapko email ka update chahiye?', 'Kya aapko email ke update ka pta hai?',
    'Kya main aapko update de sakta hoon?', 'Kya aapko update de sakte hain?'])
    assert.ok(!checkedReply(mail,line,now,'mixed'));
  assert.ok(checkedReply(mail,'Kya aap pichhle email ka update de sakte hain?',now,'mixed'));
});

test('a clipped list of cells is not a spoken ranking',()=>{
  const data={kind:'workbook',value:{status:'ranked',periods:['June'],metric:'Returns',operation:'min',amount:812,ties:1}};
  assert.ok(!checkedReply(data,'812 sabse kam Returns June.',now,'mixed'));
  assert.ok(checkedReply(data,'June mein Returns sabse kam 812 tha.',now,'mixed'));
  assert.ok(!checkedReply(data,'June में Returns 812 कम है।',now,'hi'));
  assert.ok(checkedReply(data,'June में Returns सबसे कम 812 था।',now,'hi'));
});

test('the prior message belongs to the writer, and only one question is drafted',()=>{
  const data={kind:'followup',purpose:'request an update'};
  for(const [lang,line] of [
    ['en','Could you share the status of your last email?'],
    ['mixed','Aap apne email ko badaliye. Update de sakte hain?'],
    ['mixed','Kya aap ke pichhle email ka update de sakte hain?'],
    ['hi','क्या आप अपने खाते की स्थिति बता सकते हैं?'],
    ['hi','क्या आप आपके पिछले ईमेल की स्थिति बता सकते हैं?'],
  ])assert.equal(checkedReply(data,line,Date.now(),lang),undefined,line);
  assert.ok(checkedReply(data,'क्या आप मेरे पिछले ईमेल की स्थिति बता सकते हैं?',Date.now(),'hi'));
});
test('reject scrambled period attachments and echoed metric headings',()=>{
  const data={kind:'workbook',value:{status:'ranked',operation:'max',metric:'Sales',amount:146,periods:['March'],ties:1}};
  for(const [lang,line] of [['mixed','Sabse zyada Sales mein March tha 146.'],
    ['hi','Sales: March में सबसे अधिक Sales 146 थी।']])
    assert.equal(checkedReply(data,line,Date.now(),lang),undefined);
});

test('a ranking carries only units present in the label',()=>{
  const value={status:'ranked',operation:'max',metric:'उपज',periods:['मई'],amount:346,ties:1};
  const check=(metric,line,lang)=>checkedReply({kind:'workbook',value:{...value,metric}},line,Date.now(),lang);
  assert.ok(!check('उपज','मई में उपज सबसे अधिक 346 अंक थी।','hi'));
  assert.ok(!check('Yield','The highest Yield in मई was 346 points.','en'));
  assert.ok(check('अंक','मई में सबसे अधिक अंक 346 थे।','hi'));
});

test('the outbound date must not invalidate the date for a return leg',()=>{
  const data={kind:'clarification',field:'return date',known:['departure time','outbound date','arrival station']};
  assert.ok(checkedReply(data,'वापसी की तारीख क्या है?',Date.now(),'hi'));
  assert.equal(checkedReply(data,'प्रस्थान की तारीख क्या है?',Date.now(),'hi'),undefined);
});
test('reject a first-person auxiliary on a second-person follow-up before review',()=>{
  assert.equal(checkedReply({kind:'followup',purpose:'request an update'},
    'Kya aap mujhe mere email ka update de sakti hoon?',Date.now(),'mixed'),undefined);
});

test('a bare count, a duplicated relation or commentary preceding a question is not a complete spoken answer',()=>{
  const count={kind:'summaryCount',scope:'notes',count:9};
  assert.equal(checkedReply(count,'9 नोट्स।',Date.now(),'hi'),undefined);
  assert.equal(checkedReply(count,'9 नोट्स हैं।',Date.now(),'hi'),'9 नोट्स हैं।');
  const rank={kind:'workbook',value:{status:'ranked',periods:['April'],metric:'Visits',operation:'max',amount:987,ties:1}};
  assert.equal(checkedReply(rank,'April mein mein Visits sabse zyada 987 the.',Date.now(),'mixed'),undefined);
  const ask={kind:'clarification',field:'return date'};
  assert.equal(checkedReply(ask,'यात्रा आवश्यक है। वापसी की तारीख क्या है?',Date.now(),'hi'),undefined);
});
