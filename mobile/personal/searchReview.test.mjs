import test from 'node:test';
import {strict as assert} from 'node:assert';
import {searchTurn,dayOfTravel,validDraft,reviewIssue,searchQuery,searchUrl,cityName,withDeparture,changedDetails} from './searchReview.ts';
const today=new Date(2030,4,22,15);
const trip=searchTurn('Find me a ticket to Dubai next Friday.',null,today);
test('A complete trip request keeps date, time and passenger count separate from the destination',()=>{
  const full=searchTurn('Find flights from Delhi to New York on Friday after six in the evening for 2 people',null,today);
  assert.deepEqual(full,{kind:'flight',from:'Delhi',to:'New York',day:'2030-05-24',time:'after 6 PM',travellers:2});
  assert.deepEqual(changedDetails(full,searchTurn('Actually Saturday',full,today)),['Date']);
  assert.deepEqual(changedDetails(full,searchTurn('from मुंबई',full,today)),['Departure']);
  assert.match(reviewIssue({...full,time:'6:30'},today),/morning or evening/);
});
test('A saved city fills only a missing departure and never overwrites a correction',()=>{
  assert.equal(cityName('  New   Delhi  '),'New Delhi');
  assert.equal(cityName('मुंबई'),'मुंबई');
  assert.equal(cityName('A & q=other'),'');
  assert.equal(cityName(42),'');
  const planned=withDeparture(trip,'Mumbai');
  assert.equal(planned.from,'Mumbai');
  assert.equal(trip.from,'');
  const corrected=searchTurn('From Chennai',planned,today);
  assert.equal(withDeparture(corrected,'Mumbai').from,'Chennai');
  assert.equal(withDeparture(trip,'').from,'');
  assert.deepEqual(withDeparture({kind:'web',query:'museum'},'Mumbai'),{kind:'web',query:'museum'});
});

test('Voice trip, short clarification and date correction preserve unrelated details',()=>{
  assert.equal(trip.day,'2030-05-24');
  assert.equal(trip.to,'Dubai');
  assert.match(reviewIssue(trip,today),/leaving/);
  const from=searchTurn('from New Delhi',trip,today);
  const time=searchTurn('After six.',from,today);
  assert.match(reviewIssue(time,today),/morning or evening/);
  const chosen=searchTurn('evening',time,today);
  const revised=searchTurn('Actually Saturday',JSON.parse(JSON.stringify(chosen)),today);
  assert.equal(searchQuery(revised),'Flights from New Delhi to Dubai 2030-05-25 after 6 PM 1 traveller');
  assert.equal(searchTurn('cancel trip',revised,today),null);
  assert.equal(searchTurn('Call my friend',revised,today),undefined);
});
test('Rail search keeps the route and changes only the reviewed terms',()=>{
  const train=searchTurn('Find train tickets from Delhi to Jaipur on Friday after six for two adults in 3A under ₹4,800',null,today);
  assert.equal(train.kind,'rail');
  assert.equal(train.travelClass,'3A');
  assert.equal(train.travellers,2);
  assert.match(reviewIssue(train,today),/morning or evening/);
  const chosen=searchTurn('evening',JSON.parse(JSON.stringify(train)),today);
  assert.equal(searchQuery(chosen),'Trains from Delhi to Jaipur 2030-05-24 after 6 PM 2 travellers 3A total budget INR 4800');
  const revised=searchTurn('actually sleeper',chosen,today);
  assert.deepEqual(changedDetails(chosen,revised),['Class']);
  const cheaper=searchTurn('3500 rupaye tak',revised,today);
  assert.deepEqual(changedDetails(revised,cheaper),['Total budget']);
  assert.equal(searchTurn('switch to flights',cheaper,today).travelClass,undefined);
  assert.equal(searchTurn('switch to flights',cheaper,today).budget,'3500');
  assert.equal(searchTurn('cancel train search',cheaper,today),null);
});

test('Hinglish rail request, saved departure, cabin and limit survive serialization',()=>{
  const rail=searchTurn('Mujhe Delhi se Mumbai ki train dikhao',null,today);
  assert.equal(rail.from,'Delhi');
  assert.equal(rail.to,'Mumbai');
  assert.equal(searchTurn('kal',rail,today).day,'2030-05-23');
  const first=searchTurn('Find flights to Dubai on Friday in premium economy for two passengers',null,today);
  const full=withDeparture(searchTurn('budget INR 1,20,000',first,today),'Bengaluru');
  assert.equal(full.travelClass,'Premium economy');
  assert.equal(full.budget,'120000');
  assert.equal(full.travellers,2);
  assert.equal(validDraft(JSON.parse(JSON.stringify(full))),true);
  assert.equal(new URL(searchUrl(full,today)).searchParams.get('q'),searchQuery(full));
  assert.throws(()=>searchUrl(searchTurn('budget 1,23',full,today),today));
  assert.throws(()=>searchUrl({...full,travelClass:'Sleeper'},today));
  assert.throws(()=>searchUrl({...full,budget:'100&extra=1'},today));
  assert.equal(validDraft({...full,budget:1500}),false);
  assert.equal(searchTurn('hold on',rail,today),undefined);
});

test('Hindi rail corrections keep the saved route and do not turn purchase requests into cities',()=>{
  const initial=searchTurn('मुझे दिल्ली से जयपुर की ट्रेन दिखाओ',null,today);
  const trip=['कल','३ यात्री','स्लीपर','शाम ६ के बाद','४८०० रुपये तक']
    .reduce((draft,turn)=>searchTurn(turn,draft,today),initial);
  assert.equal(searchQuery(trip),'Trains from दिल्ली to जयपुर 2030-05-23 after 6 PM 3 travellers Sleeper total budget INR 4800');
  for(const choice of ['book it','hold on','confirm booking','the second one','pay now','any discounts']){
    assert.equal(searchTurn(choice,{...trip,from:''},today),undefined);
  }
});

test('No invalid, past or incomplete travel request can open a browser',()=>{
  assert.equal(dayOfTravel('2030-02-30',today),'');
  assert.throws(()=>searchUrl(trip,today));
  const full=searchTurn('Show flights from Mumbai to Dubai on Friday',null,today);
  assert.equal(full.to,'Dubai');
  assert.equal(full.from,'Mumbai');
  assert.throws(()=>searchUrl(full,new Date(2030,5,3)));
  assert.throws(()=>searchUrl({...full,from:'dubai'},today));
  assert.ok(!validDraft({...full,travellers:0}));
  assert.ok(!validDraft({kind:'web',query:[]}));
  assert.equal(searchTurn('remember I like travel',null,today),undefined);
});
test('The reviewed query remains a single encoded Google search parameter',()=>{
  const v=searchTurn('Search the web for a & b #sample',null,today);
  const url=new URL(searchUrl(v,today));
  assert.equal(url.origin,'https://www.google.com');
  assert.deepEqual([...url.searchParams],[['q','a & b #sample']]);
  assert.equal(url.hash,'');
  assert.equal(searchTurn('Cancel',v,today),null);
});
