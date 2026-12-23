import test from 'node:test';
import assert from 'node:assert/strict';
import {allocationPlan,applyAllocation,restoreAllocation,perShare} from './allocation.ts';
import {checkedReply,replyPrompt,replyGrammar} from './semanticReply.ts';
const update=(text,prior,choice)=>{
  const p=allocationPlan(text,prior);
  return p&&applyAllocation(p,choice);
};
test('new budgets, Hindi totals and reordered operands survive independent corrections',()=>{
  const first=update('₹960 total, ₹180 for supplies, split the rest across 6 teams');
  assert.equal(first.each,130);
  const fewer=update('Ab sirf 4 teams',first.record);
  assert.equal(fewer.each,195);
  assert.equal(update('Now reserve ₹240 for supplies',fewer.record).each,180);
  assert.equal(update('Add ₹20 for supplies',fewer.record).each,190);
  assert.equal(update('कुल बजट अब ₹1000',fewer.record).each,205);
  const session=update('मेरे पास कुल ८० मिनट हैं, २० मिनट अभ्यास के लिए अलग रखो और बाकी ४ पाठ में बराबर बाँटो।');
  assert.equal(session.each,15);
  assert.equal(update('अभ्यास के लिए अब २४ मिनट',session.record).each,14);
  assert.equal(update('Allow 8 minutes for setup, 68 minutes total, split the rest across 5 workshops').each,12);
  assert.equal(update('Split ₹101 equally between 2 groups, reserve ₹10 for transport').each,45.5);
});
test('never infer totals from prose, incompatible units, impossible operands or a model-supplied answer',()=>{
  const a=update('₹930 total, ₹130 for materials, divide equally between 8 groups');
  for(const correction of ['Only 0 groups','Now 3.5 groups','Make materials 17 minutes','Add 900 rupees for materials',
    'What happened to 9 cities?','Pay ₹90 for materials','Now 3 groups','Make it 27','₹15 total, ₹60 for fees, share equally among 5 groups'])
    assert.equal(update(correction,a.record),undefined,correction);
  assert.equal(update('Now 4 groups',a.record,'200'),undefined);
  assert.equal(restoreAllocation(a.record,a.record.checked+900000),undefined);
  assert.equal(restoreAllocation({...a.record,count:{value:1,turn:900}}),undefined);
  assert.equal(perShare(a.record),100);
  const line='Each share is ₹100.';
  assert.equal(checkedReply(a,line),line);
  assert.equal(checkedReply({...a,each:101},'Each share is ₹101.'),undefined);
  for(const text of ['Each share is 100 minutes.','The total is ₹100.','Each share is ₹200.','100 rupees.'])
    assert.equal(checkedReply(a,text),undefined);
  assert.doesNotMatch(JSON.stringify(replyPrompt(a,'en')),/materials|930|130/);
});

test('Hindi quantities need the right subject and an intact predicate',()=>{
  const fact=update('100 minutes total, keep 20 minutes for introductions, split evenly across 5 talks');
  const good='प्रत्येक हिस्से को 16 मिनट मिलेंगे।';
  assert.equal(checkedReply(fact,good,Date.now(),'hi'),good);
  for(const line of ['उसे 16 मिनट में ॏक प्रति हिस्सा के साथ काम करना पड़ता है।','हर हिस्से के लिए 16 मिनट',
      'Each share has 16 minutes already spent.','Har hisse 16 minutes.'])
    assert.equal(checkedReply(fact,line,Date.now(),line.startsWith('Each')?'en':line.startsWith('Har')?'mixed':'hi'),undefined);
});

test('quantity grammar binds the computed amount with the unit and leaves syntax to inference',()=>{
  const fact=update('₹570 total, ₹90 for ink, split equally across 8 groups');
  assert.match(replyGrammar(fact,'hi'),/ 60 रुपये /);
  assert.match(replyGrammar(fact,'mixed'),/ 60 rupees /);
  for(const line of ['प्रति हिस्सा ॏ 60 रुपये है।','हर हिस्से को ॉ 60 रुपये मिलेंगे।'])
    assert.equal(checkedReply(fact,line,Date.now(),'hi'),undefined);
  const denial={kind:'failure',task:'Communication',state:'communication refused'};
  for(const line of ['Call nahi hai, information share karna nahi hai.','कॉल नहीं है और जानकारी साझा करना मना है।'])
    assert.equal(checkedReply(denial,line),undefined);
  const acknowledged='Calling aur information sharing ki permission nahi hai.';
  assert.equal(checkedReply(denial,acknowledged,Date.now(),'mixed'),acknowledged);
});

test('paired edits are atomic, scoped and never overwrite a different operand',()=>{
  const initial=update('₹1200 total, ₹240 for printing, split the rest equally across 8 teams');
  const old=initial.record;
  assert.equal(update('Change printing from ₹240 to ₹320',old).each,110);
  assert.equal(update('Make printing ₹280 instead of ₹240',old).each,115);
  assert.equal(update('Printing ke liye ab ₹240 ki jagah ₹400',old).each,100);
  assert.equal(update('अब ८ की जगह ४ teams हैं',old).each,240);
  const revision=update('Now printing ₹300 and only 6 teams',old,'reserved,count');
  assert.equal(revision.each,150);
  assert.equal(revision.record.reserved.turn,revision.record.count.turn);
  assert.equal(revision.record.total.turn,1);
  assert.equal(old.count.value,8);
  for(const input of ['Change printing from ₹300 to ₹360','Now 5 teams and 4 teams',
    'Change printing from 240 minutes to ₹320','Make printing ₹360 and 0 teams',
    'Change teams from 7 to 4','Add ₹80 for printing and 4 teams','Now ₹240 or ₹320 printing'])
    assert.equal(update(input,old),undefined,input);
  assert.equal(update('Now printing ₹300 and only 6 teams',old,'count,reserved'),undefined);
  assert.equal(update('Now printing ₹300 and only 6 teams',old,'unclear'),undefined);
});
test('spoken edits preserve operand provenance across serialization and topic changes',()=>{
  for(const input of ['Forty-five minutes total, twelve for a quiz, split what remains among three chapters',
    '45 total minutes, quiz 12 and 3 chapters']){
    const a=update(input);
    assert.equal(a.each,11);
    const b=update('Then quiz eighteen',restoreAllocation(JSON.parse(JSON.stringify(a.record))));
    assert.equal(b.each,9);
    const c=update('Then one chapter',b.record);
    assert.equal(c.each,27);
    assert.deepEqual([c.record.total.turn,c.record.reserved.turn,c.record.count.turn],[1,2,3]);
    assert.equal(update('Who wrote chapter three?',c.record),undefined);
    assert.equal(update('Now three hours for quiz',c.record),undefined);
  }
  const a=update('One hour and thirty minutes total, keep ten for rehearsal, divide the rest equally among four teams');
  assert.equal(a.each,20);
  assert.equal(update('Ab sirf do teams',a.record).each,40);
  const b=update('दो घंटे कुल, तीस मिनट अभ्यास के लिए अलग रखो, बाकी तीन पाठ में बराबर बाँटो');
  assert.equal(b.each,30);
  assert.equal(update('अब अभ्यास के लिए पंद्रह मिनट',b.record).each,35);
});
test('implied allocation needs evidence from both interpretation and arithmetic',()=>{
  const text='I have seventy minutes with ten minutes for introductions. What is left among five speakers?';
  assert.equal(update(text),undefined);
  assert.equal(update(text,undefined,'total,reserved,count').each,12);
  assert.equal(update(text,undefined,'count,total,reserved'),undefined);
  const fact=update('₹550 total, ₹50 for supplies, split equally across five classes');
  assert.equal(checkedReply(fact,'Har hisse ko 100 rupees milega.',Date.now(),'mixed'),undefined);
  assert.equal(checkedReply(fact,'Har hisse ko 100 rupees milenge.',Date.now(),'mixed'),'Har hisse ko 100 rupees milenge.');
});
test('allocation speech agrees with the head noun and the actual recipient',()=>{
  const a=update('80 minutes total, reserve 20 minutes for rehearsal, split evenly among two performers');
  const b=update('₹900 total, ₹100 for ink, divide the rest among four stalls');
  for(const [fact,text,lang] of [[a,'Har performer ke liye 30 minutes lagte hai.','mixed'],
    [b,'Har stall ke liye 200 rupees umeed hota hai.','mixed'],[b,'Har stall ke liye 200 rupees ke share hai.','mixed'],[b,'Stalls receive 200 rupees per item.','en'],
    [a,'Each coordinator gets 30 minutes.','en'],[b,'हर हिस्से को 200 रुपये मिलेगा।','hi'],
    [b,'हर हिस्से को 200 रुपये मिलेगा हैं।','hi'],[b,'हर हिस्से को 200 रुपये उम्मीद हैं।','hi']])
    assert.equal(checkedReply(fact,text,Date.now(),lang),undefined,text);
  for(const [fact,text,lang] of [[a,'प्रत्येक हिस्से के लिए 30 मिनट का समय मिलेगा।','hi'],
    [b,'Har stall ko 200 rupees milenge.','mixed'],
    [b,'हर हिस्से को 200 रुपये मिलेंगे।','hi'],[a,'Each performer gets 30 minutes.','en']])
    assert.equal(checkedReply(fact,text,Date.now(),lang),text);
});
test('grammatical number binds whole verb forms and forbids fused endings in both scripts',()=>{
  const a=update('110 minutes total, reserve 20 minutes for planning, split evenly among three teams');
  const one=update('10 minutes total, reserve 5 minutes for planning, split evenly among five teams');
  for(const [language,correct,bad,unit] of [
    ['mixed','Har team ko 30 minutes milenge.','Har team ko 30 minutes keliyeienge.','Har team ko 1 minute milega.'],
    ['hi','हर हिस्से को 30 मिनट मिलेंगे।','हर हिस्से को 30 मिनट मिलेगांगेंगे।','हर हिस्से को 1 मिनट मिलेगा।'],
  ]){
    const grammar=replyGrammar(a,language);
    assert.doesNotMatch(grammar,/syllable|\[a-z\]/);
    assert.match(grammar,/milenge|मिलेंगे/);
    assert.equal(checkedReply(a,correct,Date.now(),language),correct);
    assert.equal(checkedReply(a,bad,Date.now(),language),undefined);
    assert.equal(checkedReply(one,unit,Date.now(),language),unit);
    assert.equal(checkedReply(a,correct.replace('milenge','hain').replace('मिलेंगे','हैं'),Date.now(),language),undefined);
  }
});
test('relative budget edits use exact hundredths and reject lossy rounding',()=>{
  const initial=update('₹1.50 total, ₹0.10 for ink, split the rest equally across 4 teams');
  assert.equal(update('Add ₹0.20 for ink',initial.record).each,0.30);
  assert.equal(update('Add ₹0.2001 for ink',initial.record),undefined);
});
