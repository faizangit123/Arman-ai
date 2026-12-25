import test from 'node:test';
import assert from 'node:assert/strict';
import {nameReply,selectPreview,speechChunks,whatsappList} from './conversational.ts';
import {plainGmailText} from './mailProtocol.ts';

test('name onboarding handles dictation, skipping and proceeding directly to a task',()=>{
  assert.deepEqual(nameReply('My name is María José.',true),{name:'María José'});
  assert.deepEqual(nameReply('मेरा नाम अमन है',true),{name:'अमन'});
  assert.deepEqual(nameReply('skip for now',true),{skip:true});
  assert.equal(nameReply('Open calendar',true),undefined);
  assert.equal(nameReply('Get me ready',true),undefined);
  assert.equal(nameReply('Faizan',false),undefined);
});
test('spoken WhatsApp selection binds the displayed number and keeps the dictated body intact',()=>{
  const rows=[{key:'a',name:'Mom'},{key:'b',name:'Mom'}];
  assert.deepEqual(whatsappList('Could you summarize important WhatsApp messages?'),{important:true});
  assert.equal(selectPreview('reply to Mom',rows).item,undefined);
  assert.equal(selectPreview('reply to number two',rows).item.key,'b');
  assert.equal(selectPreview('reply to the second one',rows).item.key,'b');
  assert.equal(selectPreview('reply to one saying Call me at 8!',rows).body,'Call me at 8!');
});
test('mail readback skips attachment payloads and chunks long speech without losing words',()=>{
  const data=s=>Buffer.from(s).toString('base64url');
  assert.equal(plainGmailText({mimeType:'multipart/mixed',parts:[
    {mimeType:'text/plain',body:{data:data('Meet at 10.')}},
    {mimeType:'text/plain',filename:'private.txt',body:{data:data('Attachment')}},
  ]}),'Meet at 10.');
  const text=('First sentence. Second sentence. ').repeat(120).trim();
  const chunks=speechChunks(text);assert.equal(chunks.join(' '),text);
  assert.ok(chunks.length>1 && chunks.every(c=>c.length<=1800));
});

import {captionPlayback,transcriptCaption,transientCaption,mutedCaption} from './conversational.ts';
test('muted private text requires its original expiry, approval and an unsaved message',()=>{
  const m={role:'model',transient:true,validUntil:6100,body:'private sample'};
  assert.equal(mutedCaption([],m,m.body,6100,6099),m.body);
  for(const args of [[[m],m,m.body,6100,5100],[[],m,'unrelated',6100,5100],
    [[],m,m.body,6200,5100],[[],m,m.body,6100,6100],[[],null,m.body,6100,5100],
    [[],{...m,role:'user'},m.body,6100,5100],[[],{...m,transient:false},m.body,6100,5100],
    [[],{...m,validUntil:Infinity},m.body,Infinity,5100]])assert.equal(mutedCaption(...args),'');
});
test('captions wait for playback, use UTF-16 ranges and finish the last word',()=>{
  const c=captionPlayback('अगली मीटिंग 📅 3:30 बजे।');
  assert.equal(c.range(2),'');
  assert.equal(c.tick(),'');
  assert.equal(c.start(),'अगली');
  assert.equal(c.range(6),'अगली मीटिंग');
  assert.equal(c.range(2),'अगली मीटिंग');
  assert.equal(c.tick(),'अगली मीटिंग');
  assert.equal(c.range('अगली मीटिंग '.length+1),'अगली मीटिंग 📅');
  assert.equal(c.finish(),'अगली मीटिंग 📅 3:30 बजे।');
  assert.equal(c.range(1),'अगली मीटिंग 📅 3:30 बजे।');
});
test('estimated captions stay monotone and long tokens preserve surrogate pairs',()=>{
  const c=captionPlayback('One  दो  15 minutes');
  assert.equal(c.start(),'One');
  assert.equal(c.tick(),'One  दो');
  assert.equal(c.range(-1),'One  दो');
  assert.equal(c.tick(),'One  दो  15');
  assert.equal(c.finish(),'One  दो  15 minutes');
  assert.deepEqual(speechChunks('abc📅xyz',4),['abc','📅xy','z']);
});

test('progress and spoken summaries are scoped to one response, full transcript survives interruption',()=>{
  const message={role:'model',body:'Detailed reply with all supporting observations.'};
  const copy={...message};
  const queued={message,playing:false},playing={message,playing:true};
  assert.equal(transcriptCaption(message,true,queued,'Checking sources','Checking'),'');
  assert.equal(transcriptCaption(message,true,playing,'Short reply','Short'),'Short');
  assert.equal(transcriptCaption(copy,true,playing,'Short reply','Short'),copy.body);
  assert.equal(transcriptCaption(message,false,playing,'Short reply','Short'),message.body);
  assert.equal(transcriptCaption(message,true,null,'','Short'),message.body);
  assert.equal(transcriptCaption(message,true,null,message.body,'Detailed'),'Detailed');
  assert.equal(transcriptCaption({role:'user',body:'Hello'},true,null,'Hello',''),'Hello');
});

test('transient transcript follows only the approved active range without inserting history',()=>{
  const m={role:'model',body:'Parda khol kar dekhiye.'};
  const binding={message:m,playing:true};
  const rows=[{...m}];
  const words=()=>transientCaption(rows,m,binding,m.body,m.body,'Parda khol');
  assert.equal(words(),'Parda khol');
  for(const args of [
    [[m],m,binding,m.body,m.body,'Parda'],
    [rows,m,{...binding,playing:false},m.body,m.body,'Parda'],
    [rows,m,{...binding,message:{...m}},m.body,m.body,'Parda'],
    [rows,m,binding,'',m.body,'Parda'],
    [rows,m,binding,m.body,'Other','Parda'],
    [rows,m,binding,m.body,m.body,'Parda kh'],
    [rows,m,binding,m.body,m.body,'Prior answer'],
    [rows,null,null,m.body,m.body,'Parda'],
  ])assert.equal(transientCaption(...args),'');
  assert.deepEqual(rows,[{...m}]);
});

test('private playback never reveals a guessed word before an Android range',()=>{
  const c=captionPlayback('एक नया तरीका',true);
  assert.equal(c.start(),'');
  assert.equal(c.tick(),'');
  assert.equal(c.range(1),'');
  assert.equal(c.range(2),'एक');
  assert.equal(c.range(5),'एक');
  assert.equal(c.tick(),'एक');
  assert.equal(c.range(6),'एक नया');
  assert.equal(c.finish(),'एक नया तरीका');
});

test('no caption proof from a stale range, fallback tick, fragment or completion',()=>{
  const c=captionPlayback('पेपर craft',true);
  c.range(4);
  c.start();c.tick();
  assert.equal(c.sawSpokenRange(),false);
  c.range(1);
  assert.equal(c.sawSpokenRange(),false);
  c.range(4);
  assert.equal(c.sawSpokenRange(),true);
  c.finish();
  assert.equal(c.sawSpokenRange(),false);
});
