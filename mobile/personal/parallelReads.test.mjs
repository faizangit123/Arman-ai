import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parallelReads,readCapacity} from './parallelReads.ts';

test('unavailable capacity or low memory keeps a single worker, metered limits only the web',async()=>{
  for(const load of [async()=>{throw Error();},async()=>null,async()=>({local:0,web:40})])
    assert.deepEqual(await readCapacity(load),{local:1,web:1});
  assert.deepEqual(await readCapacity(async()=>({local:7,web:1})),{local:3,web:1});
});

test('100 simulated reads report actual in-flight work, lane exclusion and queue time',async()=>{
  const jobs=Array.from({length:100},(_,id)=>id),busy=new Set(),seen=new Set();
  let stats;
  await parallelReads(jobs,{workers:3,stopped:()=>false,lane:id=>String(id%5),
    measured:value=>stats=value,run:async id=>{
      assert.ok(!busy.has(id%5));
      busy.add(id%5);
      await new Promise(resolve=>setTimeout(resolve,2));
      seen.add(id);busy.delete(id%5);
    }});
  assert.equal(seen.size,100);
  assert.equal(stats.started,100);
  assert.equal(stats.settled,100);
  assert.equal(stats.peak,3);
  assert.ok(stats.elapsedMs>=stats.longestQueueMs&&stats.longestQueueMs>=stats.firstMs);
  console.log('Simulated reads',JSON.stringify(stats));
});

test('stopping leaves work undispatched and the measurement contains counts only',async()=>{
  let stopped=false,stats;
  await parallelReads(['private one','private two'],{workers:1,stopped:()=>stopped,
    measured:value=>stats=value,run:async()=>{stopped=true;}});
  assert.equal(stats.started,1);
  assert.equal(stats.peak,1);
  assert.doesNotMatch(JSON.stringify(stats),/private/);
});
