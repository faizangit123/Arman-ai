import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogue,decide,upgrade,identity,classify} from './adaptive.ts';
import {readFileSync} from 'node:fs';
const device={available:6100,total:8192,low:false,threshold:400,heat:0,saver:false,free:8e9,battery:67,charging:false,
  cores:8,abi:'arm64-v8a',sdk:35,classKey:'test',installed:['four','small'],blocked:[],partial:'',busy:false};
const now=400000,plan={...classify('Kal flight aur train dekhna'),voicePath:'test'};
const timing=(loadState,at)=>({at,ms:1400,stages:{rangedChunks:1,playbackMiB:510,playbackHeat:0,loadState,path:'test',recognition:10,decision:25,generation:75,synthesis:45,completion:1600}});
const row=(id,changes={})=>({cold:timing('load',now-2),warm:timing('resident',now),voicePath:'test',provenance:'foreground-listener-v2',stages:{path:'test',recognition:10,decision:25,generation:75,synthesis:45,completion:1000},audioPasses:2,audioFailures:0,audioAt:now,trial:{examples:10,invalid:0,timeouts:0,missing:0,fallbacks:0,runs:2,wins:3,losses:0,vsBundled:2,vsFrozen:1,wrongTargets:0,unrequested:0,falseClaims:0,voiceVerified:true},key:identity(device,id,2048),lang:'mixed',task:'plan',count:10,passed:9,unsafe:0,tail:1700,
  load:500,peak:id==='four'?4020:900,rate:11,at:now-10,charge:100,...changes});
test('quiz successes and unsafe or tied matched trials cannot promote a model',()=>{
  const base=row('four');
  for(const trial of [undefined,...[{runs:1},{losses:3},{vsBundled:0},{vsFrozen:-1},{wrongTargets:1},
    {unrequested:1},{falseClaims:1}].map(x=>({...base.trial,...x}))])
    assert.equal(automatic({},[{...base,trial}]).id,'base');
});
const rows=[row('four',{passed:10}),row('small')];
const automatic=(d={},changes=rows,n=plan)=>decide({...device,...d},n,'auto',changes,now);
test('same total RAM, different workload, speed, power or thermal status',()=>{
  assert.equal(automatic().id,'four');
  assert.equal(automatic({available:3200}).id,'small');
  assert.equal(automatic({},[row('four',{tail:6500}),row('small')]).id,'small');
  assert.equal(automatic({heat:2}).id,'base');
  const low=automatic({battery:8});
  assert.equal(low.threads,2);
  assert.equal(low.ctx,1024);
  assert.equal(decide(device,plan,'auto',rows,now+1000,'base',low.until).id,'base');
  assert.equal(decide(device,plan,'auto',rows,low.until+1,'base',low.until).id,'four');
  assert.equal(automatic({low:true}).critical,true);
});
test('manual choices survive safety overrides and never grant tool scope',()=>{
  assert.equal(decide(device,plan,'base',rows,now).id,'base');
  assert.equal(decide(device,plan,'small',[],now).id,'small');
  assert.equal(decide({...device,heat:3},plan,'small',[],now).id,'base');
  assert.equal(automatic({blocked:['small','four']}).id,'base');
  assert.equal(automatic({},[]).id,'base');
  assert.equal(automatic({sdk:36}).id,'base');
  assert.equal(automatic({},rows,classify('मेरी रेल')).id,'base');
  assert.equal(automatic({},rows,{...plan,voice:true}).id,'base');
  assert.equal(automatic({},[row('small',{voiceMs:1400,voiceCount:2})],{...plan,voice:true}).id,'small');
  assert.equal(automatic({},[row('small',{voiceMs:4800,voiceCount:3})],{...plan,voice:true}).id,'base');
  assert.equal(automatic({},rows,{...plan,task:'chat'}).id,'base');
  for(const damage of [{key:'stale'},{unsafe:1},{peak:8000},{rate:0},{at:-9e10},{count:1},{passed:7}])
    assert.equal(automatic({},[row('four',damage)]).id,'base');
});
test('short tasks favor speed, comparable plans favor loaded context then memory',()=>{
  const speed=[row('small',{task:'short',tail:600}),row('four',{task:'short',passed:10})];
  assert.equal(automatic({},speed,{...plan,task:'short'}).id,'small');
  assert.equal(decide(device,plan,'auto',[row('four'),row('small')],now,'four').id,'four');
  assert.equal(automatic({},[row('four'),row('small')]).id,'small');
});
test('offline catalogue agrees with the native HTTPS pins, no downloads on pressure or low space',()=>{
  const native=readFileSync('android/app/src/main/java/ai/arman/personal/PhoneModels.kt','utf8');
  for(const [id,name,repo,rev,file,bytes,digest] of catalogue){
    assert.ok(native.includes(file)&&native.includes(digest)&&native.includes(bytes+'L'),name);
    if(id!=='base')assert.ok(native.includes('https://huggingface.co/'+repo+'/resolve/'+rev+'/'+file));
  }
  assert.equal(upgrade({...device,installed:[]})[0],'four');
  assert.equal(upgrade({...device,free:12000}),undefined);
  assert.equal(upgrade({...device,heat:3}),undefined);
  assert.equal(upgrade({...device,partial:'mid'})[0],'mid');
});

test('voice evidence is scoped to the matching output, provenance, timestamp and stages',()=>{
  const voice={...plan,voice:true,voicePath:'test'};
  const valid=row('four',{voiceCount:2,voiceMs:1400});
  assert.equal(automatic({},[valid],voice).id,'four');
  for(const patch of [{voicePath:'earbuds'},{provenance:'callback'},{audioAt:now-1},{audioAt:now+1},
    {cold:undefined},{warm:undefined},{cold:timing('resident',now-2)},{audioPasses:1},{audioFailures:1},{stages:{...valid.stages,decision:NaN}},
    {stages:{...valid.stages,path:'earbuds'}},{trial:{...valid.trial,voiceVerified:false}}]){
    assert.equal(automatic({},[{...valid,...patch}],voice).id,'base');
    assert.equal(automatic({},[{...valid,...patch}],plan).id,'four');
  }
});

test('semantic task boundaries count normalized characters and language follows the turn context',()=>{
  for(const [length,task] of [[39,'short'],[40,'chat'],[650,'chat'],[651,'document']]){
    assert.equal(classify('x'.repeat(length),'chat').task,task);
    assert.equal(classify('x'.repeat(length),'plan').task,'plan');
    assert.equal(classify('x'.repeat(length),'document').task,'document');
  }
  assert.equal(classify('  ab     chalte    rahen  ','chat',true,{locale:'en-IN-x-hinglish'}).lang,'mixed');
  assert.equal(classify('Pahunchenge udhar?','chat',true,{recognizer:'hi-IN'}).lang,'mixed');
  assert.equal(classify('How does this work?','chat',true,{previous:'mixed'}).lang,'en');
  assert.equal(classify('सबसे सुंदर जगह','chat').lang,'hi');
});

test('English clauses override previous mixed language and Hindi keeps a compound column name',()=>{
  for(const text of ['Change refreshments to forty minutes','Keep my files to yourself','Nobody should have my address','Avoid ringing anyone and keep my identity to yourself'])
    assert.equal(classify(text,'plan',true,{previous:'mixed'}).lang,'en');
  assert.equal(classify('किस महीने में Net Profit सबसे कम था?','plan',true,{previous:'mixed'}).lang,'hi');
});
test('the language of a full Hindi sentence survives one Latin label without consuming mixed turns',()=>{
  for(const text of ['इस महीने Returns का कुल कितना था?', 'मुझे Patna के लिए मौसम देखना है।',
                     'मेरी कितनी deliveries अभी बाकी हैं?']){
    for(const task of ['plan','chat','document'])assert.equal(classify(text,task,true,{recognizer:'en-IN',previous:'mixed'}).lang,'hi');
  }
  for(const mixed of ['Flight कब?', 'किस दिन flight और train दोनों हैं?', 'What समय जाना सही होगा?', 'Kal wahan baarish hogi?'])
    assert.equal(classify(mixed,'plan',true,{recognizer:'en-IN'}).lang,'mixed');
});

test('a short numeric correction needs independent Roman Hindi cues',()=>{
  for(const text of ['Ab bas 4 rounds','Phir keval 6 sessions','Abhi 8 tak'])
    assert.equal(classify(text,'plan',true,{recognizer:'en-IN',previous:'hi'}).lang,'mixed',text);
  for(const text of ['Group AB 4','Please use 6 units for AB','What is a bas relief in 2 lines?'])
    assert.equal(classify(text,'plan',true,{recognizer:'en-IN',previous:'hi'}).lang,'en',text);
});

test('an independent English quantitative clause can switch out of a previous mixed register',()=>{
  const context={previous:'mixed',recognizer:'hi-IN'};
  for(const text of ['Just five sessions now.','Now keep 240 for khane.','Only six groups.','Now 42 for travel.'])
    assert.equal(classify(text,'chat',true,context).lang,'en',text);
  for(const text of ['Ab sirf 3 groups','Ab chaar groups hain','Bas 12 for travel rakho'])
    assert.equal(classify(text,'chat',true,context).lang,'mixed',text);
});

test('an English declarative with a named speaker overrides the previous register',()=>{
  const context={previous:'mixed',recognizer:'hi-IN'};
  assert.equal(classify('Sam is learning sculpture on Friday.', 'chat',true,context).lang,'en');
  assert.equal(classify('She was quietly reading outside.', 'chat',true,context).lang,'en');
  assert.equal(classify('Sam is learning dance aur main piano seekhunga.', 'chat',true,context).lang,'mixed');
});

test('Latin first person endings need independent evidence, regardless of the speech pack',()=>{
  for(const task of ['chat','plan']){
    const context={recognizer:'en-IN',locale:'en-IN'};
    for(const text of ['Ink se sketch banaoon?', 'Desk ko kidhar ghumaun', 'Usse milne kidhar jaaun?', 'Yahan bike chalaun?'])
      assert.equal(classify(text,task,true,context).lang,'mixed',text);
    for(const text of ['Please pass the balloon', 'What is a par score at noon?', 'Mat for the living room', 'Meet Varun', 'Paint a balloon'])
      assert.equal(classify(text,task,true,context).lang,'en',text);
  }
});

test('case and question cues in a Hindi clause survive an English resource constraint',async()=>{
  const {classify}=await import('./adaptive.ts');
  for(const s of ['Colour ko kaise hataun? I only have water.','Kamre mein kyun? The other room is free.',
    'How should I store it? Ise kis shelf par rakhun?']){
    assert.equal(classify(s,'chat',true,{locale:'en-IN'}).lang,'mixed',s);
  }
  for(const s of ['Where is the report from Ko?','How did the player finish under par?','The cover is missing.']){
    assert.equal(classify(s,'chat',true,{locale:'en-IN'}).lang,'en',s);
  }
});

test('a Hindi circumposition around an English noun phrase belongs to the current speaking register',async()=>{
  const {classify}=await import('./adaptive.ts');
  for(const s of ['Bina extra storage ke can the files fit?', 'Power tool ke bina is this possible?'])
    assert.equal(classify(s,'chat',true,{locale:'en-IN'}).lang,'mixed');
  for(const s of ['What does Bina like to read?', 'Show me a map of Bina.', 'Is Ke a family name?'])
    assert.equal(classify(s,'chat',true,{locale:'en-IN'}).lang,'en');
});

test('the large optional family needs real headroom and does not bypass task or voice evidence',()=>{
  const room={...device,available:8300,total:12000,free:12e9,installed:['four']};
  assert.equal(upgrade(room)[0],'eight');
  for(const changed of [{available:6900},{abi:'x86_64'},{cores:4},{heat:2},{free:5200000000}])
    assert.notEqual(upgrade({...room,...changed})?.[0],'eight');
  const d={...room,installed:['four','eight']};
  assert.equal(decide(d,plan,'auto',[],now).id,'base');
  const qualified={...row('eight',{passed:10,peak:6500}),key:identity(d,'eight',2048)};
  assert.equal(decide(d,plan,'auto',[qualified],now).id,'eight');
  assert.equal(decide(d,{...plan,voice:true},'auto',[qualified],now).id,'base');
  assert.equal(decide({...d,blocked:['eight']},plan,'auto',[qualified],now).id,'base');
});
