// Run the actual app handlers against disposable ports only. This suite
// must not have access to Android, a mailbox, the network or any recipient.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {readSelection} from './mailReading.ts';
import {calendarGate} from './calendarRequest.ts';
import {matchesReview,draftObservation,followUpTarget,sameFollowUp} from './draftReview.ts';
import {isThreadReply,maySubmit} from './replyReview.ts';

const source=readFileSync(new URL('./App.tsx',import.meta.url),'utf8');
const syntax=ts.createSourceFile('App.tsx',source,ts.ScriptTarget.Latest,true);
import {reviewedReminder,sameReminder} from './reminderDialogue.ts';
import {sourceResponse,refreshedSource} from './research.ts';
import {prepareMemory,currentMemory} from './memoryReview.ts';
import {sameMeetingReview} from './meetingAlerts.ts';
import {staleWeb,pageComparison} from './webResearch.ts';
const names=['advanceReminder','exportSchedule','emailAlertPreview','readMailboxItem','cancelScheduled','alertSetting','routineReview','routineDecision','checkMeetingReceipt','cite','evidence','followWeb','groupCommand','reviewMeetingCommand','reviewMeetingPermission','queueMemory','reviewMemoryAction','removeRelationship',
  'interruptedControl','checkInbox','connectAccount','showInbox','searchControl','chooseRecipient','decideSuggestion','memoryDecision','whatsappSelection','followSource','researchTopic','reminderProposal','reminderProblem','reminderControl','processReminder','resumePhoneAction',
  'loadWhatsApp','loadAlerts','latestReply','reviewCalendar','calendarIssue','calendarObservation','dispatchChannel','submitReviewedAction','submitReview',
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
function recovery(){
  const facts=[],calls=[];
  const port={
    reminderPeers:ref([]),redrawReview(){},reviewedReminder,sameReminder,matchesReview,draftObservation,silenceReply:ref(false),event:ref({}),performance,recentAlarm:ref(null),reminderDraft:ref(null),blockedPhone:ref(null),
    handoffSequence:ref(1),AppState:{currentState:'active'},setTab(){},temporary:true,
    observed:data=>{facts.push(data);return '';},
    hasPhoneAccess:async()=>true,rememberBlocked:async value=>{port.blockedPhone.current=value;},
    scheduleReminder:async (spec,current)=>{assert.ok(current());calls.push(spec);},
    Notifications:{getAllScheduledNotificationsAsync:async()=>[]},setScheduled(){},
    pendingReview:ref(null),dictating:ref(null),lastMessageSource:ref(''),selectedPreview:ref(''),whatsList:ref([]),
    setAccessGoal(){},SecureStore:{deleteItemAsync:async()=>{}},
    phoneApps:{mailPreviewsSupported:true,connections:async()=>({mailAlerts:true,prioritySources:{}}),
      notificationAction:async kind=>{calls.push(kind);return JSON.stringify([{name:'Private',body:'Secret',important:true,key:'k'}]);}},
    setPreviewRows:items=>{port.rows=items;},
  };
  Object.defineProperty(port,'reviewStore',{get:()=>port.SecureStore});
  runInNewContext(compiled,port);
  return {port,calls,facts};
}
test('approving a commitment consumes one review and leaves a separate reminder pending',async()=>{
  const {port,calls,facts}=recovery();
  const review={action:'add',previous:null,issued:Date.now(),fact:{kind:'commitment',due:Date.now()+1800000,value:'Sample task'}};
  Object.assign(port,{proposedFact:ref(review),temporary:false,additional:ref([]),journal:ref([]),
    persistConversation:async()=>{assert.equal(port.proposedFact.current,null);calls.push('checkpoint');},
    applyMemory:async(shown,active)=>{assert.equal(shown,review);assert.ok(active());calls.push('write');return 17;}});
  await port.memoryDecision({...review},true);
  assert.equal(calls.length,0);
  await port.memoryDecision(review,true);
  assert.deepEqual(calls,['checkpoint','write']);
  assert.equal(facts.at(-1).kind,'reminderReview');
  assert.equal(port.additional.current[0].id,17);
  const reminder=port.reminderDraft.current;
  await port.memoryDecision(review,true);
  assert.deepEqual(calls,['checkpoint','write']);
  await port.reminderControl(reminder,'approve');
  assert.deepEqual(calls.map(x=>typeof x==='string'?x:'schedule'),
    ['checkpoint','write','checkpoint','schedule','checkpoint']);
  assert.equal(calls[3].at,review.fact.due);
  assert.equal(calls[3].body,review.fact.value);
  assert.equal(port.reminderDraft.current,null);
  assert.equal(facts.at(-1).kind,'reminder');
});
test('a lost memory receipt never reopens an approval or triggers an alert',async()=>{
  const {port,calls}=recovery();
  const review={action:'replace',fact:{kind:'preference',value:'Example'}};
  Object.assign(port,{proposedFact:ref(review),temporary:false,additional:ref([]),journal:ref([]),
    persistConversation:async()=>{},applyMemory:async()=>{calls.push('attempt');throw Error('Unverified');}});
  await assert.rejects(port.memoryDecision(review,true),/Unverified/);
  await port.memoryDecision(review,true);
  assert.equal(port.reminderDraft.current,null);
  assert.deepEqual(calls,['attempt']);
});
test('picker and voice require the same active preview rather than another notification at its rank',async()=>{
  const {port,calls,facts}=recovery();
  await port.loadWhatsApp(false);
  const item=port.whatsList.current[0];
  await port.whatsappSelection(item,false);
  assert.equal(facts.at(-1).count,1);
  assert.equal(port.rows[0],'Private · Secret');
  port.phoneApps.notificationAction=async()=>JSON.stringify([{...item,body:'Changed',reply:true}]);
  await port.whatsappSelection(item,true,'Proposed reply');
  assert.equal(facts.at(-1).kind,'failure');
  assert.equal(port.dictating.current,null);
  assert.deepEqual(calls,['whatsapp','whatsapp']);
});
test('an article handoff rechecks the exact reference and stops after changes or a spoken interruption',async()=>{
  const {port,calls,facts}=recovery();
  const first={url:'https://en.wikipedia.org/wiki/Almond',title:'Almond',excerpt:'A tree.'};
  const second={url:'https://en.wikipedia.org/wiki/Hazel',title:'Hazel',excerpt:'A shrub.'};
  const report={topic:'Trees',state:'done',checkedAt:Date.now(),items:[first,second]};
  let next=[second,first],reads=0,interrupt=false;
  Object.assign(port,{sourceResponse,refreshedSource,publicTerms:()=>true,
    lookup:ref(null),AbortController,setTimeout,clearTimeout,setStep(){},setResearch(){},
    publicLookup:async()=>{reads++;if(interrupt)port.handoffSequence.current++;return next;}});
  port.phoneApps.openWebsite=async url=>calls.push(url);
  const open=()=>port.followSource(report,{kind:'open',index:0});
  await open();
  assert.deepEqual(calls,[first.url]);
  assert.equal(facts.at(-1).kind,'handoff');
  next=[{...first,excerpt:'Changed.'},second];await open();
  assert.equal(facts.at(-1).kind,'failure');
  next=[first,second];interrupt=true;await open();
  assert.equal(facts.at(-1).kind,'failure');
  report.checkedAt-=900000;await open();
  assert.equal(reads,3);
  assert.deepEqual(calls,[first.url]);
});
test('permission return opens a fresh review and ignores stale or repeated approval taps',async()=>{
  const {port,calls,facts}=recovery();
  const spec={key:'once',at:Date.now()+900000,body:'Library'};
  const request=port.blockedPhone.current={access:'Notifications',action:{kind:'reminder',reminder:spec}};
  await port.resumePhoneAction(request);
  assert.equal(facts.at(-1).kind,'reminderReview');
  assert.equal(calls.length,0);
  const shown=port.reminderDraft.current;
  port.reminderDraft.current={...shown,body:'Changed'};
  await port.reminderControl(shown,'approve');
  await port.resumePhoneAction(request);
  assert.equal(calls.length,0);
  const changed=port.reminderDraft.current;
  await port.reminderControl(changed,'approve');
  assert.equal(facts.at(-1).receipt,spec.key);
  await port.reminderControl(changed,'approve');
  assert.equal(calls.length,1);
  assert.equal(calls[0].body,'Changed');
});
test('blocked reads check foreground identity again after access and disclose only scope and count',async()=>{
  const {port,calls,facts}=recovery();
  const request=port.blockedPhone.current={access:'Notification access',action:{kind:'important'}};
  port.hasPhoneAccess=async()=>{port.AppState.currentState='background';return true;};
  await port.resumePhoneAction(request);
  assert.equal(calls.length,0);
  port.AppState.currentState='active';port.hasPhoneAccess=async()=>true;
  port.phoneApps.notificationAction=async kind=>{calls.push(kind);return '[{"source":"email","title":"Private","body":"Secret"}]';};
  await port.resumePhoneAction(request);
  assert.deepEqual(calls,['priorityRows']);
  assert.equal(port.rows[0],'email · Private · Secret');
  assert.deepEqual({...facts.at(-1)},{kind:'summaryCount',scope:'notifications',count:1,priority:true});
  await port.resumePhoneAction(request);
  assert.equal(calls.length,1);
});
test('a pending draft or disabled WhatsApp source prevents reading a fresh recipient',async()=>{
  const {port,calls,facts}=recovery();
  port.pendingReview.current={};
  await port.loadWhatsApp(true);
  port.pendingReview.current=null;
  await port.loadWhatsApp(false);
  assert.deepEqual({...facts.at(-1)},{kind:'summaryCount',scope:'WhatsApp',priority:false,count:1});
  port.phoneApps.connections=async()=>({mailAlerts:true,prioritySources:{whatsapp:false}});
  await port.latestReply('Draft text');
  assert.deepEqual(calls,['whatsapp']);
  assert.doesNotMatch(JSON.stringify(facts),/Private|Secret|Draft text/);
});
import {reviewedChannel} from './channelProof.ts';
function harness(){
  const calls=[],facts=[];
  const port={
    AbortController,reviewedChannel,channelRun:ref(null),silenceReply:ref(false),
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
      reserveChannel:async()=> 'fixture-id',revokeChannel:()=>{},
      sendSms:async(number,body,id)=>{assert.equal(id,'fixture-id');calls.push([number,body]);
        return {kind:'directSms',id,stage:'submitted',checked:Date.now()};},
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
test('day review rejects stale approval and never schedules on notification permission return',async()=>{
  const {port,facts,calls}=recovery();
  const event={id:'e',title:'fixture',start:30,end:40,place:'room',allDay:false};
  const goal={id:'g',meetingAlerts:{minutes:15,rows:[{event,selected:true,status:'pending'}]}};
  let granted=false;
  Object.assign(port,{shownMeetings:ref(null),sameMeetingReview,showGoalPage(){},
    confirmMeetingAlerts:async shown=>{calls.push(shown.id);return goal;},reportGoal:()=>''});
  port.Notifications.getPermissionsAsync=async()=>({granted,canAskAgain:true});
  port.Notifications.requestPermissionsAsync=async()=>{granted=true;return {granted};};
  const present=()=>port.shownMeetings.current={goal:structuredClone(goal),at:Date.now()};
  present();
  await port.reviewMeetingCommand(goal);
  assert.equal(facts.at(-1).state,'review required');
  await port.reviewMeetingCommand(goal);
  assert.equal(facts.at(-1).state,'interrupted');
  present();goal.meetingAlerts.minutes=30;
  await port.reviewMeetingCommand(goal);
  assert.equal(calls.length,0);
  present();
  await port.reviewMeetingCommand(goal);
  await port.reviewMeetingCommand(goal);
  assert.deepEqual(calls,['g']);
});
test('memory control binds full row and cannot overwrite a later relationship',async()=>{
  const {port,facts,calls}=recovery();
  const item={id:22,kind:'preference',label:'tea',value:'green',source:'fixture',created:42};
  Object.assign(port,{temporary:false,eventReview:ref(null),proposedFact:ref(null),prepareMemory,currentMemory,
    listFacts:async()=>[{...item}],SecureStore:{getItemAsync:async()=> 'changed',deleteItemAsync:async()=>calls.push('delete')}});
  await port.reviewMemoryAction({kind:'forgetLink',id:'first',role:'friend'});
  await port.reviewMemoryAction({kind:'remove',item:{...item,created:41}});
  assert.equal(port.proposedFact.current,null);
  assert.equal(facts.at(-1).state,'interrupted');
  await port.reviewMemoryAction({kind:'remove',item});
  assert.equal(port.proposedFact.current.action,'remove');
  assert.deepEqual(calls,[]);
});
test('account authorization does not replay the saved question or expose results from another account',async()=>{
  const {port,facts,calls}=recovery();
  const account={id:'visible',provider:'google',address:'fixture'};
  let selected=account,ready;
  Object.assign(port,{permissionOpen:ref(false),mailboxGoalRef:ref('previous'),mailboxes:async()=>({accounts:[]}),
    connectMailbox:async()=>({selected:account.id}),selectedMailbox:async()=>selected,accountKey:a=>a.id,
    inbox:ref(null),selectedEmail:ref(null),mailIntent:ref(null),setGmailGoal(){},setInboxReady:id=>ready=id,
    readMail:async()=>{calls.push('read');selected={id:'new'};return [{sender:'private'}];}});
  await port.connectAccount('google',true,'previous');
  assert.equal(ready,account.id);
  assert.deepEqual(calls,[]);
  await port.checkInbox(ready);
  assert.equal(port.rows,undefined);
  assert.equal(port.inbox.current,null);
  assert.equal(facts.at(-1).state,'interrupted');
  await port.checkInbox(ready);
  assert.deepEqual(calls,['read']);
});
test('search controls preserve newer cards, suppress muted handoffs and avoid stale discard',async()=>{
  const {port,facts,calls}=recovery();
  const shown={kind:'rail'},newer={kind:'web'};
  Object.assign(port,{searchRef:ref(shown),parkedTrip:ref(null),mode:ref('talk'),mutedRef:ref(true),handoff:ref(null),
    markSearch:x=>port.searchRef.current=x,parkTrip:x=>port.parkedTrip.current=x,searchFact:(x,s)=>s,
    safeForVoiceSearch:()=>true,reviewIssue:()=>'',desk:{discard:async()=>{calls.push('discard');port.searchRef.current=newer;}}});
  assert.equal(await port.searchControl(shown,'open'),'review');
  assert.equal(port.handoff.current,null);
  assert.equal(await port.searchControl(shown,'pause'),'paused');
  assert.equal(await port.searchControl(shown,'resume'),'review');
  await port.searchControl(shown,'discard');
  await port.searchControl(shown,'discard');
  assert.equal(facts.at(-1).state,'interrupted');
  assert.equal(port.searchRef.current,newer);
  assert.deepEqual(calls,['discard']);
});
test('recipient chip and suggested action require the original selection',async()=>{
  const {port,calls}=recovery(),person={name:'fixture'},request={kind:'email'};
  Object.assign(port,{choices:ref([person]),awaitingContact:ref(request),contactHandoff:async()=>calls.push('review'),
    offerRef:ref('inbox'),offer:x=>port.offerRef.current=x,executeSuggestion:async x=>calls.push(x)});
  await port.chooseRecipient({...request},person,0);
  await port.chooseRecipient(request,{...person},0);
  await port.decideSuggestion('meeting',true);
  assert.deepEqual(calls,[]);
  await port.chooseRecipient(request,person,0);
  await port.decideSuggestion('inbox',true);
  await port.decideSuggestion('inbox',true);
  assert.deepEqual(calls,['review','inbox']);
});
import {answered} from './researchGroup.ts';
test('grouped public results deliver only independent current passages, retaining exact clocks and links',async()=>{
  const {port,calls,facts}=recovery();
  const item=(site,delta=0)=>({site,passage:'fixture passage '+delta,url:'https://'+site+'/article',checked:Date.now()-delta});
  const rows=[item('first.example',20),item('first.example',15),item('other.example',10)];
  const report={items:rows,query:{terms:'test'},selected:0};
  Object.assign(port,{waitingFor:(await import('./researchGroup.ts')).waitingFor,answered,additional:ref([]),staleWeb,pageComparison,setGroupPage(){},rememberGroup(){},keepWeb:row=>port.web=row});
  await port.groupCommand({rows:[{report,query:report.query}],selected:0},0);
  assert.equal(port.web,report);
  assert.equal(facts[0].site,rows[0].site);
  assert.equal(facts[0].url,rows[0].url);
  assert.equal(facts[0].checked,rows[0].checked);
  assert.equal(port.additional.current.length,1);
  assert.equal(port.additional.current[0].site,rows[2].site);
  assert.deepEqual(calls,[]);
  for(const rejected of [{report,query:{terms:'different'}},{report,query:report.query,paused:true}]){
    await port.groupCommand({rows:[rejected],selected:0},0);
    assert.equal(port.web,null);
    assert.equal(facts.at(-1).state,'unverified');
  }
  for(const checked of [Date.now()-900000,Date.now()+900000,NaN,undefined]){
    port.cite({...report,items:[{...rows[0],checked}]});
    assert.equal(facts.at(-1).state,'unverified');
  }
  port.cite({...report,cached:true});
  assert.equal(facts.at(-1).kind,'failure');
});
test('a stale web source selection cannot open a different report',async()=>{
  const {port,calls,facts}=recovery();
  const report={items:[{site:'first.example',url:'https://first.example/one',checked:Date.now()}],selected:0};
  Object.assign(port,{webRef:ref({...report}),checkWeb:async()=>calls.push('handoff')});
  await port.followWeb(report,{kind:'open',index:0});
  assert.equal(facts.at(-1).kind,'failure');
  assert.deepEqual(calls,[]);
});

test('routine approval binds the displayed row once and cannot cross a stale, hidden or failed review',async()=>{
  for(const fault of ['none','receipt','hidden','failed','interrupted','expired','dismiss']){
    const {port,calls,facts}=recovery();
    const row={id:17,state:'review',request:'Private subject',mailbox:'Private account'};
    Object.assign(port,{eventReview:ref(null),awaitingContact:ref(null),shownRoutine:ref(null),journal:ref([]),scope:r=>r.mailbox,routineTime:()=> 'Daily at 12:45',
      changeRoutine:async(review,action)=>{
        assert.equal(review.row,row);assert.ok(review.active());
        calls.push(action);return {...row,state:'on'};
      }});
    port.routineReview(row,'enable');
    assert.ok(port.rows[0].includes(row.request));
    assert.doesNotMatch(JSON.stringify(facts),/Private/);
    const shown=port.shownRoutine.current;
    port.journal.current.push({receipt:{...port.event.current,routineId:fault==='receipt'?99:17},interfaceOnly:fault==='failed'});
    if(fault==='hidden')port.AppState.currentState='background';
    if(fault==='interrupted')port.shownRoutine.current=null;
    if(fault==='expired')shown.at-=130000;
    await port.routineDecision(shown,fault!=='dismiss');
    assert.equal(facts.at(-1).kind,['none','dismiss'].includes(fault)?'status':'failure',fault);
    await port.routineDecision(shown,true);
    assert.deepEqual(calls,fault==='none'?['enable']:[]);
  }
});
test('meeting receipt preserves private title on screen and reports permission and calendar uncertainty',async()=>{
  for(const status of ['verified','off','changed','unverified','empty','expired','background']){
    const {port,calls,facts}=recovery();
    const at=Date.now()+(status==='expired'?-10000:900000);
    Object.assign(port,{readOccurrence:async()=>null,meetingReceipt:async()=>{
      if(status==='background')port.AppState.currentState='background';
      if(status==='unverified'||status==='empty')return {state:status};
      return {state:'listed',count:1,calendar:status==='changed'?'changed':'current',next:{key:'test-key',at,body:'Private subject'}};
    }});
    await port.checkMeetingReceipt([],status!=='off');
    assert.equal(facts.length,1);
    assert.equal(facts[0].kind,status==='verified'?'reminder':status==='off'?'status':status==='empty'?'summaryCount':'failure',status);
    if(status==='verified')assert.equal(facts[0].receipt,'test-key');
    assert.doesNotMatch(JSON.stringify(facts),/Private/);
    assert.deepEqual(calls,[]);
  }
});

test('preference status requires readback and does not imply notification delivery',async()=>{
  for(const fault of ['none','different','missing','lost','unsupported']){
    const {port,calls,facts}=recovery();
    port.setAvailable=()=>{};
    port.phoneApps.mailPreviewsSupported=fault!=='unsupported';
    port.phoneApps.alertPreference=async(key,value)=>{calls.push([key,value]);};
    port.phoneApps.connections=async()=>{
      if(fault==='lost')throw Error('interrupted');
      return {prioritySources:fault==='missing'?{}:{calendar:fault==='different'}};
    };
    await port.alertSetting('calendar','off');
    assert.equal(facts[0].state,fault==='unsupported'?'Full edition required':fault==='none'?'off':'unverified');
    assert.equal(calls.length,fault==='unsupported'?0:1);
  }
});

test('reminder cancellation checks the exact visible schedule after approval and reads it back',async()=>{
  const row={identifier:'a',content:{body:'Review',data:{at:1}},trigger:{type:'date',value:1}};
  for(const fault of ['none','change','duplicate','cancel','stop','remaining']){
    const {port,calls,facts}=recovery();
    let done;
    Object.assign(port,{scheduled:[row],run:action=>{done=action();},confirm:async()=>fault!=='cancel'});
    port.Notifications.cancelScheduledNotificationAsync=async id=>{calls.push(id);};
    port.Notifications.getAllScheduledNotificationsAsync=async()=>{
      if(fault==='stop')port.handoffSequence.current++;
      if(fault==='change')return [{...row,trigger:{type:'date',value:2}}];
      if(fault==='duplicate')return [row,row];
      return calls.length&&fault!=='remaining'?[]:[row];
    };
    port.cancelScheduled('a','Review');await done;
    assert.equal(calls.length,['none','remaining'].includes(fault)?1:0);
    assert.equal(facts[0].state,fault==='none'?'removed':fault==='cancel'?'unchanged':fault==='remaining'?'unverified':'interrupted');
  }
});

test('private highlights stay out of speech, history, and another mailbox after a switch',async()=>{
  for(const fault of ['none','stop','account','selection','model']){
    const {port,calls,facts}=recovery();
    const item={id:'example-id',thread:'a',subject:'Private subject'};
    let key='A';
    Object.assign(port,{inbox:ref({account:key,items:[item]}),selectedEmail:ref(null),accountKey:a=>a.key,
      generation:ref(null),readSelection,AbortController,selectedMailbox:async()=>({key}),
      readMailText:async()=>{calls.push('read');return {text:'Private one. Private two. Private three.',label:'Preview'};},
      rankMail:async()=>{
        calls.push('rank');
        if(fault==='stop')port.generation.current.abort();
        if(fault==='account')key='B';
        if(fault==='selection')port.inbox.current.items=[{...item,id:'other'}];
        return fault==='model'?'invalid':'{"first":2,"second":0}';
      }});
    await port.readMailboxItem({key},item,0,true);
    assert.deepEqual(calls,['read','rank']);
    assert.doesNotMatch(JSON.stringify([facts,port.event.current]),/Private|example-id/);
    if(fault==='none'){
      assert.equal(facts[0].state,'available');assert.equal(port.rows[1],'Private two.');
    }else if(fault==='model'){
      assert.equal(facts[0].state,'unverified');assert.match(port.rows[1],/Private three/);
    }else{
      assert.equal(facts[0].state,'interrupted');assert.equal(port.rows,undefined);
    }
  }
});

test('workbook status needs the published MediaStore receipt for the requested period',async()=>{
  const saved={range:'tomorrow',name:'Arman schedule tomorrow 123.xlsx',entries:0,bytes:4242,receipt:'content://media/external/downloads/7'};
  for(const patch of [{},{range:'today'},{bytes:0},{entries:-1},{name:'different.xlsx'},{receipt:'content://other/provider/7'}]){
    const {port,calls,facts}=recovery();
    Object.assign(port,{PermissionsAndroid:{PERMISSIONS:{READ_CALENDAR:'calendar'},check:async()=>true},
      NativeModules:{ScheduleWorkbook:{export:async range=>{calls.push(range);return {...saved,...patch};}}}});
    await port.exportSchedule('tomorrow');
    assert.deepEqual(calls,['tomorrow']);
    assert.equal(facts[0].kind,Object.keys(patch).length?'failure':'fileCopy');
  }
});
test('email alert preview reads never turn into a browser launch or a spoken private subject',async()=>{
  for(const fault of ['ok','denied','unsupported','revoked','background']){
    const {port,calls,facts}=recovery();
    port.phoneApps.mailPreviewsSupported=fault!=='unsupported';
    port.phoneApps.connections=async()=>({mailAlerts:fault!=='denied',prioritySources:{}});
    port.phoneApps.currentEmailAlerts=async()=>{
      calls.push('read');
      if(fault==='background')port.AppState.currentState='background';
      return fault==='revoked'?null:['Private subject'];
    };
    await port.emailAlertPreview();
    assert.equal(calls.length,['unsupported','denied'].includes(fault)?0:1);
    assert.doesNotMatch(JSON.stringify(facts),/Private/);
    assert.equal(facts[0].kind,fault==='ok'?'summaryCount':fault==='unsupported'?'status':'failure');
    if(fault!=='ok')assert.equal(port.rows,undefined);
  }
});

test('permission recovery requires storage equality and live identity and never submits',async()=>{
  for(const outcome of ['same','storage changed','draft replaced','speech stopped','background']){
    const {port,calls,facts}=recovery();
    const draft={request:{kind:'sms',recipient:'Fixture',body:'Text'},destination:{name:'Fixture',address:'+123456789'},subject:''};
    const pending=port.blockedPhone.current={access:'SMS',action:{kind:'smsReview'}};
    port.pendingReview.current=draft;
    port.draftWrite=ref(Promise.resolve());
    port.phoneApps.directSmsSupported=true;
    port.SecureStore.getItemAsync=async key=>{
      assert.equal(key,'communication.draft');
      if(outcome==='draft replaced')port.pendingReview.current={...draft};
      if(outcome==='speech stopped')port.silenceReply.current=true;
      if(outcome==='background')port.AppState.currentState='background';
      return JSON.stringify(outcome==='storage changed'?{...draft,subject:'edited'}:draft);
    };
    await port.resumePhoneAction(pending);
    assert.equal(facts.at(-1).kind,outcome==='same'?'draft':'failure',outcome);
    if(outcome==='same')assert.equal(facts.at(-1).stage,'review');
    await port.resumePhoneAction(pending);
    assert.equal(facts.at(-1).kind,'failure');
    assert.deepEqual(calls,[]);
  }
});

test('notification replies require the reviewed snapshot and a matching Android submission receipt',async()=>{
  for(const fault of ['none','draft','recipient','key','unsupported','string','late','wrong','wrong stage','cancelled']){
    const {port,submitReview,facts}=harness();
    const key='f'.repeat(64),name='Fixture: recipient',body='synthetic';
    const draft={request:{kind:'whatsapp',recipient:fault==='recipient'?'another':name,body,draftOnly:fault==='draft'},
      destination:{name,address:name},notificationKey:fault==='key'?'':key,subject:''};
    port.pendingReview.current=draft;
    const attempts=[];
    port.phoneApps.mailPreviewsSupported=fault!=='unsupported';
    port.phoneApps.notificationAction=()=>assert.fail('unguarded reply');
    port.phoneApps.communicate=async(kind,address,wording,id)=>{
      attempts.push([kind,address,wording]);
      if(fault==='string')return 'generic response';
      if(fault==='late')port.handoffSequence.current++;
      if(fault==='cancelled')port.channelRun.current.abort();
      return {kind,id:fault==='wrong'?'unbound':id,checked:Date.now(),stage:fault==='wrong stage'?'handoff':'submitted'};
    };
    if(fault==='none'){
      await submitReview(draft);
      assert.equal(port.event.current.outcome,'Reply submitted');
      assert.equal(port.observation.current.stage,'Android submission');
    }else{
      await assert.rejects(submitReview(draft));
      assert.equal(port.observation.current,undefined);
      assert.notEqual(port.event.current.outcome,'Reply submitted');
    }
    await submitReview(draft);
    assert.equal(facts.at(-1).kind,'failure');
    assert.equal(facts.at(-1).state,'unverified');
    assert.deepEqual(attempts,['draft','recipient','key','unsupported'].includes(fault)?[]:[['notificationReply',key+':'+name,body]]);
  }
});
