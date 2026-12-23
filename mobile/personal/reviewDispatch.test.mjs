// Run the actual app handlers against disposable ports only. This suite
// must not have access to Android, a mailbox, the network or any recipient.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {calendarGate} from './calendarRequest.ts';
import {matchesReview,draftObservation,followUpTarget,sameFollowUp} from './draftReview.ts';
import {isThreadReply,maySubmit} from './replyReview.ts';

const source=readFileSync(new URL('./App.tsx',import.meta.url),'utf8');
const syntax=ts.createSourceFile('App.tsx',source,ts.ScriptTarget.Latest,true);
const names=['reviewCalendar','calendarIssue','calendarObservation','submitReviewedAction','submitReview',
  'draftFailure','reviewFact','channel','readDraft','presentReview','followUpReview','dismissDraft'];
const handlers=[];
function collect(node){
  if(ts.isFunctionDeclaration(node)&&names.includes(node.name?.text))handlers.push(node.getText(syntax));
  ts.forEachChild(node,collect);
}
collect(syntax);
assert.equal(handlers.length,names.length);
const compiled=ts.transpile(handlers.join('\n'),{target:ts.ScriptTarget.ES2022});
const ref=current=>({current});
function harness(){
  const calls=[],facts=[];
  const port={
    calendarGate,matchesReview,draftObservation,isThreadReply,maySubmit,followUpTarget,sameFollowUp,
    accountKey:account=>account.id,selectedMailbox:async()=>({id:'one'}),
    event:ref({}),eventReview:ref(null),pendingReview:ref(null),draftWrite:ref(Promise.resolve()),journal:ref([]),
    observation:ref(),handoffSequence:ref(1),AppState:{currentState:'active'},temporary:false,
    mutedRef:ref(false),readingDraft:ref(false),journalingTurn:ref(false),approvedText:ref(''),savedReply:ref(),
    observed:data=>{facts.push(data);return '';},
    showReview:value=>{port.pendingReview.current=value;},
    setCalendarReceipt:()=>{},clearSubmittedEvent:async()=>{},
    persistConversation:async()=>{assert.equal(port.eventReview.current,null);calls.push('checkpoint');},
    permissionOpen:ref(false),PermissionsAndroid:{PERMISSIONS:{SEND_SMS:'sms',CALL_PHONE:'call'},check:async()=>true},
    phoneApps:{
      directSmsSupported:true,
      sendSms:async(...args)=>{calls.push(args);return 'fixture';},
      saveEvent:async(...args)=>{calls.push(args);return {state:'inserted'};},
    },
  };
  const methods=runInNewContext(compiled+'\n({'+names.join(',')+'})',port);
  return {calls,facts,port,...methods};
}
const meeting=()=>{
  const start=Date.now()+86400000;
  return {title:'Office hours',start,end:start+1800000,selected:0,calendars:[{name:'Desk',id:'42'}],conflictSignature:''};
};
const sms=()=>({destination:{name:'Fixture',address:'fake'},request:{kind:'sms',body:'Test text'},subject:''});

test('calendar dispatch consumes approval before a write, never repeats after receipt or an uncertain result',async()=>{
  for(const outcome of ['uncertain','verified']){
    const {calls,port,reviewCalendar,facts}=harness();
    if(outcome==='uncertain')port.phoneApps.saveEvent=async()=>{calls.push('attempt');throw Error('uncertain');};
    const item=meeting();port.eventReview.current=item;
    const action={kind:'save',override:false};
    await reviewCalendar(item,action);
    assert.equal(facts.at(-1).kind,outcome==='uncertain'?'failure':'calendar');
    assert.equal(calls[0],'checkpoint');
    await reviewCalendar(item,action);
    assert.equal(calls.length,2);
  }
});

test('a native conflict change requires a new review and an explicit override on the current object',async()=>{
  const {calls,port,reviewCalendar,facts}=harness();
  const first=meeting();port.eventReview.current=first;
  const save=port.phoneApps.saveEvent;
  port.phoneApps.saveEvent=async()=>({signature:'changed',description:'Other event'});
  await reviewCalendar(first,{kind:'save',override:false});
  assert.equal(facts.at(-1).stage,'conflict');
  const updated=port.eventReview.current;
  port.phoneApps.saveEvent=save;
  await reviewCalendar(first,{kind:'save',override:true});
  await reviewCalendar(updated,{kind:'save',override:false});
  assert.equal(calls.length,1);
  await reviewCalendar(updated,{kind:'save',override:true});
  assert.equal(calls.at(-1).at(-1),'changed');
  assert.equal(facts.at(-1).stage,'inserted');
});

test('review taps and readback cannot submit an obsolete destination or duplicate a simulated SMS',async()=>{
  const {calls,port,submitReview,readDraft}=harness();
  const current=sms();port.pendingReview.current=current;
  await submitReview(sms());
  await readDraft(current);
  assert.equal(calls.length,0);
  assert.equal(port.approvedText.current,'Fixture. fake. Test text');
  await submitReview(current);
  assert.equal(port.observation.current.stage,'Android submission');
  await submitReview(current);
  assert.deepEqual(calls,[['fake','Test text']]);
});

test('interruption while checking Android permission prevents submission even when access is granted',async()=>{
  const {calls,port,submitReview}=harness();
  const draft=sms();port.pendingReview.current=draft;
  port.PermissionsAndroid.check=async()=>{port.handoffSequence.current++;return true;};
  await assert.rejects(submitReview(draft),/interrupted/);
  assert.deepEqual(calls,[]);
  assert.equal(port.pendingReview.current,null);
});

test('a second tap cannot consume a pending approval while secure removal is in flight',async()=>{
  const {calls,port,submitReview}=harness();
  const draft=sms();port.pendingReview.current=draft;
  let release;
  port.draftWrite.current=new Promise(done=>{release=done;});
  const first=submitReview(draft);
  assert.equal(port.pendingReview.current,null);
  await submitReview(draft);
  assert.equal(calls.length,0);
  release();
  await first;
  assert.equal(calls.length,1);
});

test('follow-up generation rechecks account, addressee and status and never receives message content',async()=>{
  for(const change of ['account','destination','closed','interrupted','none']){
    const {port,followUpReview,dismissDraft,calls,facts}=harness();
    const item={id:5,kind:'follow',state:'follow up',review:{
      mailAccount:'one',subject:'Private subject',destination:{name:'Rowan',address:'one@example.test'},
      request:{kind:'email',body:'Private message'},cc:['cc@example.test'],goalId:'previous',
    }};
    port.mailJobs=async()=>[item];
    port.generate=async value=>{
      assert.equal(JSON.stringify(value),JSON.stringify({kind:'followup',purpose:'request an update'}));
      if(change==='account')port.selectedMailbox=async()=>({id:'two'});
      if(change==='destination')item.review.destination.address='other@example.test';
      if(change==='closed')item.state='reply received';
      if(change==='interrupted')port.handoffSequence.current++;
      return 'Any update on the previous email?';
    };
    await followUpReview(5);
    assert.equal(calls.length,0);
    if(change==='none'){
      assert.equal(port.pendingReview.current.destination.address,'one@example.test');
      assert.equal(port.pendingReview.current.cc,undefined);
      assert.equal(facts.at(-1).stage,'review');
      await dismissDraft(port.pendingReview.current);
      assert.equal(port.pendingReview.current,null);
      assert.equal(facts.at(-1).stage,'dismissed');
    }else{
      assert.equal(port.pendingReview.current,null,change);
      assert.equal(facts.at(-1).kind,'failure');
    }
  }
});
