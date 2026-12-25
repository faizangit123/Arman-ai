import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audition,gradeAudio,restoreAudio} from './audioEvidence.ts';
const use={id:'four',task:'chat',lang:'hi',key:'fixture',started:5000};
const stages={rangedChunks:1,playbackMiB:1100,playbackHeat:1,loadState:'load',path:'speaker',recognition:10,decision:100,generation:400,synthesis:80,completion:3000};
const pair=[use,{...use,task:'plan'}];
const sample={input:'Speech result',points:{reply:1400,completed:3200}};
const profile={peak:1200,key:use.key,lang:'hi',task:'chat',trial:{voiceVerified:false},at:1000,unsafe:0};

test('unheard, partial, keyboard, interrupted and mixed-engine samples never prove voice',()=>{
  for(const input of ['Typed','Partial speech result','Control'])
    assert.equal(audition(pair,{...sample,input},2,10000,stages),undefined);
  for(const points of [{reply:1200},{completed:2800},{reply:1500,completed:1600,stopRequested:1000}])
    assert.equal(audition(pair,{...sample,points},2,10000,stages),undefined);
  assert.equal(audition([use,{...use,id:'base'}],sample,2,10000,stages),undefined);
  assert.equal(audition([{...use,task:'plan'}],sample,2,10000,stages),undefined);
});
test('two separate listener reviews with stable identity are required, failures remain sticky',()=>{
  const a=audition(pair,sample,1,10000,stages),b=audition(pair,sample,2,14000,{...stages,loadState:'resident'});
  const first=gradeAudio(profile,use,a,true,11000);
  assert.equal(first.trial.voiceVerified,false);
  assert.equal(gradeAudio(first,use,a,true,11001),undefined);
  assert.equal(gradeAudio({...first,key:'other'},use,b,true,14001),undefined);
  assert.equal(gradeAudio({...first,at:12000},use,b,true,14001),undefined);
  assert.equal(gradeAudio(first,use,b,true,200000),undefined);
  assert.equal(gradeAudio(first,use,{...b,stages:{...stages,path:'earbuds'}},true,15000).trial.voiceVerified,false);
  assert.equal(gradeAudio(first,use,b,true,15000).trial.voiceVerified,true);
  const resident={...a,stages:{...stages,loadState:'resident'}};
  const warmOnly=gradeAudio(gradeAudio(profile,use,resident,true,11000),use,b,true,15000);
  assert.equal(warmOnly.trial.voiceVerified,false);
  assert.equal(gradeAudio(first,use,{...b,stages},true,15000).trial.voiceVerified,false);
  assert.equal(gradeAudio(first,use,b,false,15000).trial.voiceVerified,false);
  const late=audition(pair,{...sample,points:{reply:3300,completed:4000}},2,14000,{...stages,loadState:'resident'});
  assert.equal(gradeAudio(first,use,late,true,15000).trial.voiceVerified,false);
});

test('recovery derives eligibility from one complete transaction and discards stale, partial and conflicting proof',()=>{
  const base={...profile,peak:1200},peer={...base,task:'plan'};
  const rows=[base,peer].map((item,i)=>{
    const first=gradeAudio(item,pair[i],audition(pair,sample,1,10000,stages),true,11000);
    return gradeAudio(first,pair[i],audition(pair,sample,2,14000,{...stages,loadState:'resident'}),true,15000);
  });
  const recover=(changes,other=peer)=>restoreAudio(rows[0],other,{version:2,changes},16000).trial.voiceVerified;
  assert.equal(recover(rows),true);
  for(const bad of [{rangedChunks:0},{playbackHeat:2},{playbackMiB:0},{playbackMiB:5000}])
    assert.equal(recover(rows.map(r=>({...r,cold:{...r.cold,stages:{...r.cold.stages,...bad}}}))),false);
  assert.equal(recover(rows.map(r=>({...r,stages:{...r.stages,recognition:999}}))),false);
  assert.equal(recover(rows.slice(0,1)),false);
  assert.equal(recover([rows[0],rows[0]]),false);
  assert.equal(recover(rows,{...peer,at:5001}),false);
  for(const change of [{key:'new'},{lang:'mixed'},{voicePath:'headset'},{audioAt:14001},{audioFailures:1},
    {audioPasses:8},{voiceCount:3},{stages:{...stages,completion:0}}])
    assert.equal(recover([rows[0],{...rows[1],...change}]),false);
  assert.equal(recover(rows.map(row=>({...row,audioPasses:1}))),false);
});
