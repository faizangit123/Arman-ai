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
