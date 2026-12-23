import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewedChannel} from './channelProof.ts';

function fixture(){
  const calls=[],controller=new AbortController();
  const port={reserveChannel:async()=>{calls.push('lease');return 'single';},
    revokeChannel:id=>calls.push('stop '+id),
    communicate:async(kind,_,__,id)=>{calls.push(kind);return {kind,id,stage:kind==='call'?'requested':'handoff',checked:Date.now()};},
    sendSms:async(_,__,id)=>{calls.push('sms');return {id,kind:'directSms',stage:'submitted',checked:Date.now()};}};
  return {calls,controller,port,run:(kind,current=()=>true)=>reviewedChannel(port,kind,'synthetic','',current,controller.signal)};
}
test('isolated native ports require current permission before reserving or consuming a grant',async()=>{
  const before=fixture();
  await assert.rejects(before.run('call',()=>false));
  assert.deepEqual(before.calls,[]);
  const during=fixture();
  const work=during.run('call');
  during.controller.abort();
  await assert.rejects(work);
  assert.deepEqual(during.calls,['lease','stop single']);
});
test('a channel handoff, an Android call request and a modem report establish different outcomes',async()=>{
  for(const [kind,state] of [['call','requested'],['directSms','submitted'],['sms','handoff'],['dial','handoff'],['whatsapp','handoff']]){
    const {run,calls}=fixture();
    assert.equal((await run(kind)).stage,state);
    assert.equal(calls.length,3);
  }
});
test('no replay on a missing, late, mismatched or ambiguous native result',async()=>{
  for(const invalid of [undefined,'sent',{}, {id:'other'},{kind:'dial'},{stage:'connected'},{checked:1}]){
    const {run,port}=fixture();
    let count=0;
    port.communicate=async()=>{count++;return invalid&&typeof invalid==='object'&&Object.keys(invalid).length?
      {id:'single',kind:'call',stage:'requested',checked:Date.now(),...invalid}:invalid;};
    await assert.rejects(run('call'),/unconfirmed/);
    assert.equal(count,1);
  }
});

test('cancellation during an in-flight channel response revokes the lease and discards the late receipt',async()=>{
  for(const kind of ['call','sms','directSms','notificationReply','dial','whatsapp']){
    const {port,controller,calls,run}=fixture();
    let started,release;
    const dispatching=new Promise(resolve=>{started=resolve;});
    const returnReceipt=new Promise(resolve=>{release=resolve;});
    const transport=async()=>{
      started();
      calls.push('dispatch');
      await returnReceipt;
      return {kind,id:'single',stage:kind==='directSms'||kind==='notificationReply'?'submitted':
        kind==='call'?'requested':'handoff',checked:Date.now()};
    };
    port.communicate=port.sendSms=transport;
    const job=run(kind);
    await dispatching;
    controller.abort();
    release();
    await assert.rejects(job,/unconfirmed/);
    assert.deepEqual(calls,['lease','dispatch','stop single']);
  }
});
test('a stale authorization cannot be consumed when preparation completes',async()=>{
  for(const kind of ['notificationReply','directSms','call']){
    const {port,calls,run}=fixture();
    let live=true;
    port.reserveChannel=async()=>{live=false;return 'superseded';};
    await assert.rejects(run(kind,()=>live),/interrupted/);
    assert.deepEqual(calls,['stop superseded']);
  }
});
