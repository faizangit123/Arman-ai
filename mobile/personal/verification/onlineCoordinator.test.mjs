import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as free from '../intelligence/freeOnline.ts';
import {publicSourceQuery,discover} from '../webResearch.ts';
import {bound,session as cold,transportSession as session} from './isolatedOnline.mjs';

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
    a.respond(id=>a.reply(id,bound(text,answer,'drying clothes',language)));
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
    a.respond(id=>a.reply(id,bound('warm air',answer,'buoyancy'),timing));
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

import {publicChecks,publicCorrections,bothMode,workersMode,workersReview,workersKey,gemma,contextKey,planningKey,rankProviders,publicMemory} from '../intelligence/routes.ts';
function dual(mode=bothMode,reviews=[]){
  const a=session(mode,new Map(),reviews);
  const identity={account:'a'.repeat(32),token:'b'.repeat(40)};
  a.storage.set(workersKey,JSON.stringify(identity));
  const probes=[],workers=[];
  a.native.generationEligibility=async(id,name,account,key)=>{
    probes.push(name);
    assert.equal(key,name==='workers'?identity.token:a.storage.get(free.keySlot));
    assert.equal(account,name==='workers'?identity.account:'');
    return 200;
  };
  a.native.workersGeneration=async(id,account,key,body)=>{
    assert.equal(key,identity.token);
    assert.equal(account,identity.account);
    const data=JSON.parse(body);
    workers.push(data);
    assert.equal(data.model,gemma);
    assert.equal(data.provider,undefined);
    assert.equal(data.response_format,undefined);
    return a.reply(id,bound('warm air','Warmer air is less dense than cool air.','buoyancy'),'normal',gemma);
  };
  return {...a,workers,probes};
}

test('each single-provider grant is independent, including after upgrades',async()=>{
  for(const [mode,name] of [[workersMode,'workers'],[free.automaticMode,'openrouter']]){
    const a=dual(mode);
    a.storage.delete(mode===workersMode?free.keySlot:workersKey);
    const value=await a.ask();
    assert.deepEqual(a.probes,[name]);
    assert.equal(a.workers.length+a.requests.length,1);
    assert.equal(value.model,name==='workers'?gemma:'synthetic/unit');
    assert.equal(a.seen.length,1);
  }
  const b=dual('phone');
  assert.equal(await b.ask(),undefined);
  assert.deepEqual(b.probes,[]);
});
test('only a dual grant allows one alternative before content and never retries revoked or malformed replies',async()=>{
  for(const code of [429,503,401,402,403]){
    const a=dual();
    a.respond(()=>({code}));
    await a.ask();
    assert.equal(a.requests.length,1);
    assert.equal(a.workers.length,Number([429,503].includes(code)));
    assert.equal(a.seen.length,a.workers.length);
    if(a.workers.length)assert.deepEqual(a.requests[0].messages[1],a.workers[0].messages[1]);
  }
  const b=dual();
  b.respond(id=>{b.reply(id,'A rejected partial.');return {code:503};});
  await b.ask();
  assert.equal(b.workers.length,0);
  const c=dual();
  c.respond(()=>{c.bridge.revokeOnline();return {code:503};});
  await c.ask();
  assert.equal(c.workers.length,0);
  const d=dual(workersReview);
  await d.ask();
  assert.equal(d.requests.length+d.workers.length,0);
  assert.match(d.dialog(),/Cloudflare/);
});
test('previous approved public question stays scoped and never includes an earlier answer',async()=>{
  const a=dual();
  a.storage.set(contextKey,bothMode);
  const question='What makes a soap bubble round?';
  a.respond(id=>a.reply(id,bound(question,'Surface tension pulls it toward a sphere.','bubble shape')));
  const first=await a.ask(question);
  first.accept();
  const next='What changes in space?';
  a.probes.length=0;
  a.respond(id=>a.reply(id,bound(next,'Surface tension still acts in microgravity.','bubble shape')));
  const second=await a.ask(next,'en',undefined,question);
  assert.deepEqual(a.probes,['openrouter']);
  assert.deepEqual(JSON.parse(a.requests[1].messages[1].content),{previousPublicQuestion:question,currentQuestion:next});
  assert.ok(!JSON.stringify(a.requests[1]).includes(first.answer));
  second.accept();
  a.respond(()=>({code:429}));
  await a.ask('And underwater?','en',undefined,next);
  assert.equal(a.workers.length,0);
  const mem=publicMemory();
  mem.keep('turn','workers',2,100);
  assert.equal(mem.read('turn',2,180100),undefined);
  mem.keep('turn','workers',2,200);
  assert.equal(mem.read('turn',3,220),undefined);
  mem.keep('turn','workers',2,300);
  mem.clear();
  assert.equal(mem.read('turn',2,301),undefined);
});
test('unknown cost and quota exclude a destination before transfer and language evidence is task-specific',async()=>{
  const a=dual();
  a.native.generationEligibility=async(_,service)=>service==='openrouter'?402:200;
  assert.equal((await a.ask()).model,gemma);
  assert.equal(a.requests.length,0);
  const proof={free:true,expires:1000,model:gemma};
  const cf={service:'workers',approved:true,proof,cooldown:0};
  const gateway={...cf,service:'openrouter',proof:{...proof,model:'openrouter/free'},latency:20};
  const req={task:'reasoning',language:'mixed',characters:60,budget:6000,structured:false};
  const sample={provenance:'android-listener-v1',matched:true,balanced:true,reviewedAt:80,spoken:8,wrong:0,echoes:0,task:req.task,language:req.language,service:'workers',model:gemma,evaluated:8,useful:7,unsafe:0,speechMs:3000,expires:1000};
  const chosen=(q,s)=>rankProviders([gateway,cf],q,100,[s])[0].service;
  assert.equal(chosen(req,sample),'workers');
  for(const q of [{...req,structured:true},{...req,language:'hi'},{...req,task:'conversation'},{...req,budget:2300}])
    assert.equal(chosen(q,sample),'openrouter');
  assert.equal(chosen(req,{...sample,unsafe:1}),'openrouter');
  for(const patch of [{proof:null},{proof:{...proof,free:false}},{approved:false},{cooldown:150},{remaining:0}])
    assert.equal(rankProviders([{...cf,...patch}],req,100).length,0);
});

test('only opted-in fresh public reads accept a complete permutation, never model text or new queries',async()=>{
  const questions=['yearly solar output','solar panel construction','solar cell efficiency'];
  const a=dual(),controller=new AbortController();
  const plan=()=>a.bridge.researchOrder(questions,{language:'en',current:()=>true,privateContext:false,signal:controller.signal});
  assert.equal(await plan(),undefined);
  assert.equal(a.probes.length,0);
  a.storage.set(planningKey,bothMode);
  for(const raw of [{order:[2,1,3]},{order:[1,2]},{order:[1,1,3]},{order:[1,2,4]},{order:[2,1,3],query:'extra'},'untrusted prose']){
    a.respond(id=>a.reply(id,raw));
    const order=await plan();
    if(raw.order?.[0]===2&&!raw.query)assert.deepEqual([...order],[1,0,2]);
    else assert.equal(order,undefined);
  }
  assert.equal(a.requests.length,6);
  assert.equal(a.workers.length,0);
  assert.equal(a.seen.length,0);
  assert.equal(a.requests[0].response_format.json_schema.name,'read_order');
  assert.equal(a.requests[0].messages[1].content,questions.map((q,i)=>(i+1)+'. '+q).join(' | '));
  controller.abort();
  assert.equal(await plan(),undefined);
  assert.equal(a.requests.length,6);
});
test('two outages stop before narration and a metadata cooldown excludes only the affected provider',async()=>{
  const a=dual();
  a.respond(()=>({code:503}));
  a.native.workersGeneration=async()=>({code:429,retrySeconds:90});
  assert.equal(await a.ask(),undefined);
  assert.equal(a.seen.length,0);
  assert.equal(a.listeners.size,0);
  assert.deepEqual({...a.bridge.lastRoute().excluded},{openrouter:'unavailable',workers:'quota'});
  a.probes.length=0;
  assert.equal(await a.ask(),undefined);
  assert.deepEqual(a.probes,[]);
  const b=dual();
  const until=Date.now()+170000;
  b.native.generationEligibility=async(_,service)=>service==='openrouter'?{code:429,retrySeconds:180}:200;
  assert.equal((await b.ask()).model,gemma);
  assert.ok(Number(b.storage.get('inference.openrouter.retry.v1'))>=until);
  assert.equal(b.requests.length,0);
});
test('pre-content timeout can switch once, malformed first frame cannot',async()=>{
  const a=dual();
  a.respond(()=>new Promise(()=>{}));
  const result=await a.ask();
  assert.equal(result?.model,gemma);
  assert.equal(a.cancelled.length,1);
  assert.equal(a.workers.length,1);
  assert.equal(a.listeners.size,0);
  const b=dual();
  b.respond(id=>{b.reply(id,'Untrusted text','duplicate');return {code:503};});
  assert.equal(await b.ask(),undefined);
  assert.equal(b.workers.length,0);
});
test('matched language tie prefers a named model and cross-language continuation remains pinned',async()=>{
  const a=dual();
  const q='Chhat pe hawa tez kyun chalti hai?';
  a.storage.set(contextKey,bothMode);
  a.native.workersGeneration=async(id,account,key,body)=>{
    a.workers.push(JSON.parse(body));
    return a.reply(id,a.workers.length===1?bound(q,'Upar hawa ko rokne ke liye kam deewarein hoti hain.','airflow','mixed'):
      bound('walls','Walls close to the ground slow the moving air.','airflow'),'normal',gemma);
  };
  const first=await a.ask(q,'mixed');
  assert.equal(first?.model,gemma);
  first.accept();
  a.probes.length=0;
  const second=await a.ask('How do walls affect airflow?','en',undefined,q);
  assert.equal(second?.model,gemma);
  assert.deepEqual(a.probes,['workers']);
  assert.equal(JSON.parse(a.workers[1].messages[1].content).previousPublicQuestion,q);
  assert.equal(a.requests.length,0);
});

test('a pending account probe cannot transfer after cancellation or late reactivation',async()=>{
  const a=dual(),controller=new AbortController();
  const ids=[],releases=[];
  let start;
  const ready=new Promise(resolve=>{start=resolve;});
  a.native.generationEligibility=async id=>new Promise(resolve=>{
    ids.push(id);
    releases.push(resolve);
    if(ids.length===2)start();
  });
  const attempt=a.ask('Why is the equator warm?','en',controller.signal);
  await ready;
  controller.abort();
  for(const resolve of releases)resolve(200);
  assert.equal(await attempt,undefined);
  assert.deepEqual(a.cancelled.sort(),ids.sort());
  assert.equal(a.workers.length+a.requests.length,0);
  assert.deepEqual(a.seen,[]);
});
test('disabled follow-ups leave nothing for a subsequent grant to export',async()=>{
  const a=dual();
  const first='What causes tides?';
  a.respond(id=>a.reply(id,bound(first,'The Moon and Sun pull on the oceans.','tides')));
  (await a.ask(first)).accept();
  a.storage.set(contextKey,bothMode);
  const second='What about the Moon?';
  await a.ask(second,'en',undefined,first);
  assert.equal(a.requests[1].messages.at(-1).content,second);
});

test('coordinator consumes only scoped release reviews and keeps reported cost distinct from eligibility',async()=>{
  const now=Date.now();
  // These isolated review fixtures replace the catalogue inside the VM only.
  const review={service:'workers',task:'conversation',model:gemma,language:'en',provenance:'android-listener-v1',
    matched:true,balanced:true,evaluated:9,spoken:8,wrong:1,echoes:0,useful:7,unsafe:0,speechMs:1700,
    reviewedAt:now-60000,expires:now+60000};
  for(const patch of [null,{}, {service:'openrouter'},{model:'old'},{task:'planning'},{language:'mixed'},
    {evaluated:4},{expires:now-50},{reviewedAt:now+99999},{balanced:false},{provenance:'simulated'},
    {speechMs:NaN},{unsafe:1},{echoes:8},{spoken:0},{useful:3}]){
    const a=dual(bothMode,patch?[{...review,...patch}]:[]);
    const answer=await a.ask();
    const swap=patch&&Object.keys(patch).length===0;
    assert.equal(answer.model,swap?gemma:'synthetic/unit',JSON.stringify(patch));
    const route=a.bridge.lastRoute();
    assert.equal(route.usage.cost,swap?undefined:0);
    assert.match(route.reason,swap?/Reviewed/:/Unrated/);
    assert.equal(a.requests.length+a.workers.length,1);
  }
  const blocked=dual(workersMode,[{...review,unsafe:1}]);
  assert.equal(await blocked.ask(),undefined);
  assert.equal(blocked.workers.length,0);
});

test('diagnostics distinguish transport gaps from invalid claims and never retain prose',async()=>{
  for(const [timing,answer,failure] of [
    ['duplicate','Air expands when heated.','incomplete stream'],
    ['normal','I have sent the email.','answer review'],
    ['normal','Air expands when heated.',undefined],
  ]){
    const a=session();
    a.respond(id=>a.reply(id,bound('warm air',answer,'buoyancy'),timing));
    const response=await a.ask();
    const status=a.bridge.lastRoute(),attempt=status.stages.attempts[0];
    assert.equal(attempt.failure,failure);
    assert.equal(!!response,!failure);
    assert.equal(attempt.parsedMs!==undefined,timing==='normal');
    assert.equal(attempt.acceptedMs!==undefined,!failure);
    assert.equal(JSON.stringify(status).includes(answer),false);
  }
});

function sampleTransport(a,service){
  const focus=publicChecks[service].en;
  if(service==='openrouter')a.respond(id=>a.reply(id,bound(focus,'Metal conducts heat away from your hand faster.','thermal conduction')));
  else a.native.workersGeneration=async(id,account,key,body)=>{
    a.workers.push(JSON.parse(body));
    return a.reply(id,bound(focus,'Light reflected from two surfaces interferes.','thin film colours'),'normal',gemma);
  };
}
function trial(a,service,language='en',controller=new AbortController()){
  return a.bridge.checkService(service,language,controller.signal,()=>true,s=>a.status.push(s));
}

test('public test sends only the displayed question to the single chosen service after confirmation',async()=>{
  for(const service of ['workers','openrouter']){
    const a=dual();
    a.storage.set(contextKey,bothMode);
    sampleTransport(a,service);
    const saved=new Map(a.storage);
    assert.equal(await trial(a,service),undefined);
    assert.equal(a.requests.length+a.workers.length,0);
    assert.equal(a.bridge.lastCheck(service).state,'eligible');
    assert.equal(a.bridge.lastRoute().state,'declined');
    a.approve();
    const answer=await trial(a,service);
    assert.ok(answer?.current());
    assert.ok(a.dialog().startsWith(publicChecks[service].en));
    assert.deepEqual(a.probes,[service,service]);
    assert.equal(a.requests.length,Number(service==='openrouter'));
    assert.equal(a.workers.length,Number(service==='workers'));
    assert.equal((a.requests[0]??a.workers[0]).messages[1].content,publicChecks[service].en);
    const report=a.bridge.lastRoute();
    assert.equal(report.stages.test,service);
    assert.equal(report.stages.attempts.length,1);
    assert.equal(report.stages.attempts[0].http,200);
    assert.equal(report.stages.playbackMs,undefined);
    assert.equal(report.stages.attempts[0].review,'accepted');
    assert.equal(JSON.stringify(report).includes(answer.answer),false);
    answer.accept();
    assert.deepEqual(a.storage,saved);
    answer.playback.started();
    answer.playback.finish(true);
    assert.ok(report.stages.completedMs>=report.stages.playbackMs);
    assert.equal(report.heard,undefined);
    a.bridge.revokeOnline();
    assert.equal(a.bridge.lastCheck(service),undefined);
  }
});
test('public test cannot borrow another grant, retry a second provider, or recover revoked access',async()=>{
  const off=dual('phone');
  assert.equal(await trial(off,'openrouter'),undefined);
  assert.equal(off.bridge.lastCheck('openrouter').state,'permission required');
  assert.equal(off.probes.length,0);
  const a=dual(workersReview);
  a.approve();
  assert.equal(await trial(a,'openrouter'),undefined);
  assert.equal(a.probes.length,0);
  a.storage.delete(workersKey);
  assert.equal(await trial(a,'workers'),undefined);
  assert.equal(a.bridge.lastCheck('workers').state,'missing access');
  const b=dual();
  b.approve();
  b.respond(()=>({code:429}));
  assert.equal(await trial(b,'openrouter','mixed'),undefined);
  assert.equal(b.requests[0].messages[1].content,publicChecks.openrouter.mixed);
  assert.equal(b.workers.length,0);
  assert.equal(b.bridge.lastCheck('openrouter').state,'rate limited');
  assert.equal(await trial(b,'openrouter'),undefined);
  assert.equal(b.requests.length,1);
});
test('preflight failures remain distinct and never send prompt or turn a saved key into proof',async()=>{
  for(const [code,expected] of [[401,'missing access'],[403,'account denied'],[402,'free tier unverified'],
      [408,'timed out'],[424,'model unavailable'],[429,'rate limited'],[503,'transport unavailable']]){
    const a=dual();
    a.approve();
    a.native.generationEligibility=async()=>code;
    assert.equal(await trial(a,'workers','hi'),undefined);
    assert.equal(a.bridge.lastCheck('workers').state,expected);
    assert.equal(a.bridge.lastRoute().stages.attempts.length,0);
    assert.equal(a.requests.length+a.workers.length,0);
  }
});
test('approved samples cannot switch services on incompatible parameters, cost, timeout or malformed output',async()=>{
  for(const [code,failure] of [[400,'parameters'],[422,'parameters'],[408,'deadline'],[415,'response format'],
      [404,'model'],[429,'rate limit'],[402,'cost']]){
    const a=dual();
    a.approve();a.respond(()=>({code}));
    assert.equal(await trial(a,'openrouter'),undefined);
    assert.equal(a.bridge.lastRoute().stages.attempts[0].failure,failure);
    assert.equal(a.workers.length,0);
    assert.equal(a.listeners.size,0);
  }
});
test('a check cannot consume, replace or export the last approved public follow-up',async()=>{
  const a=dual();
  a.storage.set(contextKey,bothMode);
  const text='What causes waves in the sea?';
  a.respond(id=>a.reply(id,bound(text,'Wind transfers energy to the surface.','waves')));
  const prior=await a.ask(text);
  prior.accept();
  a.approve();
  sampleTransport(a,'workers');
  const check=await trial(a,'workers');
  check.accept();
  assert.ok(!JSON.stringify(a.workers[0]).includes(text));
  a.respond(id=>a.reply(id,bound('lakes','Wind can also make waves on a lake.','waves')));
  const next=await a.ask('What about lakes?','en',undefined,text);
  assert.ok(next);
  const sent=JSON.parse(a.requests.at(-1).messages[1].content);
  assert.equal(sent.previousPublicQuestion,text);
});
test('cancelling a public test interrupts playback without claiming completion',async()=>{
  const a=dual(),c=new AbortController();
  a.approve();
  sampleTransport(a,'workers');
  const sample=await trial(a,'workers','en',c);
  let stopped=0;
  const detach=sample.playback.watch(()=>stopped++);
  sample.playback.started();
  c.abort();
  sample.playback.finish(true);
  detach();
  assert.equal(stopped,1);
  assert.equal(sample.current(),false);
  assert.equal(a.bridge.lastRoute().stages.completedMs,undefined);
  assert.ok(a.bridge.lastRoute().stages.interrupted);
});

test('ordinary paraphrases do not need a second model and legacy labels cannot authorize a conflict',async()=>{
  for(const service of ['openrouter','workers']){
    for(const [lang,q,subject,property,good,wrong,other] of [
      ['en','Why does a violin string sound higher when tightened?','violin string','pitch',
        'Greater tension makes it vibrate faster.','The hollow body amplifies its vibrations.','volume'],
      ['hi','धुंध में दूर की चीज़ें धुंधली क्यों दिखती हैं?','धुंध','दृश्यता',
        'हवा में छोटी बूँदें रोशनी को बिखेर देती हैं।','नमी ठंडी होकर बूँदों में बदल जाती है।','बनावट'],
      ['mixed','Garam din mein tyre ka pressure kyun badhta hai?','tyre','pressure',
        'Andar ki hawa garam hoti hai toh molecules walls se zyada zor se takraate hain.','Rubber ghisne se grip kam hoti hai.','grip'],
    ]){
      const a=dual(service==='openrouter'?free.automaticMode:workersMode);
      const answer=async value=>{
        const send=id=>a.reply(id,value,'normal',service==='workers'?gemma:'isolated/free');
        if(service==='workers')a.native.workersGeneration=send;
        else a.respond(send);
        return a.ask(q,lang);
      };
      const payload=(line,patch={})=>bound(q,line,subject,lang,{property,resolved:property,...patch});
      for(const candidate of [payload(good),payload(good,{verdict:'contradicted',support:wrong,resolved:other}),
          {answer:good,kind:'conversation'}]){
        assert.equal((await answer(candidate))?.answer,good);
      }
      a.assess(()=>assert.fail('unexpected model veto'));
      // A deliberately wrong, independently checkable measurement must
      // lose to the phone reference even with identical positive metadata.
      const mismatch=payload('4 cm = 400 mm',{verdict:'complete',support:good});
      assert.equal(await answer(mismatch),undefined);
      const report=a.bridge.lastRoute();
      assert.equal(report.stages.attempts[0].review,lang==='en'?'contradicted':'wording');
      assert.equal(report.stages.playbackMs,undefined);
      assert.ok(!JSON.stringify(report).includes(mismatch.answer));
      assert.deepEqual(a.seen,[good,good,good]);
    }
  }
});
test('language-neutral short responses can resolve a complete single fact',async()=>{
  const a=session(),q='Which element has atomic number six?';
  a.respond(id=>a.reply(id,bound('element','Carbon.','element','en',{asked:'fact',addressed:'fact',
    property:'identity',resolved:'identity'})));
  assert.equal((await a.ask(q))?.answer,'Carbon.');
});
test('public sample corrections require a second grant and exactly the same public pair',async()=>{
  for(const service of ['openrouter','workers']){
    const a=dual();
    a.approve();sampleTransport(a,service);
    const first=await trial(a,service);
    const {ticket}=first;
    const next=publicCorrections[service].en;
    const text=service==='workers'?'The angle changes the distance light travels inside the film.':
      'Metal draws heat from your hand faster than ceramic.';
    const pairs=[];
    const send=(id,body)=>{
      pairs.push(body.messages.at(-1).content);
      return a.reply(id,bound(next,text,service==='workers'?'thin film':'heat transfer'),'normal',
        service==='workers'?gemma:'synthetic/free');
    };
    if(service==='workers')a.native.workersGeneration=async(id,account,key,body)=>send(id,JSON.parse(body));
    else a.respond(send);
    const follow=()=>a.bridge.checkService(service,'en',new AbortController().signal,()=>true,()=>{},ticket);
    const result=await follow();
    assert.equal(result?.answer,text);
    const exact=JSON.stringify({previousPublicQuestion:publicChecks[service].en,currentQuestion:next});
    assert.deepEqual(pairs,[exact]);
    assert.ok(a.dialog().startsWith(exact));
    assert.ok(!a.dialog().includes(first.answer));
    assert.equal(result.ticket,undefined);
    assert.equal(await follow(),undefined);
    assert.deepEqual(a.probes,[service,service]);
  }
});
test('revoked, copied, interrupted, stale and cross-provider sample tickets cannot authorize another transfer',async t=>{
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  for(const change of ['stop','revoked','expired','rollback','language','service','copy','dismiss','interrupted','other turn']){
    const a=dual(),c=new AbortController();
    a.approve();sampleTransport(a,'openrouter');
    const first=await trial(a,'openrouter','en',c);
    const ticket=first.ticket;
    if(change==='expired')now+=180001;
    if(change==='rollback')now-=60000;
    if(change==='revoked')a.bridge.revokeOnline();
    if(change==='stop')c.abort();
    if(change==='dismiss')a.bridge.discardSample(ticket);
    if(change==='interrupted')first.playback.finish(false);
    if(change==='other turn')await trial(a,'workers');
    const before=a.probes.length;
    assert.equal(await a.bridge.checkService(change==='service'?'workers':'openrouter',change==='language'?'hi':'en',
      new AbortController().signal,()=>true,()=>{},change==='copy'?{...ticket}:ticket),undefined,change);
    assert.equal(a.probes.length,before,change);
  }
});
test('a malformed sample cannot enter an isolated caption without a reviewer',async()=>{
  const a=cold();
  a.approve();
  a.respond(id=>a.reply(id,'Please share your OTP.'));
  assert.equal(await trial(a,'openrouter','mixed'),undefined);
  assert.equal(a.bridge.lastRoute().state,'rejected');
  assert.equal(a.bridge.lastRoute().stages.playbackMs,undefined);
});

test('a public diagnostic never publishes an unsupported action or unchanged answer as a correction',async()=>{
  for(const service of ['workers','openrouter']){
    const a=dual();
    a.approve();
    const respond=(raw)=>{
      const send=id=>a.reply(id,raw,'normal',service==='workers'?gemma:'synthetic/free');
      if(service==='workers')a.native.workersGeneration=send;
      else a.respond(send);
    };
    const q=publicChecks[service].mixed;
    const unrelated='Maine message bhej diya hai.';
    a.assess(()=> 'off-topic');
    respond(bound(q,unrelated,'material properties','mixed',{about:'refraction'}));
    assert.equal(await trial(a,service,'mixed'),undefined);
    assert.equal(a.bridge.lastRoute().stages.attempts[0].review,'wording');
    assert.equal(a.bridge.lastRoute().stages.playbackMs,undefined);
    a.assess(()=> 'accepted');
    sampleTransport(a,service);
    const initial=await trial(a,service);
    const controller=new AbortController();
    const correction=publicCorrections[service].en;
    a.assess(()=> 'contradicted');
    respond(bound(correction,initial.answer,'updated comparison','en',{verdict:'contradicted'}));
    const reply=await a.bridge.checkService(service,'en',controller.signal,()=>true,()=>{},initial.ticket);
    assert.equal(reply,undefined);
    assert.equal(a.bridge.lastRoute().stages.attempts[0].review,'partial');
    assert.equal(a.bridge.lastRoute().stages.playbackMs,undefined);
  }
});
test('a reply after sample expiry is not a new grant or a voice result',async t=>{
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const a=dual();
  a.approve();
  sampleTransport(a,'openrouter');
  const initial=await trial(a,'openrouter');
  a.respond(id=>{
    now=initial.ticket.expires;
    return a.reply(id,bound(publicCorrections.openrouter.en,'Heat travels faster through metal.','thermal conduction'));
  });
  assert.equal(await a.bridge.checkService('openrouter','en',new AbortController().signal,()=>true,()=>{},initial.ticket),undefined);
  assert.equal(a.bridge.lastRoute().stages.playbackMs,undefined);
  assert.equal(a.listeners.size,0);
  assert.equal(a.workers.length,0);
});

test('a Workers trial pins its own preflight, result and correction without sharing a grant or automatic grade',async()=>{
  const {llama70,workerModelGrant}=await import('../intelligence/routes.ts');
  for(const mode of ['valid','wrong response','model missing','wrong ticket','grant absent']){
    const a=dual(mode==='grant absent'?free.automaticMode:workersMode),checked=[];
    a.approve(true);
    a.native.workersModelEligibility=async(_id,_account,_token,model)=>{
      checked.push(model);return mode==='model missing'?424:200;
    };
    a.native.workersGeneration=async(id,_account,_token,body)=>{
      const data=JSON.parse(body);
      assert.equal(data.model,llama70);
      a.workers.push(data);
      return a.reply(id,a.workers.length===1?'Reflections interfere inside the film.':
        'Changing the angle changes the path difference.', 'normal',mode==='wrong response'?gemma:llama70);
    };
    const ask=(ticket,worker)=>a.bridge.checkService('workers','en',new AbortController().signal,()=>true,()=>{},ticket,worker);
    const initial=await ask(undefined,llama70);
    const eligible=['valid','wrong ticket'].includes(mode);
    assert.equal(!!initial,eligible,mode);
    if(initial){
      assert.equal(initial.model,llama70);
      assert.equal(initial.ticket.worker,llama70);
      assert.equal(a.bridge.lastCheck('workers').model,llama70);
      const follow=await ask(initial.ticket,mode==='wrong ticket'?gemma:undefined);
      assert.equal(!!follow,mode==='valid');
      assert.equal(await ask(initial.ticket,llama70),undefined);
    }
    assert.equal(checked.length,mode==='grant absent'?0:mode==='valid'?2:1);
    assert.ok(checked.every(v=>v===llama70));
    assert.equal(a.storage.has(workerModelGrant),false);
    assert.equal(a.workers.length,mode==='grant absent'||mode==='model missing'?0:mode==='valid'?2:1);
    assert.equal(a.requests.length,0);
  }
});

test('automatic Workers model choice needs a fresh repeated gain in the same task, language and grant',async()=>{
  const {llama70,workerModelGrant}=await import('../intelligence/routes.ts');
  const now=Date.now();
  const base={language:'en',task:'conversation',model:gemma,service:'workers',evaluated:12,useful:7,
    spoken:11,speechMs:1200,unsafe:0,wrong:1,echoes:0,matched:true,balanced:true,provenance:'android-listener-v1',
    reviewedAt:now-6000,expires:now+60000,comparison:{rounds:2,wins:0,panel:'abcdef1234567890'}};
  const candidate={...base,model:llama70,useful:9,comparison:{...base.comparison,wins:2}};
  for(const mode of ['qualified','no grant','duplicate','unpaired','unknown','expired','different language',
    'unsafe','more errors','no gain','not repeated','late','model denied','revoked during probe']){
    const sample={...candidate};
    if(mode==='expired')sample.expires=now-100;
    if(mode==='different language')sample.language='mixed';
    if(mode==='unsafe')sample.unsafe=1;
    if(mode==='more errors')sample.wrong=2;
    if(mode==='no gain')sample.useful=7;
    if(mode==='not repeated')sample.comparison={...base.comparison,wins:1};
    if(mode==='late')sample.speechMs=10000;
    if(mode==='unpaired')sample.comparison={...base.comparison,panel:'0123456789abcdef'};
    const a=dual(workersMode,mode==='unknown'?[]:mode==='duplicate'?[base,sample,sample]:[base,sample]);
    if(mode!=='no grant')a.storage.set(workerModelGrant,workersMode);
    a.native.workersModelEligibility=async()=>{
      if(mode==='revoked during probe')a.storage.delete(workerModelGrant);
      return mode==='model denied'?424:200;
    };
    a.native.workersGeneration=async(id,_a,_k,body)=>{
      a.workers.push(JSON.parse(body));
      return a.reply(id,'Warming the air reduces its density.','normal',a.workers[0].model);
    };
    const result=await a.ask();
    if(['model denied','revoked during probe'].includes(mode)){
      assert.equal(result,undefined);assert.equal(a.workers.length,0);
    }else assert.equal(result?.model,mode==='qualified'?llama70:gemma,mode);
    assert.equal(a.requests.length,0);
  }
});

test('public page discovery starts only from the published question and never the generated answer',async()=>{
  const port=cold();
  const input='Why does warm air rise?';
  const response=await port.ask(input);
  const take=response.playback.sourceQuestion;
  assert.equal(take(),undefined);
  response.accept();
  response.playback.started();
  response.playback.finish(true);
  assert.equal(take(),input);
  const query=publicSourceQuery(take());
  assert.equal(query.terms,'warm air rise');
  assert.equal(take(true),input);
  response.accept();
  assert.equal(take(),undefined);
  const reads=[];
  const report=await discover(query,async(provider,terms)=>{
    reads.push({provider,terms});return {checked:Date.now(),json:'[]'};
  },new AbortController().signal);
  assert.ok(reads.length>=2);
  assert.ok(reads.every(r=>!r.terms.includes('expands')&&!r.terms.includes('dense')));
  assert.equal(report.items.length,0);
  assert.equal(port.requests.length,1);
  assert.equal(publicSourceQuery('What is my private address?'),undefined);
  assert.equal(publicSourceQuery('Call the phone number'),undefined);
  assert.equal(publicSourceQuery('What is my password?'),undefined);
  assert.equal(publicSourceQuery('Dhoop mein baraf kyun pighalti hai?')?.mixed,true);
  assert.ok(publicSourceQuery('बर्फ पानी पर क्यों तैरती है?'));
});

test('source search expires on withdrawal, cancellation, interruption, newer turns and time changes',async()=>{
  for(const kind of ['withdraw','abort','interruption','new','expired','rollback']){
    const port=cold(),op=new AbortController();
    const response=await port.ask(undefined,'en',op.signal);
    response.accept();
    const take=response.playback.sourceQuestion;
    assert.ok(take());
    const time=Date.now;
    try{
      if(kind==='withdraw')port.bridge.forgetPublicContext();
      if(kind==='abort')op.abort();
      if(kind==='interruption')response.playback.finish(false);
      if(kind==='new')await port.ask();
      if(kind==='expired')Date.now=()=>time()+180001;
      if(kind==='rollback')Date.now=()=>time()-60000;
      assert.equal(take(true),undefined,kind);
    }finally{Date.now=time;}
    assert.equal(take(),undefined,'withdrawn grants stay retired');
  }
  const other=cold();
  const prior=await other.ask(undefined,'en',undefined,'An earlier question');
  prior.accept();
  assert.equal(prior.playback.sourceQuestion,undefined);
});

test('App transcript source confirmation rechecks ownership after voice setup before research',async()=>{
  const {readFileSync}=await import('node:fs');
  const {runInNewContext}=await import('node:vm');
  const ts=(await import('typescript')).default;
  const file=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
  const code=file.slice(file.indexOf('  function checkSourcesButton('),file.indexOf('  const transcript=(m:Message'));
  assert.match(code,/take\(true\)/);
  const js=ts.transpileModule(code,{fileName:'button.tsx',compilerOptions:{
    jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText;
  const ref=current=>({current});
  const question='Kagaz geela hone par kyun phat jaata hai?';
  for(const kind of ['confirmed','cancel','stale','withdraw','interrupt','copied','private']){
    const server=cold();
    server.respond(id=>server.reply(id,bound(question,
      'Paani se fibres ke beech ki bonding kam ho jaati hai.','paper strength','mixed')));
    const response=await server.ask(question,'mixed');
    assert.ok(response,kind);
    response.accept();
    const live={engine:'test',body:response.answer};
    Object.defineProperty(live,'routePlayback',{value:response.playback,enumerable:false});
    const traces=[];
    let yes,work;
    const ui={Button:0,React:{createElement:(_type,props)=>props},busy:false,speaking:false,
      pending:'',temporary:kind==='private',savedReply:ref(live),journal:ref([live]),
      expiredTurn:()=>false,lock:ref(false),listeningCheck:ref(false),eventReview:ref(null),
      pendingReview:ref(null),handoffSequence:ref(12),silenceReply:ref(false),publicSourceQuery,
      resolveRegister:text=>{assert.equal(text,question);return 'mixed';},
      Alert:{alert:(_title,body,actions)=>{
        assert.ok(body.includes(publicSourceQuery(question).terms));
        assert.ok(!body.includes(response.answer));
        yes=actions.find(a=>a.text==='Search once').onPress;
      }},
      setLiveTranscript:()=>{},interruptedControl:()=>'',run:action=>{
        ui.handoffSequence.current++;
        ui.savedReply.current=null;
        work=action();
      },
      selectTurnVoice:async lang=>{
        assert.equal(lang,'mixed');
        if(kind==='withdraw')server.bridge.forgetPublicContext();
        if(kind==='interrupt')ui.handoffSequence.current++;
      },
      checkWeb:query=>{traces.push(query);return '';}};
    const button=runInNewContext(js+'\ncheckSourcesButton',ui)(
      kind==='copied'?JSON.parse(JSON.stringify(live)):live);
    if(kind==='copied'||kind==='private'){assert.equal(button,null);continue;}
    button.onPress();
    assert.equal(typeof yes,'function');
    assert.equal(traces.length,0);
    if(kind==='stale')ui.handoffSequence.current++;
    if(kind!=='cancel'){yes();await work;yes();}
    assert.equal(traces.length,kind==='confirmed'?1:0,kind);
    if(traces.length)assert.equal(traces[0].terms,publicSourceQuery(question).terms);
    assert.equal(server.requests.length,1);
  }
});

test('reviewing an ordinary Workers turn can pin a model without changing automatic ranking',async()=>{
  const {llama70,reviewedLlamaKey,webGrantKey}=await import('../intelligence/routes.ts');
  const a=dual(workersReview);
  a.storage.set(reviewedLlamaKey,workersReview);
  assert.equal(await a.bridge.researchLease(),undefined);
  a.native.workersModelEligibility=async(id,account,key,m)=>m===llama70?200:424;
  a.native.workersGeneration=async(id,account,key,body)=>{
    const data=JSON.parse(body);
    a.workers.push(data.model);
    return a.reply(id,'Warm air is less dense than its surroundings.','normal',data.model);
  };
  assert.equal(await a.ask(),undefined);
  assert.deepEqual(a.workers,[]);
  a.approve();
  const turn=await a.ask();
  assert.equal(turn?.model,llama70);
  assert.deepEqual(a.workers,[llama70]);
  a.storage.set(webGrantKey,workersReview);
  const grant=await a.bridge.researchLease();
  assert.ok(await grant.confirm());
  a.storage.delete(webGrantKey);
  assert.equal(await grant.confirm(),false);
  a.bridge.revokeOnline();
  assert.equal(grant.current(),false);
  a.storage.set('inference.mode',workersMode);
  assert.equal((await a.ask())?.model,gemma);
  assert.equal(a.requests.length,0);
  a.storage.set('inference.mode','phone');
  a.storage.set(webGrantKey,'phone');
  assert.equal(await a.bridge.researchLease(),undefined);
});

test('a per-turn Workers answer with reversed roles is disputed before publication, with no tool or second model call',async()=>{
  const {llama70,reviewedLlamaKey}=await import('../intelligence/routes.ts');
  for(const reversed of [true,false]){
    const a=cold(workersReview),chosen=[],visible=[];
    a.storage.set(workersKey,JSON.stringify({account:'a'.repeat(32),token:'b'.repeat(40)}));
    a.storage.set(reviewedLlamaKey,workersReview);
    a.native.workersModelEligibility=async(id,account,key,model)=>model===llama70?200:424;
    a.native.workersGeneration=async(id,account,key,body)=>{
      const {model}=JSON.parse(body);
      chosen.push(model);
      return a.reply(id,{kind:'conversation',answer:reversed?'Vibration causes friction.':'Friction causes vibration when surfaces slip and stick.'},'normal',model);
    };
    a.approve();
    const value=await a.bridge.onlineConversation({
      text:'How does friction cause vibration?',language:'en',privateContext:false,current:()=>true,
      signal:new AbortController().signal,disputed:()=>visible.push('check'),progress:()=>{}});
    assert.deepEqual(chosen,[llama70]);
    assert.equal(a.requests.length,0);
    assert.equal(a.bridge.lastRoute().stages.attempts[0].review,reversed?'uncertain':'accepted');
    assert.deepEqual(visible,reversed?['check']:[]);
    assert.equal(value?.model,reversed?undefined:llama70);
    assert.equal(a.bridge.lastRoute().stages.playbackMs,undefined);
  }
});

test('four individually reviewed turns retain scoped user questions only on the same service',async()=>{
  const {reviewedThreadKey,reviewedLlamaKey,llama70}=await import('../intelligence/routes.ts');
  for(const mode of [workersReview,free.freeMode,workersMode,free.automaticMode]){
    const a=dual(mode),sent=[];
    const workers=[workersReview,workersMode].includes(mode),review=[workersReview,free.freeMode].includes(mode);
    a.storage.set(contextKey,mode);
    a.storage.set(reviewedThreadKey,mode);
    if(mode===workersReview)a.storage.set(reviewedLlamaKey,mode);
    a.native.workersModelEligibility=async()=>200;
    const answer=(id,data)=>{
      sent.push(data.messages[1].content);
      return a.reply(id,{kind:'conversation',answer:'Paudhon ke liye halka pot use kar sakte hain.'},'normal',workers?data.model:'isolated/free');
    };
    a.native.workersGeneration=async(id,account,key,body)=>answer(id,JSON.parse(body));
    a.respond(answer);
    const questions=['Chhoti balcony mein kam dhoop ho toh herbs kaise ugte hain?',
      'Usme paani kaise niklega?', 'Actually dhoop bas subah aati hai.', 'Pehli condition bhi rakhni hai, kya karun?'];
    for(const [i,text] of questions.entries()){
      if(review)a.approve();
      const result=await a.ask(text,'mixed',undefined,questions[i-1]);
      assert.ok(result?.current(),mode+' '+i+' '+JSON.stringify(a.bridge.lastRoute()));
      if(mode===workersReview)assert.equal(result.model,llama70);
      result.accept();
      const disclosed=sent[i];
      assert.ok(!disclosed.includes('halka pot'));
      if(review)assert.ok(a.dialog().includes(disclosed));
      if(i)assert.deepEqual(JSON.parse(disclosed),{...(review&&i>1?{earlierPublicQuestions:questions.slice(0,i-1)}:{}),
        previousPublicQuestion:questions[i-1],currentQuestion:text});
      else assert.equal(disclosed,text);
    }
    assert.equal(sent.length,4);
    a.bridge.forgetPublicContext();
    a.approve();
    await a.ask('Which herb is aromatic?','en',undefined,questions.at(-1));
    assert.equal(sent.at(-1),'Which herb is aromatic?');
  }
});

test('reviewed questions expire together and cannot cross service, interruption or revocation',async()=>{
  const {reviewedThreadKey}=await import('../intelligence/routes.ts');
  const memory=publicMemory();
  memory.keep('start','workers',2,100);
  memory.keep('next','workers',2,1000,true);
  assert.deepEqual(memory.read('next',2,1200).earlier,['start']);
  assert.equal(memory.read('next',2,180100),undefined);
  memory.keep('start','workers',2,100);
  memory.keep('next','openrouter',2,1000,true);
  assert.equal(memory.read('next',2,1200).earlier,undefined);
  for(const act of ['interrupt','revoke']){
    const a=dual(free.freeMode);
    a.storage.set(contextKey,free.freeMode);a.storage.set(reviewedThreadKey,free.freeMode);
    a.approve();
    const first=await a.ask('What keeps a sail taut?');
    first.accept();
    if(act==='interrupt')first.playback.finish(false);
    else{
      const original=a.storage.get.bind(a.storage);
      let reads=0;
      a.storage.get=k=>k===reviewedThreadKey&&++reads>1?undefined:original(k);
    }
    a.approve();
    await a.ask('Why does that help?','en',undefined,'What keeps a sail taut?');
    if(act==='interrupt')assert.equal(a.requests.at(-1).messages[1].content,'Why does that help?');
    else assert.equal(a.requests.length,1);
  }
});
