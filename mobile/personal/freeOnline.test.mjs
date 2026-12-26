import {test} from 'node:test';
import assert from 'node:assert/strict';
import {responseStream,proposeOnline,shareable,validProviderKey} from './intelligence/freeOnline.ts';
import {publicConversation} from './understanding.ts';

function frames(answer,cost=0){
  const content=JSON.stringify({answer,kind:'advice'});
  const emit=obj=>'data: '+JSON.stringify({id:'run-test',model:'mock/free',...obj})+'\r\n\r\n';
  const piece=(value,finish_reason=null)=>emit({choices:[{index:0,delta:{content:value},finish_reason}]});
  return ': keep-alive\n\n'+piece(content.slice(0,9))+piece(content.slice(9),'stop')+
    emit({choices:[],usage:{cost,prompt_tokens:17,completion_tokens:20}})+'data: [DONE]\n\n';
}
test('structured SSE is assembled across arbitrary boundaries, including mixed scripts',()=>{
  for(const answer of ['Let the dough rest before shaping it.','छाँव में बैठें।','Pages ko pehle sort kar lo.']){
    const stream=responseStream();
    const data=frames(answer);
    for(const ch of data)stream.push(ch);
    assert.deepEqual(stream.finish(),{answer,kind:'advice',model:'mock/free',usage:{cost:0,input:17,output:20}});
    for(const bad of [data.replace('[DONE]',''),data.replace('stop','length'),data.replace('mock/free','other'),
      data.replace('"cost":0','"unknown":0'),data.replace('"index":0','"index":1'),frames(answer,1),
      data.replace('"delta":{','"delta":{"tool_calls":[{}],'),data+'data: [DONE]\n']){
      let draft;
      try{const broken=responseStream();broken.push(bad);draft=broken.finish();}catch{}
      assert.equal(draft,undefined);
    }
  }
});
test('stream cancellation discards completed content waiting for the usage receipt',async()=>{
  const {input,control,provider,states}=setup();
  provider.complete=async(body,signal,write)=>{
    assert.equal(JSON.parse(body).stream,true);
    const [answer,usage]=frames('Turn down the brightness.').split('data: [DONE]');
    write(answer);
    control.abort();
    assert.equal(signal.aborted,true);
    write('data: [DONE]'+usage);
    return {code:200};
  };
  assert.equal(await proposeOnline(input,provider),undefined);
  assert.ok(!states.includes('received'));
});
const result=(patch={})=>({code:200,body:JSON.stringify({model:'provider/unit:free',usage:{cost:0},
  choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify({
    kind:'advice',answer:'Start with a pencil sketch and fill in the shadows.'})}}],...patch})});
function setup(){
  const states=[],sent=[],consent=[];
  const control=new AbortController();
  const input={text:'How to plan a landscape painting?',language:'en',privateContext:false,
    current:()=>true,signal:control.signal,history:'hidden internal state'};
  const provider={status:s=>states.push(s),consent:async text=>{consent.push(text);return true;},
    complete:async body=>{sent.push(JSON.parse(body));return result();}};
  return {provider,input,states,sent,consent,control};
}
test('one explicit grant covers the reviewed turn only with a strict free route',async()=>{
  const {provider,input,states,sent,consent}=setup();
  const draft=await proposeOnline(input,provider);
  assert.equal(draft.kind,'advice');
  assert.deepEqual(sent[0].response_format.json_schema.schema.required,['kind','answer']);
  assert.deepEqual(states,['consent','sending','received']);
  assert.deepEqual(consent,[input.text]);
  assert.equal(sent.length,1);
  assert.equal(sent[0].model,'openrouter/free');
  assert.deepEqual(sent[0].provider,{max_price:{prompt:0,completion:0,request:0},data_collection:'deny',zdr:true,require_parameters:true,allow_fallbacks:false});
  assert.equal(sent[0].messages.length,2);
  assert.deepEqual(sent[0].messages[1],{role:'user',content:input.text});
  assert.ok(!JSON.stringify(sent).includes(input.history));
  assert.ok(!('tools' in sent[0]));
});
test('ordinary prose cannot turn a planning payload into an answer',async()=>{
  const {provider,input}=setup();
  provider.complete=async()=>result({choices:[{finish_reason:'stop',message:{role:'assistant',
    content:JSON.stringify({kind:'plan',answer:'A plan was executed.'})}}]});
  assert.equal(await proposeOnline(input,provider),undefined);
});
test('sensitive, cancelled, declined and scoped requests never reach a provider',async()=>{
  for(const q of ['123 456 78','abc@host','１２３４５','a\u202eb','sk-or-test','abc\nx','x'.repeat(601)])assert.equal(shareable(q),false);
  assert.equal(validProviderKey('https://other.example'),false);
  const q='Why do shadows change length?';
  for(const scope of [{trip:{}},{sheet:{}},{publicResearch:true},{localSubject:true},{pending:'review'},{listing:'item'}])
    assert.equal(publicConversation(q,{turn:1,...scope}),false);
  for(const s of ['Read my notes','Call a contact','Where is my passport?','Weather in Kolkata today','मेरी मीटिंग कब है?'])
    assert.equal(publicConversation(s,{turn:1}),false,s);
  for(const which of ['abort','stale','private','decline']){
    const {provider,input,sent,control}=setup();
    let live=true;
    input.current=()=>live;
    input.privateContext=which==='private';
    provider.consent=async()=>{
      if(which==='abort')control.abort();
      if(which==='stale')live=false;
      return which!=='decline';
    };
    assert.equal(await proposeOnline(input,provider),undefined);
    assert.equal(sent.length,0);
  }
});
test('a late, truncated, paid, malformed or executable response cannot become speech or request retries',async()=>{
  for(const rejected of [result({usage:{cost:.01}}),result({choices:[{finish_reason:'length'}]}),
    result({choices:[{finish_reason:'stop',message:{role:'assistant',content:'{}',tool_calls:[{}]}}]}),
    result({choices:[{finish_reason:'stop',message:{role:'assistant',content:'{"kind":"call","answer":"dial"}'}}]}),
    {code:429},{code:401},{code:500},{code:200,body:'malformed'}]){
    const {provider,input}=setup();
    let count=0;
    provider.complete=async()=>{count++;return rejected;};
    assert.equal(await proposeOnline(input,provider),undefined);
    assert.equal(count,1);
  }
  const {provider,input,states}=setup();
  let end,signal;
  provider.complete=(_,s)=>{signal=s;return new Promise(resolve=>{end=resolve;});};
  assert.equal(await proposeOnline(input,provider,5),undefined);
  assert.equal(signal.aborted,true);
  end(result());
  await Promise.resolve();
  assert.equal(states.at(-1),'unavailable');
});

test('short verification and payment material cannot enter a public request',()=>{
  for(const q of ['OTP １２','Card CVV 123','UPI pin 9102','verification code १०२३',
    'बैंक का पिन ९२३','ओटीपी ४१','Login code 12-34','What is a password?'])
    assert.equal(shareable(q),false,q);
  assert.equal(shareable('Why is a metal pin attracted to a magnet?'),true);
  assert.equal(shareable('Code is 2134'),false);
  assert.equal(shareable('3820 is my code'),false);
  assert.equal(shareable('ISO 5000 with code 1554'),false);
  assert.equal(shareable('What is the ISO 4217 currency code for Morocco?'),true);
});
