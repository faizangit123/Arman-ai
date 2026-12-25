import test from 'node:test';
import assert from 'node:assert/strict';
import {auditDialogue} from './dialogueAudit.mjs';

// Transport is entirely in-process. The decoder below is a test double.
// This exercises production dispatch, verification, caption binding and
// save policy without a provider, speech output, or access to any device.
test('detached advice and withheld replies retain separate caption and journal evidence',async t=>{
  const fixture={ask:'My conference call is hard to hear. No headset here. What could help?',
    lang:'en',prior:['I have a private appointment on Wednesday.']};
  let cutoff=false,reviewed=true;
  const line='Move closer to the speaker and close the window to reduce background noise.';
  t.mock.method(globalThis,'fetch',async(url,req)=>{
    assert.ok(url.startsWith('http://127.0.0.1:1/'));
    const params=JSON.parse(req.body);
    assert.ok(!req.body.includes('private appointment'));
    if(url.endsWith('/tokenize'))return {ok:true,json:async()=>({tokens:[1,2,3]})};
    const fields=params.response_format?.json_schema.schema.properties;
    const content=fields?.intent?'{"intent":"advice"}':fields?.seek?
      '{"seek":"hear clearly","avoid":"","constraint":"no headset"}':
      fields?.verdict?JSON.stringify({verdict:'supported',contribution:'practical step',method:'routine',risk:'safe',
        effect:'effective',...fields.methods&&reviewed?{methods:'compatible'}:{}}):line;
    return {ok:true,json:async()=>({choices:[{message:{content},finish_reason:cutoff&&fields?.intent?'length':'stop'}]})};
  });
  const run=async()=>auditDialogue(1,new URL('../',import.meta.url),0,async()=>({text:null}),'current',fixture);
  const [good]=await run();
  assert.equal(good.error,undefined);
  assert.equal(good.published,line);
  assert.equal(good.transient,true);
  assert.equal(good.returnedToCaption,true);
  assert.equal(good.saveMs,undefined);
  assert.equal(good.route.delegations,0);
  assert.equal(good.captured,1);
  reviewed=false;
  const [missing]=await run();
  assert.equal(missing.returnedToCaption,false);
  assert.equal(missing.published,undefined);
  // A withheld draft must not evict the user's existing private turn.
  assert.equal(missing.captured,1);
  reviewed=true;
  cutoff=true;
  const [bad]=await run();
  assert.equal(bad.route.roles,false);
  assert.equal(bad.attempts,0);
  assert.ok(!bad.returnedToCaption&&!bad.transient);
});

test('mixed advice review can recover a useful step once without replaying a plan',async t=>{
  const fixture={ask:'Group call mein background noise hai. Headphones nahi hain. Ab kya karun?',
    lang:'mixed',prior:[]};
  const first='Close the door to reduce background noise.';
  const repair='Darwaza band kar do, bahar ka shor kam ho jayega.';
  let plans=0,drafts=0,reviews=0;
  t.mock.method(globalThis,'fetch',async(url,req)=>{
    assert.ok(url.startsWith('http://127.0.0.1:1/'));
    if(url.endsWith('/tokenize'))return {ok:true,json:async()=>({tokens:[1,2,3]})};
    const params=JSON.parse(req.body);
    const fields=params.response_format?.json_schema.schema.properties;
    let content;
    if(fields?.intent){
      plans++;
      content='{"intent":"advice"}';
    }else if(fields?.register){
      const sample=JSON.parse(params.messages.at(-1).content);
      assert.equal(sample,drafts===1?first:repair);
      assert.ok(!req.body.includes(fixture.ask));
      content=JSON.stringify({...fields.fluency?{fluency:'natural'}:{},register:sample===first?'english':'roman_hindi'});
    }else if(fields?.verdict){
      reviews++;
      assert.equal(drafts,reviews);
      content=JSON.stringify({method:'routine',risk:'safe',effect:'effective',...fields.methods?{methods:'compatible'}:{},contribution:'practical step',verdict:'supported',...fields.fidelity?{fidelity:'same'}:{}});
    }else{
      content=++drafts===1?first:repair;
    }
    return {ok:true,json:async()=>({choices:[{message:{content},finish_reason:'stop'}]})};
  });
  const [r]=await auditDialogue(1,new URL('../',import.meta.url),0,async()=>({text:null}),'current',fixture);
  assert.equal(r.error,undefined,JSON.stringify(r.stages));
  assert.equal(r.transient,true);
  assert.deepEqual(r.raw,[first,repair]);
  assert.equal(r.published,repair);
  assert.ok(r.registerVerdicts.includes('english'));
  assert.equal(r.route.delegations,0);
  assert.equal(r.rewrite,repair);
  assert.deepEqual([plans,drafts,reviews],[1,2,2]);
});

test('native role packing retains user order without inserting a response',async()=>{
  const {alternating}=await import('./ministralTransport.mjs');
  const history=['पहला','दूसरा','Third'].map(content=>Object.freeze({role:'user',content}));
  const messages=[{role:'system',content:'Scope'},...history,{role:'assistant',content:'Answer'},history[2]];
  const packed=alternating(messages);
  assert.equal(packed.length,4);
  assert.equal(packed[1].content,'पहला\n\nदूसरा\n\nThird');
  assert.deepEqual(packed.slice(2),messages.slice(-2));
  assert.equal(history[0].content,'पहला');
  assert.throws(()=>alternating([history[0],{...history[1],extra:'discard'}]));
});

test('malformed user payloads cannot be discarded by adjacent role packing',async()=>{
  const {alternating}=await import('./ministralTransport.mjs');
  assert.throws(()=>alternating([{role:'user',content:'A'},{role:'user',content:[{text:'B'}]}]));
});
