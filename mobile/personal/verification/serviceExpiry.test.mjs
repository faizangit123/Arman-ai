// Deterministic component lifecycle with a stalled speech port. No OS
// timers, authorization prompt, network transport, playback or microphone.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as routes from '../intelligence/routes.ts';

const code=ts.transpileModule(readFileSync(new URL('../ServiceCheck.tsx',import.meta.url),'utf8'),{
  compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022},
}).outputText;
function mount(stallBeforeReply=false){
  let index=0,clock=10000,finished,signal,caption,background;
  const values=[],timers=new Set(),calls=[],actions=[],labels=[];
  const React={
    createElement:(type,props,...children)=>{
      if(type==='Action')actions.push(props);
      if(type==='Text')labels.push(children.join(''));
      return null;
    },
    useState(initial){
      const at=index++;
      if(at>=values.length)values[at]=initial;
      return [values[at],next=>{values[at]=typeof next==='function'?next(values[at]):next;}];
    },
    useRef(initial){const at=index++;return values[at]??={current:initial};},
    useEffect(callback,deps){
      const at=index++;
      if(values[at]&&values[at].dep===deps[0])return;
      values[at]?.release?.();
      values[at]={dep:deps[0],release:callback()};
    },
  };
  const ticket={expires:clock+180000,turn:1,service:'openrouter',language:'en'};
  const api={},route={stages:{attempts:[]}};
  const bridge={
    lastCheck:()=>undefined,lastRoute:()=>route,discardSample:()=>{},
    checkService:async(service,language,job,current,progress,prev)=>{
      calls.push(prev);
      signal=job;
      if(prev&&stallBeforeReply){
        progress('consent');
        await new Promise(resolve=>{finished=resolve;});
      }
      progress('received');
      return {current:()=>current()&&(!prev||prev.expires>clock),ticket:prev?undefined:ticket,
        answer:prev?'second answer':'first answer',deadlineMs:prev?.expires??Infinity,
        playback:{current,caption(){}}};
    },
  };
  const ports={'react':React,'react-native':{Text:'Text',View:'View',
    AppState:{currentState:'active',addEventListener:(_name,fn)=>{background=fn;return {remove(){}};}}},
    './AssistantUI':{Action:'Action'},'./design':{design:{color:{}}},'./intelligence/routes':routes,
    './intelligence/androidOnline':bridge};
  runInNewContext(code,{exports:api,require:key=>ports[key],AbortController,Date:{now:()=>clock},
    setTimeout:(callback,delay)=>{const job={callback,when:clock+delay};timers.add(job);return job;},
    clearTimeout:job=>timers.delete(job)});
  const audio={muted:true,blocked:false,play:async sample=>{
    caption=sample.caption;
    caption('second',true);
    await new Promise(resolve=>{finished=resolve;});
  }};
  const draw=()=>{
    actions.length=labels.length=index=0;
    api.ServiceCheck({audio,mode:'public-automatic-v1',saved:{openrouter:true,workers:false}});
    return labels.join(' ');
  };
  async function tap(title){
    draw();
    const button=actions.find(b=>b.title.startsWith(title));
    assert.ok(button&&!button.disabled,title);
    button.onPress();
    await new Promise(resolve=>setImmediate(resolve));
    return draw();
  }
  function advance(ms){
    clock+=ms;
    for(const job of [...timers])if(job.when<=clock){timers.delete(job);job.callback();}
    return draw();
  }
  return {audio,calls,draw,tap,advance,ticket,aborted:()=>signal.aborted,background:()=>background('background'),
    late:async()=>{caption?.('second answer',true);finished();await new Promise(resolve=>setImmediate(resolve));return draw();}};
}

test('a correction expires while Android is still playing and late words cannot restore it',async()=>{
  const view=mount();
  assert.match(await view.tap('Check account'),/first answer/);
  view.advance(179000);
  view.audio.muted=false;
  assert.match(await view.tap('Review correction'),/Playing/);
  assert.match(view.advance(999),/second/);
  assert.equal(view.aborted(),false);
  const final=view.advance(1);
  assert.equal(view.aborted(),true);
  assert.match(final,/Correction expired/);
  assert.doesNotMatch(final,/second|Playing|callback complete/);
  assert.equal(await view.late(),final);
  assert.deepEqual(view.calls,[undefined,view.ticket]);
});
test('background interruption during the correction clears transient text and retires the timer',async()=>{
  const view=mount();
  await view.tap('Check account');
  view.audio.muted=false;
  await view.tap('Review correction');
  view.background();
  assert.equal(view.aborted(),true);
  assert.doesNotMatch(await view.late(),/first answer|second|Playing/);
  assert.doesNotMatch(view.advance(180001),/expired|Playing|second/);
});

test('correction expiry cancels pending consent and retains only the original observations',async()=>{
  const view=mount(true);
  const first=await view.tap('Check account');
  assert.doesNotMatch(first,/Did you hear/);
  await view.tap('Yes');
  view.advance(179500);
  const waiting=await view.tap('Review correction');
  assert.match(waiting,/Waiting for approval/);
  assert.match(waiting,/Useful · Yes · Heard · Unreported/);
  assert.doesNotMatch(waiting,/first answer|second answer/);
  const stopped=view.advance(500);
  assert.match(stopped,/Correction expired/);
  assert.equal(view.aborted(),true);
  assert.equal(await view.late(),stopped);
  assert.doesNotMatch(await view.tap('Clear test'),/Original sample|Useful · Yes/);
});
