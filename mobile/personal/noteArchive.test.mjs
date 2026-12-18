import {strict as assert} from 'node:assert';
import test from 'node:test';
import {packNotes,unpackNotes} from './noteArchive.ts';
test('Notes backup retains multilingual text and drops identical duplicates',()=>{
  assert.deepEqual(unpackNotes(packNotes(['hello','नमस्ते','hello'])),['hello','नमस्ते']);
});
test('Archive rejects malformed or oversized imports before writing anything',()=>{
  for(const rows of [[],['   '],[0],['ok',{}],['s'.repeat(4001)],Array(501).fill('a')]){
    assert.throws(()=>unpackNotes(JSON.stringify({format:'arman-notes',version:1,notes:rows})));
  }
  assert.throws(()=>unpackNotes('{"format":"arman-notes","version":2,"notes":["text"]}'));
});
