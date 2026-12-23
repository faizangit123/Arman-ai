import test from 'node:test';
import assert from 'node:assert/strict';
import {tripObservations} from './tripObservations.ts';
import {checkedReply} from './semanticReply.ts';
import {meaningCheck} from './meaningCheck.ts';

const now=Date.now();
const base={city:'Bhopal',from:'',day:'2031-08-19',tools:['rail','forecast'],findings:['rail.unavailable'],waitingFor:'departure'};
test('inventory and an origin question have separate checks without a current forecast',()=>{
  const [question,status,...other]=tripObservations(base,now);
  assert.equal(status.kind,'plan');
  assert.deepEqual(status.inventory,['rail unavailable']);
  assert.equal(status.missing,undefined);
  assert.deepEqual(other,[]);
  assert.deepEqual(question.known,['destination city','travel date']);
  const answer='What city are you departing from?';
  assert.ok(checkedReply(question,answer,now,'en'));
  assert.ok(meaningCheck(question,answer,'en'));
  assert.equal(checkedReply(question,'What city are you arriving in?',now,'en'),undefined);
});
test('a late forecast and unrelated reminder cannot leak into a correction question',()=>{
  const stale={city:base.city,day:base.day,checked:now-900000,mm:7};
  const alarm={key:'x',at:now+60000,city:'Kochi',state:'verified'};
  const [ask,...others]=tripObservations({...base,focus:['forecast'],forecast:stale,
    alarm,clock:'09:00',waitingFor:'location'},now);
  assert.equal(ask.kind,'clarification');
  assert.equal(ask.field,'destination location');
  assert.equal(others.length,0);
  assert.doesNotMatch(JSON.stringify(ask),/Bhopal|Kochi|2031/);
});
test('new evidence speaks before one missing field without replaying an inactive reminder',()=>{
  const forecast={city:base.city,day:base.day,checked:now-12,mm:5};
  const alarm={key:'verified-other',at:now+1000,city:base.city,state:'verified'};
  const rows=tripObservations({...base,forecast,alarm,clock:'09:00',focus:['forecast']},now);
  assert.deepEqual(rows.map(r=>r.kind),['plan','clarification']);
  assert.equal(rows[0].rain.mm,5);
  assert.equal(rows[0].missing,undefined);
});

test('only a future receipt matching the original alarm and exact local time can speak',()=>{
  const day=new Date(now+86400000*3).toISOString().slice(0,10);
  const at=Date.parse(day+'T10:32:00');
  const alarm={key:'rain-abcde-'+at,at,city:base.city,state:'verified'};
  const job={...base,id:'abcde',tools:['umbrella','forecast'],clock:'10:32',day,waitingFor:undefined,alarm};
  assert.equal(tripObservations(job,now)[0].receipt,alarm.key);
  assert.equal(tripObservations(job,now,true)[0].receipt,undefined);
  for(const patch of [{clock:'11:32'},{focus:['forecast']},{findings:['reminder.unchanged']},
    {alarm:{...alarm,key:'other'}},{alarm:{...alarm,state:'unknown'}}]){
    const facts=tripObservations({...job,...patch},now);
    assert.ok(!facts.some(f=>f.kind==='reminder'||f.reminder==='verified'));
  }
});

test('do not announce an availability check before a destination is known',()=>{
  const [ask,...rest]=tripObservations({...base,city:'',waitingFor:'city',findings:[]},now);
  assert.equal(ask.field,'destination city');
  assert.equal(rest.length,0);
});
