import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coordinate,missionTurn,restoreMission,reviseMission,missionCorrection} from './mission.ts';
import {forecastRain} from './forecastRain.ts';
import {parseSelection} from './conversationPlan.ts';

const now=+new Date(2030,6,5,12);
const day='2030-07-06',end=+new Date(2030,6,6,14);
const original='Arman, kal meri meeting ke baad Delhi jaana hai. Cheapest flight aur train compare karo, weather bhi check karna, aur agar baarish hogi toh umbrella ka reminder laga dena.';
const correction='Ruko, Delhi nahi, Jaipur. Aur sirf train.';
function rig(){
  const ctrl=new AbortController(),calls=[],scheduled=new Map(),saved=[];
  const hooks={
    signal:ctrl.signal,now:()=>now,
    save:async value=>{saved.push(JSON.stringify(value));},
    infer:async q=>({engine:'fixture',selection:{city:'Imaginary',from:'Miami',tools:['umbrella','flight','rail','agenda','forecast'],language:'en',day:'today'}}),
    progress:()=>{},
    agenda:async()=>{calls.push('agenda');return [{start:end-3600000,end}];},
    forecast:async(city,date)=>{calls.push(city);return {day:date,zone:'Asia/Kolkata',city,checked:now,mm:3,url:'fixture'};},
    availability:async mode=>{calls.push(mode);return mode+' inventory unavailable';},
    schedule:async(key,at,body)=>{calls.push('write');scheduled.set(key,{at,body});},
    readAlarm:async(key,at,body)=>scheduled.get(key)?.at===at&&scheduled.get(key).body===body,
  };
  const ask=(q,last)=>coordinate(q,last,'Pune',hooks);
  return {ctrl,hooks,calls,ask,saved,scheduled};
}
test('model cannot introduce a destination, expand scope, or unilaterally schedule a reminder',async()=>{
  assert.equal(parseSelection('{"tools":["send"]}'),undefined);
  assert.equal(missionTurn('What is the weather like and send this to dad?'),false);
  assert.equal(missionTurn('Find trains from Pune to Delhi tomorrow'),false);
  assert.equal(missionTurn('What are trains and how are they made?'),false);
  const {ask,calls}=rig();
  const row=await ask('Tomorrow after the meeting check flights to Austin, no weather or reminders');
  assert.equal(row.city,'Austin');
  assert.deepEqual([...row.tools].sort(),['agenda','flight']);
  assert.deepEqual(calls,['agenda','flight']);
});
test('correction drops flight, reuses calendar, replaces the city and verifies one reminder across restart',async()=>{
  const {calls,ask,saved}=rig();
  assert.equal(missionTurn(original),true);
  const a=await ask(original);
  assert.equal(a.city,'Delhi');
  assert.equal(a.from,'Pune');
  assert.equal(a.day,day);
  assert.equal(a.clock,undefined);
  assert.equal(missionCorrection(correction,a),true);
  const b=await ask(correction,restoreMission(saved.at(-1),now));
  assert.equal(b.city,'Jaipur');
  assert.deepEqual([...b.tools].sort(),['agenda','forecast','rail','umbrella']);
  assert.equal(b.id,a.id);
  assert.deepEqual(calls,['agenda','Delhi','rail','flight','Jaipur','rail']);
  const c=await ask('at 8 AM',b);
  assert.equal(c.alarm.state,'verified');
  assert.equal(c.alarm.at,+new Date(2030,6,6,8));
  const repeated=await ask('refresh my plan',restoreMission(saved.at(-1),now));
  assert.equal(repeated.alarm.state,'verified');
  const changed=await ask('Actually Indore, train only',repeated);
  assert.ok(changed.findings.includes('reminder.unchanged'));
  assert.equal(calls.filter(x=>x==='write').length,1);
});
test('forecast and itinerary conditions stay independent of permissions, failures and late results',async()=>{
  for(const mm of [0,-1,NaN,undefined]){
    const {ask,calls,hooks}=rig();
    hooks.agenda=async()=>{throw Error('denied');};
    hooks.forecast=async(city,day)=>({city,day,checked:now,mm});
    const result=await ask(original+' at 8 am');
    assert.ok(!calls.includes('write'));
    assert.ok(calls.includes('rail'));
  assert.ok(result.findings.includes('agenda.unavailable'));
  }
  const {ask,ctrl,hooks,calls}=rig();
  hooks.forecast=async(city,day)=>{ctrl.abort();return {city,day,mm:1,checked:now};};
  await assert.rejects(ask(original+' at 8 am'),/Interrupted/);
  assert.ok(!calls.includes('write'));
});
test('before dispatch the exact intent is durable and uncertain schedules are reconciled without replay',async()=>{
  const {ask,hooks,saved,calls}=rig();
  hooks.schedule=async()=>{calls.push('write');assert.equal(JSON.parse(saved.at(-1)).alarm.state,'pending');throw Error('denied');};
  const a=await ask(original+' at 7 pm');
  assert.equal(a.alarm.state,'unknown');
  await ask('refresh my plan',restoreMission(saved.at(-1),now));
  assert.equal(calls.filter(x=>x==='write').length,1);
});
test('Hindi condition and ambiguous calendar clarification retain scoped state',async()=>{
  const {ask,hooks}=rig();
  const plan=await ask('कल लखनऊ का मौसम बताओ। बारिश हो तो छाता लेने की याद दिलाना।');
  assert.equal(plan.city,'लखनऊ');
  assert.deepEqual([...plan.tools].sort(),['forecast','umbrella']);
  hooks.agenda=async()=>[{start:end-3600000,end},{start:end+1000,end:end+7200000}];
  const travel=await ask('Tomorrow after my appointment check rail and flights to Jaipur');
  assert.equal(travel.waitingFor,'meeting');
  const next=await ask('second meeting',travel);
  assert.equal(next.meeting.end,end+7200000);
  assert.equal(next.city,'Jaipur');
});
test('provider receives only city and coordinates and must return matching units, zone and day',async()=>{
  const signal=new AbortController().signal,queries=[];
  const body={timezone:'Asia/Kolkata',latitude:23,longitude:75,daily:{time:[day],rain_sum:[1.4],showers_sum:[.2]},daily_units:{rain_sum:'mm',showers_sum:'mm'}};
  const read=async(k,q)=>{
    queries.push(q);
    return {checked:now,json:JSON.stringify(k==='geocode'?{results:[{feature_code:'PPLA',name:'Testville',timezone:'Asia/Kolkata',latitude:23,longitude:75}]}:body)};
  };
  assert.equal((await forecastRain('Testville',day,signal,read)).mm,1.6);
  assert.deepEqual(queries,['Testville','23.000,75.000']);
  body.daily_units.rain_sum='inch';
  await assert.rejects(forecastRain('Testville',day,signal,read));
  await assert.rejects(forecastRain('Testville','2030-07-07',signal,read));
});

test('local reads and useful speech start before slow model output, and survive cancellation safely',async()=>{
  const {ask,hooks,ctrl,calls,saved}=rig();
  let notify;
  const first=new Promise(resolve=>{notify=resolve;});
  hooks.infer=()=>new Promise(()=>{});
  hooks.answer=notify;
  const turn=ask(original+' at 8 am');
  assert.ok(['agenda.found','forecast.found'].includes(await first));
  assert.ok(calls.includes('agenda')&&calls.includes('Delhi'));
  ctrl.abort();
  await assert.rejects(turn,/Interrupted/);
  assert.equal(restoreMission(saved[0],now).state,'paused');
  assert.ok(!calls.includes('write'));
});
test('no forecast, lost engine, restart, connection restored and exactly one receipt',async()=>{
  const {ask,hooks,calls,saved}=rig();
  const checked=hooks.forecast;
  hooks.infer=async()=>{throw Error('engine disconnected');};
  hooks.forecast=async()=>{throw Error('offline');};
  const row=await ask(original+' at 8 am');
  assert.equal(row.state,'waiting');
  assert.equal(row.meeting.end,end);
  assert.equal(row.alarm,undefined);
  assert.equal(row.forecast,undefined);
  assert.match(row.engine,/unavailable/);
  hooks.forecast=checked;
  const speech=[];
  hooks.answer=phrase=>speech.push(phrase);
  const resumed=await ask('refresh my plan',restoreMission(saved.at(-1),now));
  assert.deepEqual(resumed.findings.slice(0,speech.length),speech);
  assert.equal(resumed.alarm.state,'verified');
  await ask('refresh my plan',restoreMission(saved.at(-1),now));
  assert.equal(calls.filter(s=>s==='write').length,1);
  assert.equal(calls.filter(s=>s==='agenda').length,1);
  assert.equal(restoreMission(saved.at(-1),now+900000).forecast,undefined);
});
test('new utterances cannot silently supply a reminder time or retrieve a private phrase',async()=>{
  const {ask,calls}=rig();
  const row=await ask(original);
  assert.equal(missionTurn('My dinner is at 8 pm',row),false);
  assert.equal(missionTurn('Never remind me at 8 am',row),true);
  const result=await ask('Never remind me at 8 am',row);
  assert.ok(!result.tools.includes('umbrella')&&!calls.includes('write'));
  assert.equal(missionTurn('Weather in Delhi tomorrow, PNR 12345678'),false);
  assert.equal(missionTurn('Please check tomorrow’s weather in Ranchi. No need to set an alert.'),true);
});
test('city clarification, grounded model slot and new requests use the correct context',async()=>{
  const {ask,hooks}=rig();
  const missing=await ask('Check the weather tomorrow');
  assert.equal(missing.waitingFor,'city');
  assert.ok(!missionTurn('stop',missing));
  assert.ok(missionTurn('New Delhi',missing));
  const filled=await ask('New Delhi',missing);
  assert.equal(filled.city,'New Delhi');
  assert.equal(filled.id,missing.id);
  hooks.infer=async()=>({selection:{city:'Madurai',tools:['forecast'],language:'en'},engine:'test'});
  const next=await ask('Will it rain around Madurai tomorrow?',filled);
  assert.equal(next.forecast.city,'Madurai');
  const unrelated=await ask('Tomorrow will my appointment with Madurai have weather issues?');
  assert.equal(unrelated.city,'');
});
test('ambiguous weather waits for location, survives restart, and never uses the meeting ordinal',async()=>{
  const {ask,hooks,calls,saved}=rig();
  const {AmbiguousWeatherCity}=await import('./placeChoice.ts');
  const options=[{id:40,name:'Delhi',country:'India',code:'IN',region:'Delhi'},
    {id:21,name:'Delhi',country:'United States',code:'US',region:'New York'}];
  hooks.forecast=async(city,day,signal,choice)=>{
    if(!choice)throw new AmbiguousWeatherCity(options);
    assert.equal(choice.id,40);
    return {city,day,checked:now,mm:5,zone:'Asia/Kolkata',url:'fixture'};
  };
  const first=await ask(original+' at 8 am');
  assert.equal(first.waitingFor,'location');
  assert.equal(first.alarm,undefined);
  assert.ok(first.locations.some(place=>place.code==='IN'));
  const prior=restoreMission(saved.at(-1),now);
  assert.ok(missionTurn('India',prior));
  const selected=await ask('first',prior);
  assert.equal(selected.location.id,40);
  assert.equal(selected.meeting.end,end);
  assert.equal(selected.alarm.state,'verified');
  assert.equal(calls.filter(s=>s==='agenda').length,1);
  assert.equal(calls.filter(s=>s==='write').length,1);
  assert.equal(reviseMission(correction,selected,undefined,'fixture','',now).location,undefined);
});

test('spoken clock slots work in three registers and repeating the initial goal reconciles the same receipt',async()=>{
  for(const time of ['at eight a.m.', 'subah aath baje','सुबह आठ बजे']){
    const {ask,calls,saved,hooks}=rig();
    const row=await ask(original);
    assert.equal(missionTurn(time,row),true);
    const result=await ask(time,row);
    assert.equal(result.clock,'08:00');
    assert.equal(result.alarm.state,'verified');
    hooks.now=()=>now+5000;
    const repeat=await ask(original+' at 8 am',restoreMission(saved.at(-1),now+5000));
    assert.equal(repeat.alarm.key,result.alarm.key);
    assert.equal(calls.filter(x=>x==='write').length,1);
  }
});
test('a calendar refusal suppresses local reads and a later date is not tomorrow',async()=>{
  const {ask,calls}=rig();
  const result=await ask('Do not access my calendar. Compare trains and flights to Kochi the day after tomorrow.');
  assert.equal(result.day,'2030-07-07');
  assert.ok(!calls.includes('agenda'));
});
test('mixed trip infers the rain dependency without reminder authority',async()=>{
  const {ask,calls,hooks}=rig();
  hooks.infer=async()=>({engine:'fixture',selection:{tools:['agenda','rail','flight','forecast','umbrella'],
    day:'tomorrow',city:'Jaipur',from:'',language:'en'}});
  const text='After my meeting tomorrow, compare flights and trains to Jaipur and tell me if I need an umbrella';
  assert.ok(missionTurn(text));
  const job=await ask(text);
  assert.deepEqual([...job.tools].sort(),['agenda','flight','forecast','rail']);
  assert.equal(calls.filter(x=>x==='Jaipur').length,1);
  assert.ok(job.advice&&job.forecast.mm>0&&job.findings.includes('forecast.found'));
  assert.equal(job.alarm,undefined);
  assert.ok(!calls.includes('write'));
});
test('contextual exposure request reads only the current city and never borrows a write',async()=>{
  const {ask,calls}=rig();
  const trip=await ask('Tomorrow after the meeting compare flights and trains to Jaipur');
  calls.length=0;
  for(const q of ['Will I need an umbrella?','Kya chhatri leke jaun?','क्या छाता ले जाऊँ?']){
    assert.equal(missionTurn(q,trip),true);
    const result=await ask(q,trip);
    assert.equal(result.forecast.city,'Jaipur');
    assert.equal(result.forecast.day,trip.day);
    assert.equal(result.alarm,undefined);
  }
  assert.deepEqual(calls,['Jaipur','Jaipur','Jaipur']);
  const missing=await ask('Will I need an umbrella?');
  assert.equal(missing.waitingFor,'city');
  assert.deepEqual(missing.findings,[]);
});
test('quoted, explanatory and refused lookups do not dispatch even with a confident proposal',async()=>{
  const {ask,calls}=rig();
  const trip=await ask('Tomorrow compare trains and flights to Jaipur');
  calls.length=0;
  for(const text of ["I'd rather stay dry, but don't look anything up.",'Translate “Will I need an umbrella?”',
    'Explain why an umbrella works', 'उदाहरण के लिए क्या छाता चाहिए?', 'Online mat dekho. Chhatri chahiye kya?']){
    assert.equal(missionTurn(text,trip,{outcome:'exposure',tools:['forecast'],evidence:text}),false);
    await assert.rejects(ask(text,trip),/excluded/);
  }
  assert.deepEqual(calls,[]);
});
test('a late, grounded semantic decision adds the missing read once with no effect',async()=>{
  const {ask,calls,hooks}=rig();
  const request='After my meeting tomorrow compare flights and trains to Jaipur. Will the open terrace work for lunch?';
  hooks.infer=async()=>({engine:'fixture',selection:{tools:['forecast','umbrella'],outcome:'exposure',
    evidence:'open terrace work for lunch',city:'Jaipur',from:'',language:'en',day:'tomorrow'}});
  const result=await ask(request);
  assert.equal(result.forecast.city,'Jaipur');
  assert.deepEqual([...calls].sort(),['Jaipur','agenda','flight','rail']);
  assert.equal(result.alarm,undefined);
});
test('explicit withdrawal removes reminder authority without cancelling a real notification',async()=>{
  const {ask,calls}=rig();
  const trip=await ask(original);
  const next=await ask('Actually, just tell me.',trip);
  assert.ok(!next.tools.includes('umbrella'));
  assert.ok(!calls.includes('write'));
  assert.ok(next.findings.includes('reminder.withdrawn'));
});

test('active workbook derives a result from local rows, asks about multiple metrics and preserves the file',async()=>{
  const {workbookQuestion}=await import('./contextFacts.ts');
  const doc={name:'Example',type:'xlsx',body:'Month\tExpense\nJune\t500\nMay\t700\nJune\t300'};
  const snapshot=JSON.stringify(doc);
  const text='Which month hurt us most?';
  assert.equal(workbookQuestion(text,undefined),undefined);
  assert.deepEqual(workbookQuestion(text,doc).periods,['June']);assert.equal(workbookQuestion(text,doc).amount,800);
  assert.equal(JSON.stringify(doc),snapshot);
  assert.equal(workbookQuestion(text,{...doc,body:'Month\tExpense\tProfit\nMay\t100\t80'}).status,'metric required');
  assert.equal(workbookQuestion(text,{...doc,body:'Month\tExpense\nMay\t=SUM(D4:D5)'}).status,'invalid cells');
  assert.equal(workbookQuestion('Delete the worst month?',doc),undefined);
});
test('a pending conditional follow-up can be withdrawn without granting any effect',async()=>{
  const {ask,calls}=rig();
  const trip=await ask('Tomorrow compare flights and trains to Jaipur');
  const advice=await ask('Will I need an umbrella?',trip);
  const q='If rain is likely, remind me at eight.';
  assert.ok(missionTurn(q,advice));
  const waiting=await ask(q,advice);
  assert.equal(waiting.waitingFor,'clock');
  const cancel=await ask('Actually, just tell me.',waiting);
  assert.equal(cancel.tools.includes('umbrella'),false);
  assert.ok(!calls.includes('write'));
});
test('reviewed city control uses one provider identifier without another inference or additional tools',async()=>{
  const {calls,ask,hooks}=rig();
  const old=await ask('Weather in Jaipur tomorrow');
  old.locations=[{id:83,name:'Jaipur',region:'Rajasthan',country:'India',code:'IN'}];
  calls.length=0;
  hooks.infer=async()=>{calls.push('infer');throw Error('Unexpected inference');};
  hooks.forecast=async(city,date,signal,place)=>{calls.push(place.id);return {city,day:date,checked:now,mm:0};};
  hooks.control={kind:'choose',id:82};
  await assert.rejects(ask('',old),/Expired/);
  assert.deepEqual(calls,[]);
  hooks.control.id=83;
  const revised=await ask('',old);
  assert.deepEqual(calls,[83]);assert.equal(revised.version,old.version+1);
  assert.deepEqual(revised.tools,old.tools);
  hooks.control={kind:'refresh'};
  await assert.rejects(ask('also add a reminder',revised),/Conflicting/);
  await ask('',revised);
  assert.deepEqual(calls,[83,83]);
});
