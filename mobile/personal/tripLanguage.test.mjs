import test from 'node:test';
import assert from 'node:assert/strict';
import {searchTurn,searchQuery,reviewIssue,searchUrl,changedDetails} from './searchReview.ts';
import {inventoryGap,availabilityQuestion} from './tripLanguage.ts';
const now=new Date(2030,4,22,15);
const say=(q,trip=null)=>searchTurn(q,trip,now);
test('one-turn Hinglish route keeps local day, period, passenger count, class and total limit',()=>{
  const trip=say('Kal subah Delhi se Jaipur ki train dikhao do logon ke liye 3A 4,800 rupaye tak');
  assert.equal(searchQuery(trip),'Trains from Delhi to Jaipur 2030-05-23 morning 2 travellers 3A total budget INR 4800');
  const restored=JSON.parse(JSON.stringify(trip));
  const updated=say('Nahi, parso shaam',restored);
  assert.deepEqual(changedDetails(trip,updated),['Date','Time']);
  assert.equal(searchQuery(updated),'Trains from Delhi to Jaipur 2030-05-24 evening 2 travellers 3A total budget INR 4800');
  assert.equal(say('teen log',updated).travellers,3);
});
test('date and time do not become part of the station or city name',()=>{
  const trip=say('Compare flight fares from Kochi to New Delhi day after tomorrow under 18000 for three passengers in economy after 7 pm');
  assert.equal(searchQuery(trip),'Flights from Kochi to New Delhi 2030-05-24 after 7 PM 3 travellers Economy total budget INR 18000');
  const train=say('Mumbai se Pune kal shaam 6 baje ke baad train dikhao');
  assert.equal(searchQuery(train),'Trains from Mumbai to Pune 2030-05-23 after 6 PM 1 traveller');
  const issue=say('Find trains from Pune to Mumbai tomorrow under 3000 under 4000');
  assert.ok(reviewIssue(issue,now));
});
test('a private clause cannot be part of a handoff even after state restoration',()=>{
  const trip=say('Find flights from Delhi to Mumbai tomorrow');
  for(const to of ['Mumbai and send my notes','Mumbai PNR','Mumbai email','Mumbai OTP']){
    assert.match(reviewIssue({...trip,to},now),/personal/);
    assert.throws(()=>searchUrl({...trip,to},now));
  }
  assert.equal(availabilityQuestion('are there seats available'),true);
  assert.equal(availabilityQuestion('seat check karo'),true);
  assert.equal(availabilityQuestion('approve checkout'),false);
  assert.match(inventoryGap(trip,false),/can’t verify seats, baggage/);
  assert.match(inventoryGap({...trip,kind:'rail'},false),/waitlist/);
});

test('availability questions prepare a route without implying inventory or consent',()=>{
  const initial=say('Which trains are available from New Delhi to Lucknow tomorrow for two adults?');
  assert.equal(searchQuery(initial),'Trains from New Delhi to Lucknow 2030-05-23 2 travellers');
  assert.equal(say('Nahi, sleeper',initial).travelClass,'Sleeper');
  const pending=say('Check availability for flights from Pune to Kochi');
  assert.match(reviewIssue(pending,now),/day/);
  assert.equal(say('Nahi, to Chennai',pending).to,'Chennai');
});
