import {test} from 'node:test';
import assert from 'node:assert/strict';
import {turnTiming,describeTiming} from './turnTiming.ts';

test('voice metadata separates first progress, useful response and Android completion',()=>{
  let now=100;
  const timing=turnTiming('Speech result',()=>now);
  const first=timing.mark('progress');
  now+=250;
  timing.mark('result');
  now+=150;
  timing.mark('reply');
  now+=1;
  assert.equal(timing.mark('reply'),undefined);
  now+=1550;
  timing.mark('completed');
  assert.deepEqual(first.points,{progress:0});
  assert.deepEqual(timing.snapshot().points,{progress:0,result:250,reply:400,completed:1951});
  assert.match(describeTiming(timing.snapshot()),/Audio not measured/);
  assert.equal(timing.mark('stopRequested'),undefined);
});

test('interruption fences late callbacks and reports only the elapsed stop call',()=>{
  let now=0;
  const timing=turnTiming('Typed',()=>now);
  assert.equal(timing.mark('completed'),undefined);
  assert.equal(timing.mark('stopReturned'),undefined);
  timing.mark('result');
  now=350;timing.mark('reply');
  now=380;timing.mark('stopRequested');
  now=422;timing.mark('stopReturned');
  assert.equal(timing.mark('completed'),undefined);
  const description=describeTiming(timing.snapshot());
  assert.match(description,/^Typed .*stop call returned in 42 ms/);
  assert.doesNotMatch(description,/playback complete/);
});

test('muted and unavailable turns cannot generate a playback time',()=>{
  for(const input of ['Partial speech result','Spoken correction','Control']){
    const timing=turnTiming(input);
    timing.mark('result');
    timing.mark('failed');
    assert.equal(timing.mark('reply'),undefined);
    assert.doesNotMatch(describeTiming(timing.snapshot()),/reply playback|playback complete/);
  }
});

test('per-clause setup, rejection and repair durations use separate clocks and ignore late results',()=>{
  const turn=turnTiming('Spoken correction',()=>0);
  const original=turn.record([{stage:'inference',ms:130},{stage:'draft',ms:650,text:'secret'},
    {stage:'assessment',ms:850,reason:'role'},{stage:'repair',ms:1300},{stage:'complete',ms:1500}]);
  assert.deepEqual(original.wording,['queue and setup 130 ms · draft 520 ms · assessment (role) 200 ms · repair 450 ms · complete 1500 ms']);
  for(let i=0;i<8;i++)turn.record([{stage:'deadline',ms:8000}]);
  assert.equal(turn.snapshot().wording.length,6);
  assert.equal(original.wording.length,1);
  turn.mark('stopRequested');
  assert.equal(turn.record([{stage:'complete',ms:42}]),undefined);
  assert.doesNotMatch(JSON.stringify(original),/secret/);
});

test('cold setup is counted once and a warm reply does not inherit the load',()=>{
  const turn=turnTiming('Speech result',()=>0);
  turn.record([{stage:'inference',ms:800,loadMs:720},{stage:'draft',ms:1020}]);
  turn.record([{stage:'inference',ms:15,loadMs:0},{stage:'draft',ms:120}]);
  assert.deepEqual(turn.snapshot().wording,[
    'load and probe 720 ms · queue and setup 80 ms · draft 220 ms',
    'model resident · queue and setup 15 ms · draft 105 ms',
  ]);
});
