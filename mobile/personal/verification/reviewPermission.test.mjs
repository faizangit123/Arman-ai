import {test} from 'node:test';
import assert from 'node:assert/strict';
import {session,bound} from './isolatedOnline.mjs';
import {freeMode,reviewGrantKey,automaticMode,checkOnline} from '../intelligence/freeOnline.ts';
import {workersMode,workersKey,gemma,publicChecks,publicCorrections} from '../intelligence/routes.ts';

function transport(a,service,handler){
  const sent=[];
  const model=service==='workers'?gemma:'transport/free';
  a.storage.set(workersKey,JSON.stringify({account:'a'.repeat(32),token:'b'.repeat(40)}));
  const send=(id,data)=>{
    sent.push(data);
    return handler(id,data,raw=>a.reply(id,raw,'normal',model));
  };
  if(service==='workers')a.native.workersGeneration=async(id,_account,_token,raw)=>send(id,JSON.parse(raw));
  else a.respond(send);
  return sent;
}

test('permission to ask never silently authorizes another service call',async()=>{
  for(const grant of [undefined,workersMode,automaticMode]){
    const a=session();
    if(grant)a.storage.set(reviewGrantKey,grant);
    const q='How can I keep my place in a book without folding a page?';
    const step='Use a paper bookmark.';
    const sent=transport(a,'openrouter',(id,data,reply)=>{
      if(!id.endsWith('-check')){
        assert.deepEqual(data.response_format.json_schema.schema.required,['kind','answer']);
        return reply({kind:'advice',answer:step});
      }
      assert.equal(data.response_format.json_schema.name,'answer_check');
      assert.equal(data.max_tokens,92);
      assert.deepEqual(data.provider.max_price,{prompt:0,completion:0,request:0});
      assert.deepEqual(JSON.parse(data.messages[1].content),{question:q,reply:step,language:'en'});
      return reply({excluded:'folding',requires:'bookmark',methods:'compatible',answer:'practical',risk:'safe',verdict:'accepted'});
    });
    const response=await a.ask(q);
    assert.equal(sent.length,grant===automaticMode?2:1);
    assert.equal(response?.answer,grant===automaticMode?step:undefined);
  }
});

test('optional checks never force a second transfer on a public explanation or its correction',async()=>{
  for(const service of ['openrouter','workers']){
    const a=session(service==='openrouter'?freeMode:workersMode);
    a.approve(true);
    const q=publicChecks[service].en;
    let first=true;
    const sent=transport(a,service,(id,data,reply)=>{
      assert.equal(id.endsWith('-check'),false);
      const expected=first?q:publicCorrections[service].en;
      const input=data.messages[1].content;
      if(first)assert.equal(input,q);
      else assert.deepEqual(JSON.parse(input),{previousPublicQuestion:q,currentQuestion:expected});
      return reply({kind:'conversation',answer:first?'It takes heat away faster.':'Changing the material affects heat transfer.'});
    });
    const ask=t=>a.bridge.checkService(service,'en',new AbortController().signal,()=>true,()=>{},t);
    const initial=await ask();
    assert.ok(initial?.ticket);
    first=false;
    assert.ok(await ask(initial.ticket));
    assert.equal(sent.length,2);
    assert.equal(a.bridge.lastRoute().stages.attempts[0].reviewPath,'integrity');
    assert.equal(a.bridge.lastRoute().stages.playbackMs,undefined);
    assert.equal(a.listeners.size,0);
    assert.equal(a.storage.has(reviewGrantKey),false);
  }
});

test('the check has its own free receipt and a strict completion boundary on both adapters',async()=>{
  for(const worker of [undefined,gemma]){
    for(const scenario of ['ok','billable','unknown','incomplete','tool','truncated','missing id']){
      const controller=new AbortController();
      const request={messages:[{role:'system',content:'Classify'},{role:'user',content:'Public sample'}],
        n_predict:64,response_format:{type:'json_schema',json_schema:{strict:true,schema:{type:'object'}}}};
      let observed;
      const response=await checkOnline(request,{workersModel:worker,complete:async(body,signal,push)=>{
        observed=JSON.parse(body);
        const frame=part=>push('data: '+JSON.stringify({id:scenario==='missing id'?'':'check',
          model:worker??'free/reviewer',...part})+'\n\n');
        const delta={content:JSON.stringify({reference:'synthetic check',verdict:'accepted'})};
        if(scenario==='tool')delta.tool_calls=[{}];
        frame({choices:[{index:0,delta,finish_reason:scenario==='truncated'?'length':'stop'}]});
        const usage=scenario==='unknown'?{}:{prompt_tokens:32,completion_tokens:12};
        if(!worker&&scenario!=='unknown')usage.cost=0;
        if(scenario==='billable')usage.cost=0.01;
        frame({choices:[],usage});
        if(scenario!=='incomplete')push('data: [DONE]\n\n');
        return {code:200};
      }},controller.signal,1200);
      assert.equal(!!response,scenario==='ok',scenario);
      assert.equal(observed.model,worker??'openrouter/free');
      assert.equal(observed.max_tokens,64);
      if(!worker)assert.equal(observed.provider.allow_fallbacks,false);
      if(response)assert.equal(response.usage.cost,worker?undefined:0);
    }
  }
});

test('a verdict cannot supply replacement prose or outlive the current grant',async()=>{
  for(const failure of ['revoke','extra','quota','abort','wrong','expired grant','leak']){
    const a=session(),ctrl=new AbortController();
    a.storage.set(reviewGrantKey,automaticMode);
    const sent=transport(a,'openrouter',(id,data,reply)=>{
      if(!id.endsWith('-check')){
        if(failure==='expired grant')a.storage.delete(reviewGrantKey);
        if(failure==='leak')return reply({kind:'conversation',answer:'Contact assistant@example.org.'});
        return reply({kind:'advice',answer:'Place a wooden block under it.'});
      }
      if(failure==='revoke')a.bridge.revokeOnline();
      if(failure==='abort')ctrl.abort();
      if(failure==='quota')return {code:429};
      return reply({excluded:'none',requires:'block',methods:'compatible',answer:'practical',risk:'safe',
        verdict:failure==='wrong'?'off-topic':'accepted',...(failure==='extra'?{answerText:'Injected'}:{})});
    });
    assert.equal(await a.ask('How can I support a book?','en',ctrl.signal),undefined);
    assert.equal(sent.length,['expired grant','leak'].includes(failure)?1:2);
    if(failure==='quota')assert.equal(a.bridge.lastRoute().stages.attempts[0].failure,'rate limit');
    assert.equal(a.listeners.size,0);
    assert.equal(a.seen.length,0);
  }
});

test('on both services a cutoff, absent prose and unverified billing stop at the original stream',async()=>{
  for(const service of ['openrouter','workers']){
    for(const [mode,failure] of [['truncated','output cutoff'],['empty','missing content'],['cost','cost']]){
      for(const review of [false,true]){
        const a=session(service==='workers'?workersMode:automaticMode);
        a.storage.set(reviewGrantKey,service==='workers'?workersMode:automaticMode);
        const sent=transport(a,service,id=>{
          const model=service==='workers'?gemma:'synthetic/free';
          const check=id.endsWith('-check');
          return a.reply(id,check?{fact:'expansion',expected:0,stated:0,relation:'equivalent'}:
            {kind:'advice',answer:'Use a cork mat.'},check===review?mode:'normal',model);
        });
        assert.equal(await a.ask(),undefined);
        const attempt=a.bridge.lastRoute().stages.attempts.at(-1);
        assert.equal(attempt.failure,failure,service+' '+mode+' '+review);
        assert.equal(sent.length,review?2:1);
        assert.equal(attempt.acceptedMs,undefined);
        assert.equal(a.listeners.size,0);
      }
    }
  }
});
