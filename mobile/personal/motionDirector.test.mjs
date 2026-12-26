import {MotionDirector,duration} from './motionDirector.ts';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import test from 'node:test';
test('All 27 takes are reachable, named and have finite timing',()=>{
 const d=new MotionDirector(),names=new Set(['Opening']);
 for(const cue of ['Ready','Listening','Speaking','Thinking','Executing','Paused','Completed','Review','Recovery','Starting']){
   names.add(d.enter(cue));
   for(let i=0;i<25;i++)names.add(d.advance());
   for(let i=0;i<10;i++)names.add(d.react('tap'));
 }
 assert.deepEqual([...names].sort(),Object.keys(duration).sort());
 for(const take of names)assert.ok(duration[take]>0&&duration[take]<=(take==='Opening'?10000:3600));
});
test('Sleep, wake, one-shot reactions and gestures',()=>{
 const d=new MotionDirector();
 for(let i=0;i<28;i++)d.advance();
 assert.equal(d.take,'Sleeping');assert.equal(d.react('tap'),'Waking');assert.equal(d.advance(),'Ready');
 assert.equal(d.react('tap'),'Touch');assert.equal(d.react('tap'),'Happy');
 assert.equal(d.react('swipe'),'Turntable');assert.equal(d.react('hold'),'Happy');
 assert.equal(d.advance(),'Ready');
});
test('Voice takes precedence over gestures and ongoing idle motion',()=>{
 const d=new MotionDirector();d.react('double');
 assert.equal(d.enter('Listening'),'Listening');assert.equal(d.react('tap'),'Listening');
 assert.equal(d.enter('Thinking'),'Understanding');assert.equal(d.advance(),'Thinking');
 assert.equal(d.enter('Speaking'),'Speaking');assert.equal(d.enter('Listening'),'Interrupted');
 assert.equal(d.advance(),'Listening');assert.equal(d.cue,'Listening');
});
test('Home uses one vertical stage and the controls remain outside scrolling content',()=>{
 const file=readFileSync(new URL('./Ivory.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(file,/wide&&|sideDock|orientation:landscape/);
 const app=readFileSync(new URL('./App.tsx',import.meta.url),'utf8');
 // Home owns its dock inside IvoryStage. Never append the compact footer below it.
 assert.match(app,/\{!home&&[^\n]+<View style=\{s\.dockArea\}>\s*<VoiceDock /);
 const stage=file.slice(file.indexOf('export function IvoryStage'));
 assert.ok(stage.indexOf('</ScrollView>')>=0&&stage.indexOf('<VoiceDock ')>stage.indexOf('</ScrollView>'));
 assert.equal((file.match(/\{character\}/g)||[]).length,1);
});
import {homeMeasures} from './homeMeasures.ts';
test('B01 projected portrait size and anchoring using measured first-frame silhouette',()=>{
 for(const [w,h,bw,bh,cy,diameter] of [[412,892,209.9,234.5,.489594,68.3],[360,640,162.6,180.9,.485846,53.2],[432,960,220.2,246.9,.490288,72],[600,960,235.9,263.2,.488672,72]]){
  const m=homeMeasures(w,h);
  assert.ok(Math.abs(m.size*.4647-bw)<2);
  assert.ok(Math.abs(m.size*.5147-bh)<2);
  assert.ok(Math.abs(m.center+m.size*.016-h*cy)<1.2);
  assert.ok(Math.abs(m.dial-diameter)<1);
 }
});
test('One cold open, no greeting during the intro, immediate skip and motion preference',()=>{
 const src=readFileSync(new URL('./App.tsx',import.meta.url),'utf8');
 assert.equal((src.match(/<ColdOpen /g)||[]).length,1);
 assert.match(src,/if\(!ready\|\|setup\|\|!introduced\|\|replayFilm\|\|compact\|\|temporary\|\|launchSpeech\.current\|\|mode\.current!=='off'\|\|tab!=='Home'\)return;\s+let active=true,visit=0;/);
 assert.match(src,/!introduced&&canOpen&&reducedMotion!==true/);
 assert.match(src,/!compact&&!activeVoice/);
});
