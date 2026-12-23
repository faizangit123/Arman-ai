import test from 'node:test';
import assert from 'node:assert/strict';
import {recipientAgreement,comparisonOrder} from './spokenForm.ts';

test('the finite verb must leave the reply with the addressee',()=>{
  for(const line of ['Kya aap meri mail par status de sakti hoon?',
    'Kya aap haal bata sakte hun?', 'क्या आप स्थिति बता सकती हूँ?', 'Aap bata sakte ho?'])
    assert.equal(recipientAgreement(line),false,line);
  for(const line of ['Kya aap pichhli mail ka haal bata sakti hain?',
    'क्या आप पिछली मेल की स्थिति बता सकते हैं?', 'Main jaanna chahta hoon, aap bata sakte hain?',
    'Could you tell me how the review is progressing?'])
    assert.equal(recipientAgreement(line),true,line);
});

test('preserve fronted numbers and natural pauses but reject a detached ranking',()=>{
  for(const line of ['March mein Entries thi sabse kam 456.', 'मई में लागत थी सबसे कम 456।'])
    assert.equal(comparisonOrder(line,456),false);
  for(const line of ['May mein 456 entries thi, sabse kam.', 'मार्च में सबसे कम लागत थी, 456।',
    'Sabse kam 456 entries March mein thi.', 'June mein Orders sabse kam 456 the.'])
    assert.equal(comparisonOrder(line,456),true);
});
