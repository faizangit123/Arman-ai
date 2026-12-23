import test from 'node:test';
import assert from 'node:assert/strict';
import {withdrawReview,deniedRecovery} from './withdrawReview.ts';
const permission='phone.permission.action',draft='communication.draft';
const both={call:true,sharing:true};
test('independent permission and draft reads settle even if one fails, without claiming withdrawal',async()=>{
  for(const fail of [permission,draft]){
    const deleted=[];
    const ok=await withdrawReview({
      getItemAsync:async key=>{if(key===fail)throw Error('unavailable');return '{';},
      deleteItemAsync:async key=>{deleted.push(key);},
    },both);
    assert.equal(ok,false);
    assert.deepEqual(deleted,[fail===draft?permission:draft]);
  }
});
test('withdraw only matching communications and leave unrelated local recovery unchanged',async()=>{
  const store=new Map([[permission,JSON.stringify({action:{kind:'reminder'}})],
    [draft,JSON.stringify({request:{kind:'email'}})]]);
  const storage={getItemAsync:async key=>store.get(key)??null,deleteItemAsync:async key=>{store.delete(key);}};
  assert.equal(await withdrawReview(storage,{call:true,sharing:false}),true);
  assert.equal(store.size,2);
  assert.equal(await withdrawReview(storage,both),true);
  assert.deepEqual([...store.keys()],[permission]);
  for(const kind of ['dial','call','email','sms','whatsapp'])
    assert.equal(deniedRecovery({kind:'recipient',request:{kind}},both),true);
});
