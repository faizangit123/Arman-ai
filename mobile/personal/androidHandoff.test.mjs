import {test} from 'node:test';
import assert from 'node:assert/strict';
import {androidHandoff} from './androidHandoff.ts';
test('accept only a matching intent dispatch without elevating the stage or trying again',async()=>{
  const receipt={kind:'maps',target:'library',destination:'Maps',stage:'handoff'};
  for(const failure of [null,'Opened Maps.',{...receipt,stage:'delivered'},{...receipt,target:'hotel'},
    {...receipt,kind:'app'},{...receipt,destination:'Other'}]){
    let calls=0;
    await assert.rejects(androidHandoff({execute:async()=>{calls++;return failure;}},'maps','library'));
    assert.equal(calls,1);
  }
  assert.deepEqual(await androidHandoff({execute:async()=>receipt},'maps','library'),
    {kind:'handoff',state:'Android handoff',destination:'Maps'});
});
test('a launcher needs the reviewed component and current label',async()=>{
  let calls=0;
  const api={execute:async(kind,target)=>{calls++;return {kind,target,destination:'Books',stage:'handoff'};}};
  await assert.rejects(androidHandoff(api,'launcher','pkg/Books'));
  await assert.rejects(androidHandoff(api,'constructor','example'));
  assert.equal(calls,0);
  await assert.rejects(androidHandoff(api,'launcher','pkg/Books','Library'));
  assert.equal((await androidHandoff(api,'launcher','pkg/Books','Books')).destination,'Books');
  assert.equal(calls,2);
});
