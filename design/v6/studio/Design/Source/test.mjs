import fs from 'node:fs';
import assert from 'node:assert/strict';
import {ArmanMotion} from './controller.mjs';
const a=JSON.parse(fs.readFileSync(new URL('./clips.json',import.meta.url)));
const m=new ArmanMotion(a);
for(const c of a){
 m.set(c.name);
 for(let i=0;i<150;i++){
  const p=m.step(1/30,{level:Math.sin(i)});
  assert(Math.abs(p.postScale.reduce((a,b)=>a*b)-1)<1e-8);
  assert(p.weight>=0&&p.weight<=1);
  assert(p.seconds>=0 && p.seconds<a.find(o=>o.name===p.clip).seconds);
 }
}
m.set('Listening');m.set('Touch');for(let i=0;i<31;i++)m.step(1/30);assert.equal(m.current,'Listening');
m.set('Speaking');assert(m.step(.1,{level:1}).postScale[1]>1);
m.set('Interrupted');for(let i=0;i<18;i++)m.step(1/30);assert.equal(m.current,'Ready');
assert.equal(m.step(.08,{visible:false}).display,false);
assert.equal(m.step(.1,{reduced:true}).seconds,m.step(.1,{reduced:true}).seconds);
assert.equal(m.step(.1,{lowPower:true}).lod,2);
assert.throws(()=>m.set('Impossible'));console.log('25 clips, transient recovery, interruption, level response, reduced motion and low power checks passed.');
