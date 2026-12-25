import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as free from '../intelligence/freeOnline.ts';
import {session} from './isolatedOnline.mjs';

test('Android coordinator discloses exactly one reviewed turn and attributes the checked reply',async()=>{
  const a=session(free.freeMode);
  assert.equal(await a.ask(),undefined);
  assert.ok(a.dialog().startsWith('Why does warm air rise?'));
  assert.equal(a.requests.length,0);
  a.approve();
  const proposal=await a.ask();
  assert.equal(proposal.model,'synthetic/unit');
  assert.equal(a.bridge.lastRoute().usage.output,23);
  assert.equal(a.requests.length,1);
  assert.equal(a.seen.length,1);
  assert.equal(a.listeners.size,0);
  assert.ok(proposal.current());
  a.bridge.revokeOnline();
  assert.equal(proposal.current(),false);
  assert.equal(a.bridge.lastRoute(),undefined);
});

test('multi-script synthetic streams use the real reply checks, without private history or automatic actions',async()=>{
  const a=session();
  for(const [language,text,answer] of [
    ['hi','हवा चलने से कपड़े क्यों सूखते हैं?','हवा कपड़ों के पास की नमी हटा देती है।'],
    ['mixed','Hawa mein kapde jaldi kyun sookhte hain?','Hawa kapdon ke paas ki nami hata deti hai, isliye paani jaldi sookhta hai.'],
  ]){
    a.respond(id=>a.reply(id,answer));
    const result=await a.ask(text,language);
    assert.equal(result?.answer,answer);
    assert.equal(a.requests.at(-1).messages[1].content,text);
    assert.equal(a.requests.at(-1).messages.length,2);
  }
  for(const answer of ['I paid for your ticket.','I have sent the email.','Why does warm air rise?']){
    a.respond(id=>a.reply(id,answer));
    assert.equal(await a.ask(),undefined);
  }
  assert.equal(a.seen.length,2);
});

test('the native result may precede the final chunk, but gaps or duplicate indices fail closed',async()=>{
  for(const timing of ['delayed','duplicate','mismatch']){
    const a=session();
    const answer='Air expands and becomes less dense when heated.';
    a.respond(id=>a.reply(id,answer,timing));
    const v=await a.ask();
    assert.equal(v?.answer,timing==='delayed'?answer:undefined);
    assert.equal(a.listeners.size,0);
  }
});

test('provider cooldown survives reopening and offline work never retries a prior upload',async()=>{
  const a=session();
  a.respond(()=>({code:429,retrySeconds:80}));
  assert.equal(await a.ask(),undefined);
  assert.equal(a.status.at(-1),'quota');
  const b=session(free.automaticMode,a.storage);
  assert.equal(await b.ask(),undefined);
  assert.equal(b.status.at(-1),'quota');
  assert.equal(b.requests.length,0);
  const c=session();
  c.native.generationAvailable=async()=>false;
  await c.ask('What is a delta?');
  assert.equal(c.status.at(-1),'offline');
  c.native.generationAvailable=async()=>true;
  await c.ask();
  assert.equal(c.requests.length,1);
  assert.equal(c.requests[0].messages.at(-1).content,'Why does warm air rise?');
  const local=session('phone');
  await local.ask();
  assert.equal(local.requests.length,0);
});

test('late completion after revocation or interruption cannot speak or leave a subscription',async()=>{
  for(const revoke of [true,false]){
    const a=session(),controller=new AbortController();
    let release,ready;
    const started=new Promise(r=>{ready=r;});
    a.respond(id=>new Promise(resolve=>{release=()=>resolve(a.reply(id,'The air expands as it warms.'));ready();}));
    const pending=a.ask(undefined,undefined,controller.signal);
    await started;
    if(revoke)a.bridge.revokeOnline();
    else controller.abort();
    assert.equal(await pending,undefined);
    assert.equal(a.cancelled.length,1);
    release();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(a.seen,[]);
    assert.equal(a.listeners.size,0);
  }
});
