import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parallelReads} from './parallelReads.ts';
import {researchGroup,groupAction,restoreGroup,groupProgress,runGroup} from './researchGroup.ts';
import {executeReads,newReadTask} from './readTask.ts';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
function gate(){
  let release;
  const pending=new Promise(resolve=>{release=resolve;});
  return {pending,release};
}
const queries=n=>Array.from({length:n},(_,i)=>'What is planet '+(i+1)+'?').join(' ');
const report=query=>({query,selected:0,status:[],items:[{site:'study.edu',url:'https://study.edu/planet',title:'Test',
  passage:'A test passage for '+query.terms+'.',checked:Date.now()}]});
const base=()=>({signal:new AbortController().signal,progress(){},save:async()=>{},fetch:async query=>report(query)});

test('separate English and Hinglish questions, preserve compound subjects and skip duplicate reads',()=>{
  const input='What is thermal inertia and how does gravity work?';
  assert.deepEqual(researchGroup(input).rows.map(r=>r.query.terms),['thermal inertia','gravity work']);
  const mixed=researchGroup('Gravity kya hai? Aur thermal inertia kya hai?');
  assert.equal(mixed.rows.length,2);
  assert.ok(mixed.rows.every(r=>r.query.mixed));
  assert.equal(researchGroup('What is research and development?'),undefined);
  assert.equal(researchGroup('What is gravity? What is gravity?').rows.length,1);
  assert.equal(groupAction('read question two'),1);
  assert.equal(groupAction('sawaal teen batao'),2);
  assert.equal(groupAction('question 100'),99);
  assert.equal(groupAction('resume research'),'retry');
});
test('a batch cannot repurpose private requests, conditional instructions, writes or dependent references',()=>{
  for(const s of ['What is iron? And what is my password?', 'What is iron? Send it to Alex',
      'What is iron? How much does it cost?', 'What is iron? Open a bank account',
      'What is iron? What is my next meeting?', 'What is iron? If so, what is steel?',queries(101)]){
    assert.equal(researchGroup(s),undefined,s.slice(0,40));
  }
  assert.equal(restoreGroup({selected:0,rows:[{query:{terms:'my email',mixed:false}}]}),null);
});
test('100 questions, 3 live workers, stable ordering, 100 streamed updates, evidence recovery',async()=>{
  const group=researchGroup(queries(100));
  let active=0,peak=0,saved,events=[];
  await runGroup(group,{...base(),fetch:async q=>{
    active++;peak=Math.max(peak,active);
    await tick();active--;return report(q);
  },progress:done=>events.push(done),save:async g=>{saved=JSON.stringify(g);}});
  assert.equal(peak,3);
  assert.deepEqual(events,Array.from({length:100},(_,i)=>i+1));
  assert.deepEqual(restoreGroup(JSON.parse(saved)),group);
  assert.equal(group.rows[99].report.query.terms,'planet 100');
  assert.equal(groupProgress(group).ready,100);
  assert.equal(groupProgress(group).remaining,0);
});
test('faster results arrive first, failed questions retry without repeating successful ones',async()=>{
  const group=researchGroup(queries(3)),first=gate(),seen=[];
  const work=runGroup(group,{...base(),fetch:async q=>{
    if(q.terms==='planet 1')await first.pending;
    if(q.terms==='planet 2')throw Error('private provider error');
    return report(q);
  },progress:(n,_,state)=>seen.push(state)});
  await tick();
  assert.equal(seen[0].rows[0].report,undefined);
  first.release();await work;
  assert.equal(groupProgress(group).ready,2);
  assert.equal(groupProgress(group).remaining,1);
  const calls=[];
  await runGroup(group,{...base(),fetch:async q=>{calls.push(q.terms);return report(q);}});
  assert.deepEqual(calls,['planet 2']);
  assert.equal(group.rows[0].report.query.terms,'planet 1');
});
test('offline stops dispatch and cancellation discards late replies',async()=>{
  for(const stop of [true,false]){
    const controller=new AbortController(),group=researchGroup(queries(20));
    let calls=0;
    await runGroup(group,{...base(),signal:controller.signal,fetch:async q=>{
      calls++;await tick();
      if(stop)controller.abort();
      return {query:q,status:['offline'],items:[],selected:0};
    }});
    assert.equal(calls,3);
    assert.equal(group.rows.filter(r=>r.report).length,stop?0:3);
  }
});
test('permission lanes serialize calendar tasks while other requested reads run immediately',async()=>{
  const group=newReadTask(['todayAgenda','tomorrowAgenda','clock','notes']);
  const first=gate(),started=[],saves=[];
  const done=executeReads(group,{cancelled:()=>false,progress(){},
    save:async item=>{saves.push(item);await tick();},
    read:async step=>{started.push(step);if(step==='todayAgenda')await first.pending;return step;}});
  await tick();
  assert.deepEqual(started,['todayAgenda','clock','notes']);
  first.release();await done;
  assert.equal(started.at(-1),'tomorrowAgenda');
  assert.deepEqual(saves.at(-1).results,group.results);
  assert.equal(Object.keys(saves[0].results).length,1);
});
test('worker failure drains active jobs without starting the next queued job',async()=>{
  let finished=false;
  const calls=[];
  await assert.rejects(parallelReads([1,2,3],{workers:2,stopped:()=>false,run:async n=>{
    calls.push(n);if(n===1)throw Error('storage');await tick();finished=true;
  }}),/storage/);
  assert.deepEqual(calls,[1,2]);assert.equal(finished,true);
});

import {mixedReads} from './researchGroup.ts';
test('mixed tasks isolate explicit local checks from each public question',()=>{
  const plan=mixedReads('What is ocean acidification and my reminders and what time is it?');
  assert.deepEqual(plan.phone,['reminders','clock']);
  assert.deepEqual(plan.group.rows.map(row=>row.query.terms),['ocean acidification']);
  const hi=mixedReads('Meri agli meeting aur coral bleaching kya hai aur mere reminders');
  assert.deepEqual(hi.phone,['nextMeeting','reminders']);
  assert.deepEqual(hi.group.rows.map(item=>item.query),[{terms:'coral bleaching',mixed:true,definition:true}]);
  const group=mixedReads('What is rainfall and what is humidity and my notes');
  assert.deepEqual(group.group.rows.map(r=>r.query.terms),['rainfall','humidity']);
});
test('ambiguous and dependent work never falls through to mixed execution',()=>{
  for(const text of ['What is air pressure and text Priya','My reminders and what is my account balance',
    'My calendar and look up its address','My reminders and then explain rainfall','My notes and research rainfall and send it',
    'What is gravity and my unread mail','What is a fossil and my notes and a private thing'])
    assert.equal(mixedReads(text),undefined,text);
});

import {briefingReads} from './devicePlan.ts';
test('Hinglish briefing keeps private sources local in spoken order and rejects extra instructions',()=>{
  assert.deepEqual(briefingReads('Meri agli meeting aur mere reminders aur abhi ka time batao'),['nextMeeting','reminders','clock']);
  assert.deepEqual(briefingReads('Arman, aaj ka schedule, kal ka calendar aur notes dikhao'),['todayAgenda','tomorrowAgenda','notes']);
  for(const q of ['Mere notes aur messages bhejo','Meeting aur time batao agar free ho','Unread email from Raj aur notes','Mere notes aur reminders mat padho'])
    assert.deepEqual(briefingReads(q),[]);
});
test('halt a group even if the native service never resolves',async()=>{
  const group=researchGroup(queries(8)),controller=new AbortController();
  const gate1=gate();
  const ready=runGroup(group,{...base(),signal:controller.signal,fetch:()=>gate1.pending});
  await tick();controller.abort();await ready;
  assert.equal(group.rows.filter(x=>x.report).length,0);
});
test('completed questions are excluded from retry and wrong answers cannot bind to another query',async()=>{
  const group=researchGroup(queries(2));
  await runGroup(group,{...base(),fetch:async query=>report(query===group.rows[0].query?{terms:'other',mixed:false}:query)});
  assert.equal(group.rows[0].report.items.length,0);
  assert.deepEqual(group.rows[0].report.status,['unavailable']);
  assert.equal(group.rows[1].report.items.length,1);
  assert.equal(group.selected,1);
  assert.ok(!JSON.stringify(group).includes('other'));
  const wrong=researchGroup(queries(2));wrong.rows[1].report=report(wrong.rows[0].query);
  assert.equal(restoreGroup(wrong),null);
});

test('two subject-first Hinglish clauses are independent, personal clauses are withheld',async()=>{
  const {webTurn}=await import('./webResearch.ts');
  const group=researchGroup('Tides kya hain aur monsoon kab aata hai');
  assert.deepEqual(group.rows.map(r=>r.query.terms),['tides','monsoon aata']);
  for(const q of ['Tides kya hain aur meri meeting kab hai','तारे क्या हैं और मेरी बैठक कब है']){
    assert.equal(researchGroup(q),undefined);
    assert.equal(webTurn(q),undefined);
  }
});

test('an invalid group cannot turn into a combined web lookup',async()=>{
  const {webTurn}=await import('./webResearch.ts');
  for(const text of ['What is gravity and what is its mass','What is heat; forward the answer','Explain light? Send the report']){
    assert.equal(researchGroup(text),undefined);
    assert.equal(webTurn(text),undefined);
  }
  assert.equal(researchGroup('What is gravity and what is friction').rows.length,2);
});
