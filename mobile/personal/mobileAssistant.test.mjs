import test from 'node:test';
import assert from 'node:assert/strict';
import {extractFact} from './personalFacts.ts';
import {parsePresence,greeting,defaults} from './presence.ts';
import {spokenIntent} from './spokenIntent.ts';
import {gmailPayload,gmailItem,graphPayload,replyCopies,outlookItem,receivedGmailReply,inboxGoal,replyCandidates} from './mailProtocol.ts';

test('inbox planning distinguishes an explicit multi-step request from a request to read mail',()=>{
  assert.deepEqual(inboxGoal("Check my emails, find anything important, prepare a reply and remind me if they don't respond."),{important:true,monitor:true,hours:48});
  assert.equal(inboxGoal('Read my important emails'),undefined);
  assert.equal(inboxGoal('Review my inbox, draft a response and remind me if they do not answer within three hours').hours,3);
  const message={replyTo:'r@example.org',subject:'Interview',snippet:'Can you confirm the time?'};
  assert.deepEqual(replyCandidates([message,{...message,replyTo:'no-reply@example.org'},{...message,snippet:'Thanks.'}]),[message]);
});

test('reply monitoring verifies original send, recipient, time and incomplete metadata',()=>{
  const sent={id:'s',internalDate:'200',labelIds:['SENT']};
  const incoming={id:'r',internalDate:'201',payload:{headers:[{name:'From',value:'Robin <r@example.org>'}]}};
  const check=(...messages)=>receivedGmailReply({id:'t',messages},'t','s','r@example.org');
  assert.equal(check(sent,incoming),true);
  assert.equal(check(sent,{...incoming,internalDate:'199'},{...incoming,labelIds:['DRAFT']}),false);
  assert.equal(check(sent,{...incoming,payload:{headers:[{name:'From',value:'x@example.org'}]}}),false);
  assert.throws(()=>check(incoming),/original/);
  assert.throws(()=>check(sent,{...incoming,internalDate:undefined}),/incomplete/);
});

test('commitments keep the exact source and resolve a local future deadline',()=>{
  const now=new Date(2026,11,5,16);
  const source='Mom asked me to finish the project by 9 tonight';
  const fact=extractFact(source,now);
  assert.equal(fact.source,source);assert.equal(fact.value,'finish the project');
  assert.equal(fact.due,new Date(2026,11,5,21).getTime());
  assert.equal(extractFact('I need to follow up tomorrow',now).due,undefined);
  assert.equal(extractFact('I need to check by 9 tonight',new Date(2026,11,5,22)),undefined);
  assert.equal(extractFact('I prefer my password to be secret'),undefined);
  assert.equal(extractFact('My office address is 12 Market Road').label,'office');
});
test('greetings use actual local periods, preferences and suppression intervals',()=>{
  const morning=new Date(2026,11,6,9),evening=new Date(2026,11,6,19);
  assert.equal(greeting(morning,0,'unlock','visit',0),undefined);
  assert.equal(greeting(morning,0,'unlock','unlock',0).period,'morning');
  assert.equal(greeting(evening,+morning,'daily','visit',4),undefined);
  assert.match(greeting(evening,+morning,'period','visit',4).detail,/4 upcoming reminders/);
  assert.equal(greeting(morning,0,'important','visit',0),undefined);
  assert.equal(greeting(evening,+evening-30000,'unlock','unlock',0),undefined);
  assert.equal(greeting(evening,+morning,'inactivity','visit',0,+evening-300000),undefined);
  assert.equal(greeting(evening,+morning,'inactivity','visit',0,+morning).period,'evening');
  assert.deepEqual(parsePresence('{"mode":"invalid","timeout":-1}'),defaults);
});
test('mixed-language commands retain the intended recipient and dictated words',()=>{
  assert.equal(spokenIntent('माँ को कॉल करो'),'Call माँ');
  assert.equal(spokenIntent('Robin ko WhatsApp bhejo: Bring दूध!'),'Send a WhatsApp to Robin saying Bring दूध!');
  assert.equal(spokenIntent('कल क्या होगा?'),'कल क्या होगा?');
});
const account={id:'me@example.org',address:'me@example.org',provider:'google'};
test('Gmail reply preserves reviewed UTF-8 body, thread, attachment, and visible CC',()=>{
  const msg=gmailItem({id:'a',threadId:'th',payload:{headers:Object.entries({'From':'Jo <jo@example.org>','To':'me@example.org',
    'Cc':'"West, Sam" <sam@example.org>, Jo <jo@example.org>','Message-ID':'<a@host.test>','Subject':'Review'}).map(([name,value])=>({name,value}))},labelIds:['IMPORTANT']});
  assert.deepEqual(replyCopies(msg,account),['sam@example.org']);
  const p=gmailPayload(account,msg.replyTo,'Re: Review','कल मिलेंगे',msg,{name:'rôle.txt',bytes:'YWJj'},replyCopies(msg,account));
  const mime=Buffer.from(p.raw,'base64url').toString();
  assert.equal(p.threadId,'th');assert.match(mime,/In-Reply-To: <a@host.test>/);
  assert.match(mime,/Cc: sam@example.org/);assert.ok(mime.includes(Buffer.from('कल मिलेंगे').toString('base64')));
  assert.ok(mime.includes("filename*=UTF-8''r%C3%B4le.txt"));assert.match(mime,/YWJj/);
  assert.throws(()=>gmailPayload(account,'x@example.org','hello\nBcc: x@y.test','x'));
});
test('Graph reply review omits the owner and duplicates, rejects ambiguous addresses',()=>{
  const msg=outlookItem({id:'a',conversationId:'b',from:{emailAddress:{address:'jo@example.org'}},
    ccRecipients:[{emailAddress:{address:'me@example.org'}},{emailAddress:{address:'sam@example.org'}}]});
  const cc=replyCopies(msg,account);
  assert.equal(graphPayload(msg.replyTo,'Re: schedule','Okay',undefined,cc).message.ccRecipients[0].emailAddress.address,'sam@example.org');
  assert.throws(()=>replyCopies({...msg,participants:undefined},account));
  assert.throws(()=>graphPayload('x@example.org','Hello','Hi',undefined,['someone']));
});
