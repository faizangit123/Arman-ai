import test from 'node:test';
import assert from 'node:assert/strict';
import {transportSession} from './isolatedOnline.mjs';
import {keySlot} from '../intelligence/freeOnline.ts';

function fixture(){
  const session=transportSession('managed-public-v1');
  const {native,storage}=session;
  storage.delete(keySlot);
  const calls=[];
  let next=0,cost=0;
  native.managedOrigin=async()=>'https://unit.invalid';
  native.managedRequest=async(id,action,token,data)=>{
    calls.push({action,token,data:JSON.parse(data)});
    const ok=body=>({code:200,body:JSON.stringify(body)});
    if(action==='challenge')return ok({nonce:'a'.repeat(43)});
    if(action==='revoke')return ok({revoked:true});
    if(action==='enroll'||action==='renew'){
      const i=++next;
      return ok({scope:'public.chat',route:'openrouter/free',ttl:75,free:true,
        access:'x'.repeat(42)+i,refresh:'y'.repeat(42)+i});
    }
    if(action==='answer')return ok({model:'synthetic/chat',usage:{cost,prompt_tokens:29,completion_tokens:13},
      choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify({
        kind:'conversation',answer:'Bicycle brakes slow the wheels by friction.'})}}]});
    assert.fail(action);
  };
  return {...session,calls,setCost:v=>{cost=v;}};
}
const question='How do bicycle brakes slow the wheels?';
test('managed install rotates without sending the transcript or using a personal provider key',async()=>{
  const s=fixture();
  assert.ok(await s.bridge.enrollManaged());
  assert.equal(await s.ask(question),undefined);
  assert.deepEqual(s.calls.map(c=>c.action),['challenge','enroll','renew']);
  assert.ok(s.dialog().includes('Arman'));
  s.approve();
  const answer=await s.ask(question,'en',undefined,'an unrelated old private note');
  assert.equal(answer?.model,'synthetic/chat',JSON.stringify(s.status));
  assert.equal(s.calls[3].token,'y'.repeat(42)+'2');
  assert.equal(s.calls[4].token,'x'.repeat(42)+'3');
  assert.deepEqual(s.calls[4].data,{text:question,language:'en'});
  assert.equal(s.requests.length,0);
  assert.equal(s.seen.length,1);
  assert.ok(await s.bridge.disconnectManaged());
  assert.equal(answer.current(),false);
  assert.equal(s.calls.at(-1).action,'revoke');
  assert.equal(await s.ask(question),undefined);
  assert.equal(s.seen.length,1);
});
test('managed answers require zero spend and a matching origin, with no direct fallback',async()=>{
  const s=fixture();
  s.approve();
  assert.ok(await s.bridge.enrollManaged());
  s.setCost(0.01);
  assert.equal(await s.ask(question),undefined);
  s.native.managedOrigin=async()=>'https://other.invalid';
  assert.equal(await s.ask(question),undefined);
  assert.equal(s.calls.filter(c=>c.action==='answer').length,1);
  assert.equal(s.requests.length,0);
  assert.deepEqual(s.seen,[]);
});

test('automatic search can be granted independently of managed answers and is revocable',async()=>{
  const {webGrantKey}=await import('../intelligence/routes.ts');
  const s=transportSession('phone');
  assert.equal(await s.bridge.researchLease(),undefined);
  s.storage.set(webGrantKey,s.bridge.searchOnly);
  const active=await s.bridge.researchLease();
  assert.ok(await active.confirm());
  assert.equal(await s.ask(question),undefined);
  assert.equal(s.requests.length,0);
  s.bridge.revokeOnline();
  assert.equal(active.current(),false);
  s.storage.set('inference.mode',s.bridge.managedMode);
  assert.equal(await s.bridge.researchLease(),undefined);
});

for(const stage of ['renew','answer']){
  test('revocation during managed '+stage+' discards late data without restoring access or replaying',async()=>{
    const s=fixture();
    assert.ok(await s.bridge.enrollManaged());
    s.approve();
    let enter,release;
    const entered=new Promise(resolve=>{enter=resolve;});
    const wait=new Promise(resolve=>{release=resolve;});
    const send=s.native.managedRequest;
    s.native.managedRequest=async(...args)=>{
      const result=await send(...args);
      if(args[1]===stage){enter();await wait;}
      return result;
    };
    const turn=s.ask(question);
    await entered;
    await s.bridge.disconnectManaged();
    release();
    assert.equal(await turn,undefined);
    assert.equal(await s.ask(question),undefined);
    assert.deepEqual(s.seen,[]);
    assert.equal(s.calls.filter(c=>c.action==='answer').length,stage==='answer'?1:0);
    assert.equal(s.requests.length,0);
    assert.equal(s.listeners.size,0);
  });
}
