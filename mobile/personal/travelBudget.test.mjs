import test from 'node:test';
import assert from 'node:assert/strict';
import {travelBudget,travelBudgetEmpty,saveInNewFolder} from './travelBudget.ts';
import {normalizeTurn} from './companionLogic.ts';

const ask=(q,draft)=>travelBudget(normalizeTurn(q),draft,false);
const blank=ask('Create a travel budget').draft;

test('Travel costs stay in fixed cells and the corrected total uses paise',()=>{
  assert.ok(travelBudgetEmpty(blank));
  const first=ask('food 0.10, train ₹2,500.20 and hotel 5,000',blank).draft;
  assert.match(first.body,/Total\t7500.3$/);
  const corrected=ask('B3 ko 4800 kar do',first).draft;
  assert.equal(corrected.body,'Category\tAmount (INR)\nTransport\t2500.2\nLodging\t4800\nFood\t0.1\nOther\t\nTotal\t7300.3');
  assert.match(first.body,/Lodging\t5000/);
  assert.equal(ask('B3 ko 4800 kar do',undefined),undefined);
  assert.equal(ask('open clock',corrected),undefined);
});

test('Hindi costs and corrections preserve unspecified rows',()=>{
  const start=ask('यात्रा का बजट बनाओ').draft;
  const hotel=ask('होटल ५२०० और खाना ८००',start).draft;
  const changed=ask('B ३ को ४८०० कर दो',hotel).draft;
  assert.match(changed.body,/Transport\t\nLodging\t4800\nFood\t800\nOther\t\nTotal\t5600$/);
  assert.equal(travelBudgetEmpty(ask('food 0',blank).draft),false);
});

test('Reject ambiguous, foreign, nonnumeric and structural edits atomically',()=>{
  for(const input of ['hotel 100, stay 200','train 100, hotel USD 200','food 50, taxi 300',
    'hotel 4,80','food 1.234','set B3 to =1+1','change cell B6 to 30','set A4 to 1','hotel -2']){
    assert.equal(ask(input,blank)?.draft,undefined,input);
    assert.ok(travelBudgetEmpty(blank));
  }
});

test('Spoken addresses and amounts are parsed only as complete values',()=>{
  const draft=ask('train two thousand five hundred and hotel five thousand and food eight hundred and fifty',blank).draft;
  assert.match(draft.body,/Total\t8350$/);
  assert.match(ask('B three ko chaar hazaar aath sau kar do',draft).draft.body,/Lodging\t4800/);
  assert.match(ask('B तीन को चार हजार आठ सौ कर दो',draft).draft.body,/Total\t8150$/);
  assert.match(ask('set B three to forty-eight hundred',draft).draft.body,/Total\t8150$/);
  for(const bad of ['hotel about five thousand','hotel one hundred and','food one thousand eleven hundred',
    'food one hundred hundred','hotel 500 dollars','hotel two fifty','set B three to minus ten'])
    assert.equal(ask(bad,draft).draft,undefined,bad);
});

test('Combined save requires an explicit folder and save instruction',()=>{
  for(const phrase of ['Trips folder bana ke wahin save karo','create a folder Trips and save it there',
    'Trips फोल्डर बनाकर वहीं सेव करो'])assert.equal(saveInNewFolder(phrase),'Trips');
  assert.equal(saveInNewFolder('create a folder Trips'),undefined);
  assert.equal(saveInNewFolder('save in Trips'),undefined);
});
