// Real sample coordinator, App.speak, locale and caption logic. The event
// source, transport and handset are isolated. No microphone or audible TTS.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {transportSession as session,bound} from './isolatedOnline.mjs';
import {publicChecks,publicCorrections,workersKey,workersMode,gemma} from '../intelligence/routes.ts';
import {replyLocale} from '../replyDelivery.ts';
import {captionPlayback,speechChunks} from '../conversational.ts';

const source=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const from=source.indexOf('  async function speak(text:string');
const end=source.indexOf('\n  useEffect(',from);
assert.ok(from>0&&end>from);
const code=ts.transpileModule(source.slice(from,end)+'\nspeak;',{
  compilerOptions:{target:ts.ScriptTarget.ES2022},
}).outputText;

function speaker(emit,language='mixed'){
  const events=new Map(),captions=[],issues=[],shown=[],played=[];
  const noop=()=>{},ref=current=>({current});
  const speak=runInNewContext(code,{
    setTimeout,clearTimeout,captionPlayback,speechChunks,replyLocale,locale:'en-US',
    savedReply:ref(null),handoffSequence:ref(0),approvedText:ref(''),utterance:ref(0),playback:ref(''),
    mode:ref('off'),mutedRef:ref(false),partialSpeech:ref(''),failedVoice:ref(''),speechRate:1,
    setCaptionTarget:noop,setSpeaking:noop,setSpeechCaption:v=>shown.push(v),wordPulse:noop,
    setSpeechIssue:v=>{if(v)issues.push(v);},recordPoint:noop,currentSpeech:()=>true,
    awaitingWebCorrection:()=>false,stopWebMonitor:noop,AppState:{currentState:'active'},
    silenceReply:ref(false),DeviceEventEmitter:{addListener:(name,fn)=>{
      events.set(name,fn);
      return {remove:()=>events.delete(name)};
    }},
    voiceOutput:{stop:async()=>{},play:async(id,text,language)=>{
      played.push({text,language});
      return emit(id,events.get('ArmanSpeechStarted'),events.get('ArmanSpeechRange'));
    }},
  });
  return {events,captions,issues,played,shown,play:sample=>speak(
    sample.answer,'',null,false,false,undefined,false,{route:sample.playback,language,
      caption:(text,ranged)=>captions.push({text,ranged})})};
}

test('a Hindi Workers correction uses the new answer and a range cannot impersonate a start',async()=>{
  const a=session(workersMode),sent=[];
  a.approve();
  a.storage.set(workersKey,JSON.stringify({account:'c'.repeat(32),token:'d'.repeat(40)}));
  a.native.generationEligibility=async(_id,service)=>service==='workers'?200:403;
  const drafts=['बुलबुले की दोनों सतहों से लौटने वाली प्रकाश तरंगें मिलकर कुछ रंगों को तेज़ कर देती हैं।',
    'कोण बदलने पर तेल की परत में रोशनी का रास्ता बदलता है, इसलिए अलग रंग उभरते हैं।'];
  a.native.workersGeneration=async(id,_account,_token,body)=>{
    const text=JSON.parse(body).messages[1].content;
    const focus=sent.length?publicCorrections.workers.hi:publicChecks.workers.hi;
    const answer=drafts[sent.length];
    sent.push(text);
    return a.reply(id,bound(focus,answer,'interference','hi'),'normal',gemma);
  };
  const output=speaker((id,start,range)=>{
    range({id,end:50});
    start(id);
    range({id,end:10});
    return 'done';
  },'hi');
  let ticket;
  for(const text of drafts){
    const response=await a.bridge.checkService('workers','hi',new AbortController().signal,()=>true,()=>{},ticket);
    assert.equal(response?.answer,text);
    ticket=response.ticket;
    await output.play(response);
    assert.equal(output.captions.at(-1).text,text);
    assert.equal(a.bridge.lastRoute().usage.cost,undefined);
    assert.ok(a.bridge.lastRoute().stages.completedMs>=0);
  }
  assert.equal(ticket,undefined);
  assert.equal(a.requests.length,0);
  assert.deepEqual(output.played.map(p=>p.text),drafts);
  assert.equal(output.captions[0].text,'');
  assert.equal(output.events.size,0);
  assert.deepEqual(JSON.parse(sent[1]),{previousPublicQuestion:publicChecks.workers.hi,currentQuestion:publicCorrections.workers.hi});
});

const first='Metal aapke haath se heat jaldi kheenchta hai.';
const second='Ceramic ke muqable metal haath ki heat zyada tezi se leta hai.';
function isolated(){
  const a=session();
  a.approve();
  const ask=(controller,ticket)=>{
    const focus=(ticket?publicCorrections:publicChecks).openrouter.mixed;
    a.respond(id=>a.reply(id,bound(focus,ticket?second:first,'thermal conduction','mixed')));
    return a.bridge.checkService('openrouter','mixed',controller.signal,()=>true,()=>{},ticket);
  };
  return {a,ask};
}

test('actual sample speech dispatch follows a separately approved correction and publishes only completed ranges',async()=>{
  const {a,ask}=isolated();
  const output=speaker((id,start,range)=>{
    range({id,end:20});
    start('stale');
    start(id);
    range({id:'stale',end:24});
    range({id,end:3});
    range({id,end:8});
    return 'done';
  });
  const initial=await ask(new AbortController());
  await output.play(initial);
  assert.equal(output.captions.find(c=>c.text)?.text,'Metal');
  assert.ok(output.captions.some(c=>c.ranged&&c.text==='Metal'));
  // Finish fills remaining words, and is never itself a spoken range.
  assert.equal(output.captions.at(-1).ranged,false);
  assert.equal(output.captions.at(-1).text,first);
  assert.ok(a.bridge.lastRoute().stages.completedMs>=0);
  const stages=a.bridge.lastRoute().stages;
  assert.ok(stages.playbackMs<=stages.captionMs);
  assert.ok(stages.captionMs===stages.rangeMs&&stages.rangeMs<=stages.completedMs);
  const follow=await ask(new AbortController(),initial.ticket);
  await output.play(follow);
  assert.equal(output.captions.at(-1).text,second);
  assert.deepEqual(output.played,[first,second].map(text=>({text,language:replyLocale('en-US','mixed',text)})));
  assert.equal(output.shown.at(-1),'');
  assert.equal(output.events.size,0);
  assert.deepEqual(output.issues,[]);
  assert.equal(a.requests.length,2);
  assert.equal(follow.ticket,undefined);
});

test('aborted sample and missing Android start never count as completed speech or allow a correction',async()=>{
  for(const cancel of [true,false]){
    const {a,ask}=isolated();
    const job=new AbortController(),initial=await ask(job);
    let late;
    const output=speaker((id,start,range)=>{
      if(cancel){
        start(id);
        job.abort();
      }
      late=()=>range({id,end:first.length});
      late();
      return 'done';
    });
    await output.play(initial);
    late();
    assert.equal(output.shown.at(-1),'');
    assert.ok(!output.captions.some(c=>c.text));
    assert.equal(output.events.size,0);
    const stages=a.bridge.lastRoute().stages;
    assert.equal(stages.completedMs,undefined);
    assert.equal(stages.captionMs,undefined);
    assert.equal(stages.rangeMs,undefined);
    assert.equal(stages.interrupted,true);
    assert.equal(await ask(new AbortController(),initial.ticket),undefined);
    assert.equal(a.requests.length,1);
  }
});
