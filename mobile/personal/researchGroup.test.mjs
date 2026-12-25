import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parallelReads} from './parallelReads.ts';
import {researchGroup,groupAction,reviseQuestion,restoreGroup,groupProgress,researchExpiry,runGroup} from './researchGroup.ts';
import {beginBriefing,executeReads,newReadTask,receiptFor,restoreReads} from './readTask.ts';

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
test('editing a question drops the old evidence and cannot reuse private or dependent text',async()=>{
  const group=researchGroup(queries(3));
  await runGroup(group,base());
  const updated=reviseQuestion(group,1,'Why do eclipses happen?');
  assert.equal(updated.rows[1].report,undefined);
  assert.equal(updated.rows[0],group.rows[0]);
  assert.equal(updated.rows[2],group.rows[2]);
  assert.equal(group.rows[1].report.query.terms,'planet 2');
  const seen=[];
  await runGroup(updated,{...base(),only:1,fetch:async query=>{seen.push(query.terms);return report(query);}});
  assert.deepEqual(seen,['eclipses happen']);
  for(const query of ['Why is my account locked?', 'Why do they happen there?', 'What is planet 3?',
    'Why does it matter?', 'Read my notes and explain them', 'Where is the meeting?', 'How much is their share?'])
    assert.equal(reviseQuestion(group,1,query),undefined,query);
  assert.equal(restoreGroup({rows:[{...group.rows[1],paused:true}],selected:0}),null);
});
test('pause a running branch and a queued branch, restart and retry exactly one',async()=>{
  const group=researchGroup(queries(4)),slow=gate(),seen=[],signals=[];
  let pause,saved;
  const running=runGroup(group,{...base(),workers:1,bind:fn=>{pause=fn;},
    save:async state=>{saved=JSON.stringify(state);},
    fetch:async(q,prior,signal,index)=>{
      seen.push(index);signals[index]=signal;
      if(!index)await slow.pending;
      return report(q);
    }});
  await tick();
  assert.equal(pause(2),true);assert.equal(pause(0),true);
  assert.ok(signals[0].aborted);
  await running;
  assert.deepEqual(seen,[0,1,3]);
  assert.equal(pause(3),false);
  assert.equal(signals[1].aborted,false);
  slow.release();await tick();
  assert.equal(group.rows[0].report,undefined);
  const resumed=restoreGroup(JSON.parse(saved));
  assert.equal(resumed.rows[0].paused,true);
  await runGroup(resumed,{...base(),fetch:()=>assert.fail('paused questions must not auto-resume')});
  await runGroup(resumed,{...base(),only:2,fetch:async q=>{seen.push(q.terms);return report(q);}});
  assert.deepEqual(seen,[0,1,3,'planet 3']);
  assert.equal(resumed.selected,2);
  assert.equal(groupProgress(resumed).ready,3);
  assert.equal(resumed.rows[0].paused,true);
  assert.equal(resumed.rows[2].paused,undefined);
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

import {mixedReads,semanticReads} from './researchGroup.ts';
test('unfamiliar split, blocked private dependencies and public correction across a cold restore',async()=>{
  const decision={dependency:'independent',source:'notes',order:'localFirst',boundary:6};
  const raw=JSON.stringify(decision);
  const plan=semanticReads('Could you look at my notes also explain how avalanches start').select(raw);
  assert.deepEqual(plan.phone,['notes']);
  assert.equal(plan.group.rows[0].query.terms,'avalanches start');
  for(const suffix of ['why my passport expires','what those addresses mean','how their password changed',
    'how to use my account','वहाँ का तापमान क्या है','usme kaunsa address hai']){
    const input='Could you look at my notes also explain '+suffix;
    const attempt=semanticReads(input);
    for(let boundary=1;boundary<input.split(' ').length;boundary++)
      assert.equal(attempt?.select(JSON.stringify({...decision,boundary})),undefined,suffix);
  }
  let stop,snapshot;
  const blocked=gate(),network=[],events=[],local=beginBriefing(newReadTask(plan.phone,true));
  const save=async group=>{snapshot=JSON.stringify(group);};
  const work=runGroup(plan.group,{...base(),save,bind:fn=>{stop=fn;},fetch:async q=>{
    network.push(q);events.push('public');await blocked.pending;return report(q);
  }});
  await tick();
  await executeReads(local,{cancelled:()=>false,progress(){},save:async()=>{},
    read:async step=>{events.push(step);return {tool:step,count:1,checked:Date.now(),preview:'PRIVATE_FIXTURE'};}});
  const receipt=receiptFor(restoreReads(JSON.parse(JSON.stringify(local))),'notes');
  assert.equal(receipt?.count,1);
  assert.deepEqual(events,['public','notes']);
  assert.equal(stop(0),true);
  await work;
  const rebooted=restoreGroup(JSON.parse(snapshot));
  const edit=reviseQuestion(rebooted,0,'Why do glaciers retreat?');
  assert.ok(edit);
  await runGroup(edit,{...base(),only:0,save,fetch:async q=>{network.push(q);return report(q);}});
  const final=snapshot;
  blocked.release();await tick();
  assert.equal(snapshot,final);
  assert.equal(restoreGroup(JSON.parse(snapshot)).rows[0].report.query.terms,'glaciers retreat');
  assert.deepEqual(network.map(q=>q.terms),['avalanches start','glaciers retreat']);
  assert.doesNotMatch(JSON.stringify([network,snapshot]),/PRIVATE_FIXTURE|notes|look at/i);
});
test('variable plan checks every span, orders dependent evidence and survives selective recovery',async()=>{
  const parts=['Pull up my notes','also explain why foam forms','check my reminders','also explain how soap works','why winds shift'];
  const words=parts.map(x=>x.split(' ').length);
  const ends=words.map((_,i)=>words.slice(0,i+1).reduce((a,b)=>a+b,0));
  // Keep the prerequisite explicit. The last question is unrelated.
  const proposal=semanticReads(parts.join(' '));
  const goals=['notes','public','reminders','public','public'].map((source,i)=>({source,end:ends[i],after:i===3?2:0}));
  const parse=(steps)=>proposal.select(JSON.stringify({goals:steps}));
  const plan=parse(goals);
  assert.deepEqual(plan.phone,['notes','reminders']);
  assert.deepEqual(plan.group.rows.map(r=>r.query.terms),['foam forms','soap works','winds shift']);
  assert.equal(plan.group.rows[1].after,0);
  for(const patch of [{after:4},{after:5},{source:'sms'},{end:30},{source:'notes'},{extra:true}]){
    const bad=structuredClone(goals);Object.assign(bad[3],patch);
    assert.equal(parse(bad),undefined);
  }
  assert.equal(parse(goals.slice(0,-1)),undefined);
  const held=gate(),calls=[];
  const work=runGroup(plan.group,{...base(),fetch:async(q,prior,signal,index)=>{
    calls.push(index);
    if(!index)await held.pending;
    return report(q);
  }});
  await tick();
  assert.deepEqual(calls,[0,2]);
  held.release();await work;
  assert.deepEqual(calls,[0,2,1]);
  const stored=JSON.parse(JSON.stringify(plan.group));
  const revised=reviseQuestion(restoreGroup(stored),0,'How do bubbles form?');
  assert.ok(revised.rows[2].report);
  assert.equal(revised.rows[1].report,undefined);
  await runGroup(revised,{...base(),only:1,fetch:()=>assert.fail('dependency absent')});
  const retried=[];
  await runGroup(revised,{...base(),fetch:async(q,p,s,i)=>{retried.push(i);return report(q);}});
  assert.deepEqual(retried,[0,1]);
  stored.rows[0].after=1;
  assert.equal(restoreGroup(stored),null);
});
test('a private-dependent search has no dispatch, even in a larger plan',()=>{
  const input='Show my notes and explain their contents and explain how fog forms';
  const p=semanticReads(input);
  const steps=[{source:'notes',end:3,after:0},{source:'public',end:7,after:1},{source:'public',end:12,after:0}];
  const plan=p.select(JSON.stringify({goals:steps}));
  assert.deepEqual(plan.unresolved,[2]);
  assert.deepEqual(plan.group.rows.map(r=>r.query.terms),['fog forms']);
  steps[1].after=0;
  assert.equal(p.select(JSON.stringify({goals:steps})),undefined);
});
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

test('refresh keeps the dependency graph and changing source availability invalidates descendants only',async()=>{
  const {waitingFor,attachGroupReport}=await import('./researchGroup.ts');
  const group=researchGroup(queries(4));
  group.rows[1].after=0;
  group.rows[2].after=1;
  await runGroup(group,base());
  const next=attachGroupReport(group,1,report(group.rows[1].query));
  assert.equal(next.rows[1].after,0);
  assert.equal(groupProgress(next).ready,4);
  const failed=attachGroupReport(next,0,{...report(next.rows[0].query),cached:true});
  assert.equal(waitingFor(failed,2),0);
  assert.equal(groupProgress(failed).ready,1);
  assert.equal(failed.rows[1].report,undefined);
  assert.equal(failed.rows[2].report,undefined);
  assert.equal(failed.rows[3],group.rows[3]);
  assert.equal(attachGroupReport(failed,2,report(failed.rows[2].query)),undefined);
  const calls=[];
  await runGroup(failed,{...base(),fetch:async(q,_,signal,index)=>{calls.push(index);return report(q);}});
  assert.deepEqual(calls,[0,1,2]);
});

test('siblings becoming eligible together can use every free lane without another request',async()=>{
  const group=researchGroup(queries(4));
  for(const row of group.rows.slice(1))row.after=0;
  const entered=[],release=gate(),initial=gate();
  let summary;
  const run=runGroup(group,{...base(),workers:3,measured:value=>{summary=value;},
    fetch:async(q,_,signal,index)=>{
      entered.push(index);
      await (index===0?initial.pending:release.pending);
      return report(q);
    }});
  await tick();
  assert.deepEqual(entered,[0]);
  initial.release();await tick();
  try{assert.deepEqual(entered,[0,1,2,3]);}finally{release.release();}
  await run;
  assert.deepEqual([summary.started,summary.settled,summary.peak],[4,4,3]);
});

test('one failed research checkpoint cannot erase a sibling or rerun any public request',async()=>{
  for(const persistent of [false,true]){
    const batch=researchGroup(queries(3));
    const reads=[],committed=[];
    let writes=0;
    const job=runGroup(batch,{...base(),workers:2,
      fetch:async q=>{reads.push(q.terms);await tick();return report(q);},
      save:async state=>{
        writes++;
        if(writes===2||persistent&&writes>=2)throw Error('write unavailable');
        committed.push(structuredClone(state));
      }});
    if(persistent)await assert.rejects(job,/write unavailable/);
    else await job;
    assert.deepEqual(reads.sort(),batch.rows.map(row=>row.query.terms).sort());
    assert.equal(groupProgress(batch).ready,3);
    assert.equal(groupProgress(committed.at(-1)).ready,persistent?0:3);
  }
});

test('a parent expiring on browser return retires descendant pages without disturbing the next independent read',()=>{
  const batch=researchGroup(queries(4));
  const now=Date.now();
  batch.rows.forEach((row,i)=>{
    row.report=report(row.query);
    row.report.items[0].checked=now-(i?100:899999);
    if(i===1||i===2)row.after=i-1;
  });
  const before=researchExpiry(batch,now);
  assert.equal(before.group,batch);
  assert.equal(before.next,now+1);
  const after=researchExpiry(batch,now+1);
  assert.deepEqual(after.group.rows.map(r=>!!r.report.cached),[true,true,true,false]);
  assert.equal(after.group.rows[3],batch.rows[3]);
  assert.equal(after.next,now+899900);
  assert.equal(researchExpiry(after.group,now+2).group,after.group);
  assert.equal(groupProgress(after.group).ready,1);
});

test('public planning changes only dispatch order and keeps results bound to the original questions',async()=>{
  for(const [order,expected] of [[[2,0,1],[2,0,1]],[[1,1,2],[0,1,2]],[[3,0,1],[0,1,2]],[[2,1],[0,1,2]]]){
    const group=researchGroup(queries(3)),initial=group.rows.map(r=>r.query.terms);
    const calls=[];
    await runGroup(group,{...base(),workers:1,order,fetch:async(q,old,signal,index)=>{
      calls.push(index);
      assert.equal(q.terms,initial[index]);
      return report(q);
    }});
    assert.deepEqual(calls,expected);
    assert.deepEqual(group.rows.map(r=>r.report.query.terms),initial);
  }
});
