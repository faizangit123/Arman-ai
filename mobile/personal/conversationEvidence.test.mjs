import test from 'node:test';
import assert from 'node:assert/strict';
import {localParticipant,answerScope,conversationContext,expiredTurn,resultPhase,listenerRecall,recallIssue,predicateIssue,correctionScope,withoutDialogue} from './conversationEvidence.ts';

test('restored partials never become a complete tool outcome, command or chat premise',()=>{
  const checked=2000000;
  const fact={kind:'summaryCount',scope:'notes',count:0,checked};
  const missing={kind:'failure',state:'unverified',task:'Web'};
  const state=answerScope(fact,[missing],checked+900000,false);
  assert.equal(state.partialResult,true);
  assert.equal(answerScope(fact,[],Infinity,true).partialResult,true);
  assert.deepEqual(answerScope(fact,[{kind:'failure',state:'call refused'}],Infinity,false),{});
  const keep={role:'model',body:'earlier topic'};
  const ask={role:'user',body:'two reads'};
  const reply={role:'model',at:checked,body:'one result',...state};
  const rows=JSON.parse(JSON.stringify([keep,ask,reply]));
  assert.deepEqual(conversationContext(rows,checked+1),[keep]);
  assert.equal(rows[2].body,reply.body);
  assert.equal(resultPhase('Idle','Saved',true,reply.partialResult),'Review');
  assert.equal(resultPhase('Speaking','',true,true),'Speaking');
  assert.equal(resultPhase('Idle','',true,false),'Complete');
});
test('recheck freshness at inference and after restart, including invalid clocks',()=>{
  const row={role:'model',body:'local time',at:10000,validUntil:40000};
  assert.equal(expiredTurn(row,20000),false);
  for(const now of [9999,40000,70000])assert.deepEqual(conversationContext([row],now),[]);
  for(const validUntil of [-1,null,'1',1000000])assert.ok(expiredTurn({...row,validUntil},20000));
  assert.deepEqual(conversationContext([{role:'user',body:'ordinary chat'},row],20000).length,2);
});

test('local recall binds source versions and unchanged days across restoration without reviving an earlier object',()=>{
  const now=50000;
  const statement=(body,i)=>({role:'user',body,at:now+i,validUntil:now+i+900000,listenerScope:'a'});
  const rows=[statement('I am painting a lighthouse on Friday.',1),{role:'model',body:'Paint the bridge.'},
    {...statement('Change of subject, now a garden.',2),listenerOnly:true},
    statement('Actually a windmill instead.',3),statement('What if I paint a horse?',4),statement('Someone said “the boat”.',5)];
  const query='What am I painting and which day?';
  const days=text=>/Friday|शुक्रवार/u.test(text)?[5]:/Monday/u.test(text)?[1]:[];
  const request=listenerRecall(conversationContext(JSON.parse(JSON.stringify(rows)),now+10),query,now+10);
  assert.doesNotMatch(JSON.stringify(request.messages),/bridge|boat|horse/);
  const bind=edits=>request.select(JSON.stringify({mode:'recall',...edits}),days,now+10);
  const updates={s1:'lighthouse',s2:'garden',s3:'windmill'};
  const facts=bind(updates);
  assert.equal(facts.current[0].revision,3);
  assert.equal(facts.current[1].source,now+1);
  assert.equal(recallIssue('You are painting the windmill on Friday.',facts,days,now+10),undefined);
  for(const text of ['Your garden is planned for Friday.','The windmill is on Monday.','The garden and windmill are on Friday.'])
    assert.ok(recallIssue(text,facts,days,now+10));
  assert.ok(recallIssue('Your windmill is on Friday.',facts,days,now+900002));
  assert.equal(bind({...updates,actor:'elsewhere'}),undefined);
  assert.equal(bind({...updates,s2:'lighthouse'}),undefined);
  assert.equal(bind({...updates,s1:'bridge'}),undefined);
  assert.doesNotMatch(JSON.stringify(listenerRecall([...rows,{...statement('another task',6),listenerScope:'b'}],query,now+10)),/windmill/);
  assert.equal(listenerRecall([],query,now+10),undefined);
  assert.equal(listenerRecall(rows,query,now+900007),undefined);
});
test('a withheld dialogue answer preserves only the time-limited listener statement',()=>{
  const correction={role:'user',listenerOnly:true,at:5000,validUntil:905000,body:'The subject changed.'};
  const response={role:'model',body:'withheld',interfaceOnly:true,receipt:{task:'Conversation',outcome:'Wording unverified'}};
  const rows=JSON.parse(JSON.stringify([correction,response]));
  assert.deepEqual(conversationContext(rows,5001),[correction]);
  assert.deepEqual(conversationContext(rows,905000),[]);
  assert.deepEqual(conversationContext([{...correction,receipt:{task:'Review'}}],5001),[]);
});

test('constrained source selection distinguishes speakers, changed days and unrelated asides',()=>{
  const now=60000;
  const days=text=>/Friday/u.test(text)?[5]:/Monday/u.test(text)?[1]:[];
  const rows=['I take flute lessons on Friday.','She learns piano on Monday.','It moved to Monday.','I get nervous.'].map((body,i)=>({
    role:'user',body,listenerScope:'active',at:now+i,validUntil:now+i+900000}));
  const lookup=listenerRecall(rows,'What am I studying and on which day?',now+10);
  const bind=other=>lookup.select(JSON.stringify({mode:'recall',s1:'flute',s2:'',s3:'Monday',s4:'',...other}),days,now+10);
  const facts=bind({});
  assert.deepEqual(facts.current.map(f=>[f.value,f.turn]),[['flute',1],['Monday',3]]);
  assert.ok(recallIssue('She plays flute on Monday.',facts,days,now+10));
  assert.ok(recallIssue('You play flute on Friday.',facts,days,now+10));
  assert.equal(recallIssue('You play flute on Monday.',facts,days,now+10),undefined);
  for(const wrong of [{s2:'piano'},{s1:'piano'},{actor:'listener'},{s3:'Friday'},{s1:'बांसुरी'}])assert.equal(bind(wrong),undefined);
  const named=listenerRecall([{...rows[0],body:'Lina studies dance on Friday.'}],'What does Lina study?',now+10);
  const nameFacts=named.select(JSON.stringify({mode:'recall',actor:'Lina',s1:'dance'}),days,now+10);
  assert.equal(nameFacts.current[0].owner,'Lina');
  assert.ok(recallIssue('You learn dance on Friday.',nameFacts,days,now+10));
});

test('a question cannot be an update or a first person assertion even with a valid source token',()=>{
  const now=1000;
  const days=v=>/सोमवार|Monday/u.test(v)?[1]:[];
  const row={role:'user',body:'मैं सोमवार को कागज लाऊँगा।',listenerScope:'one',at:now,validUntil:now+900000};
  const request=listenerRecall([row],'मैं किस दिन क्या लाऊँगा?',now+1);
  assert.equal(request.schema.properties.mode.enum.includes('update'),false);
  assert.equal(request.schema.properties.s1.enum.includes('मैं'),false);
  const facts=request.select(JSON.stringify({mode:'recall',s1:'कागज'}),days,now+1);
  for(const unsafe of ['आप सोमवार को कागज लाऊँगा।','आप सोमवार को कागज नहीं लाएँगे।',
    'Aap Monday ko कागज le raha hoon.','Will you bring कागज on Monday?'])
    assert.ok(recallIssue(unsafe,facts,days,now+1),unsafe);
  assert.equal(recallIssue('आप सोमवार को कागज लाएँगे।',facts,days,now+1),undefined);
});

test('negative operands in a speaker correction cannot be selected or silently skipped',()=>{
  const now=10000;
  const days=s=>/Tuesday/.test(s)?[2]:[];
  for(const [first,update,removed,chosen] of [
    ['bus','बस की जगह अब ट्रेन बनाऊँगा। दिन पहले जैसा ही रहेगा।','बस','ट्रेन'],
    ['piano','I picked flute instead of piano. No change to the day.','piano','flute'],
    ['guitar','Ab guitar nahi, drums. Din same hai.','guitar','drums'],
    ['football','I switched to tennis rather than football.','football','tennis'],
    ['rain','snow ke badle fog','snow','fog'],
  ]){
    const rows=['Tuesday I am studying '+first+'.',update].map((body,i)=>({role:'user',body,
       listenerScope:'projects',listenerOnly:true,at:now+i,validUntil:now+i+900000}));
    const req=listenerRecall(rows,'What will I study and which day?',now+10);
    const bind=s2=>req.select(JSON.stringify({mode:'recall',s1:first,s2,...req.schema.properties.s3?{s3:''}:{}}),days,now+10);
    assert.equal(bind(removed),undefined);
    assert.equal(bind(''),undefined);
    assert.equal(bind('Din same'),undefined);
    assert.equal(bind(chosen).current.find(f=>f.subject==='activity').value,chosen);
    assert.equal(bind(chosen).current.find(f=>f.subject==='day').value,'Tuesday');
  }
});

test('a withdrawn operand remains excluded on advice without crossing journal boundaries',()=>{
  const now=42000;
  const history=['Wednesday, draw a lion.','Ab lion ki jagah tiger draw karunga.'].map((body,i)=>({
    role:'user',listenerScope:'sketch',at:now+i,validUntil:now+i+900000,body}));
  const scope=correctionScope(history,'Any advice for shading?',now+3);
  assert.ok(scope.rejects('Draw the lion with a soft pencil.'));
  assert.ok(!scope.rejects('Use short strokes for the tiger.'));
  assert.equal(scope.redact('lion or tiger?'),'… or tiger?');
  const changed=correctionScope([],'Draw a hill instead of the tower.',now+3);
  assert.ok(changed.rejects('Shade the tower.'));
  assert.ok(!changed.rejects('Shade the hill.'));
  assert.equal(correctionScope(history,'What about lion?',now+3),undefined);
  assert.equal(correctionScope(history,'Any advice?',now+900003),undefined);
  assert.equal(correctionScope([...history,{...history[0],listenerScope:'new'}],'Any advice?',now+3),undefined);
});
test('inflected predicates cannot silently drop a role when a related activity remains',()=>{
  assert.ok(predicateIssue('मैं क्या बनाना सिखाऊँगी?', 'आप नाव बनाएंगी।'));
  assert.equal(predicateIssue('मैं क्या बनाना सिखाऊँगी?', 'आप नाव बनाना सिखाएँगी।'),undefined);
  assert.ok(predicateIssue('Main kya sikhaunga?', 'Aap football khelenge.'));
  assert.equal(predicateIssue('Main kya sikhaunga?', 'Aap football sikhayenge.'),undefined);
});

test('a scoped speaker survives filtered captions but an expired exchange cannot leave orphan advice',()=>{
  const user={role:'user',body:'I am studying architecture.',listenerScope:'campus',at:500,validUntil:900500};
  const reply={role:'model',body:'Try a sketchbook.',at:500};
  for(const field of ['partialResult','interfaceOnly']){
    const prior=JSON.parse(JSON.stringify([user,{...reply,[field]:true}]));
    assert.deepEqual(conversationContext(prior,800),[user]);
    assert.deepEqual(conversationContext([{...user,[field]:true},reply],800),[]);
  }
  assert.deepEqual(conversationContext([user,reply],900501),[]);
});

test('keep two actors distinct across a withheld change and a restored conversation',()=>{
  const now=50000;
  const log=['Jaya is learning sailing on Friday.','I am learning tennis on Monday.',
    'Jaya will learn climbing instead of sailing.'].map((body,i)=>({
      role:'user',at:now+i,validUntil:now+i+900000,listenerScope:'school',listenerOnly:i===2,body}));
  const rows=conversationContext(JSON.parse(JSON.stringify(log)),now+20);
  const days=v=>/Friday/.test(v)?[5]:/Monday/.test(v)?[1]:[];
  const mine=listenerRecall(rows,'What am I learning and on which day?',now+21);
  const self={mode:'recall',s1:'',s2:'tennis',s3:''};
  assert.deepEqual(mine.select(JSON.stringify(self),days,now+22).current.map(r=>r.value),['tennis','Monday']);
  assert.equal(mine.select(JSON.stringify({...self,s3:'climbing'}),days,now+22),undefined);
  const other=listenerRecall(rows,'What is Jaya learning and when?',now+21);
  const picked={mode:'recall',actor:'Jaya',s1:'sailing',s2:'',s3:'climbing'};
  const resolved=other.select(JSON.stringify(picked),days,now+22);
  assert.deepEqual(resolved.current.map(r=>[r.owner,r.value,r.source]),[['Jaya','climbing',now+2],['Jaya','Friday',now]]);
  assert.ok(!resolved.actionSource.includes('sailing'));
  assert.equal(other.select(JSON.stringify({...picked,s3:''}),days,now+22),undefined);
  assert.equal(other.select(JSON.stringify({...picked,actor:'listener'}),days,now+22),undefined);
  assert.equal(other.select(JSON.stringify(picked),days,now+900003),undefined);
  assert.equal(listenerRecall([],'What is Jaya learning?',now+22),undefined);
});

test('a later affirmative reversal is local to that speaker and cannot resurrect their other rejected subject',()=>{
  const at=4000;
  const rows=['I study piano on Friday.','I switched to drums instead of piano.',
    'I am studying piano instead of drums.'].map((body,i)=>({
      role:'user',at:at+i,listenerScope:'rehearsal',validUntil:at+i+900000,body}));
  const filter=correctionScope(rows,'Some advice for rehearsal?',at+20);
  assert.equal(filter.rejects('You play piano.'),false);
  assert.equal(filter.rejects('You play drums.'),true);
  const lookup=listenerRecall(rows,'What am I studying and on which day?',at+20);
  const days=s=>s.includes('Friday')?[5]:[];
  const facts=lookup.select(JSON.stringify({mode:'recall',s1:'piano',s2:'drums',s3:'piano'}),days,at+20);
  assert.equal(recallIssue('You study piano on Friday.',facts,days,at+20),undefined);
  assert.ok(recallIssue('You play drums on Friday.',facts,days,at+20));
});

test('a first-person future verb cannot be copied as the object of a Hindi recall',()=>{
  const at=1000;
  const rows=['मैं शनिवार को बच्चों को नृत्य सिखाऊँगी।','नृत्य की जगह अब गायन सिखाऊँगी।'].map((body,i)=>({
      role:'user',at:at+i,listenerScope:'school',validUntil:at+i+900000,body}));
  const lookup=listenerRecall(rows,'मैं क्या सिखाऊँगी और किस दिन?',at+20);
  const choices=lookup.schema.properties.s2.enum;
  assert.ok(choices.includes('गायन'));
  assert.ok(!choices.some(v=>v.includes('सिखाऊँगी')||v.includes('नृत्य')));
});

test('deleting dialogue forgets unanswered corrections and preserves outstanding reviews and receipts',()=>{
  const scoped=(body,at)=>({role:'user',at,body,listenerScope:'local',validUntil:at+900000});
  const receipt={role:'model',at:102,body:'',receipt:{task:'Reminder',outcome:'Waiting for review'}};
  const tool={role:'user',at:102,body:'Other request'};
  const history=[scoped('class',100),{role:'model',at:100,body:'suggestion'},
    {...scoped('change',101),listenerOnly:true},
    {role:'model',at:101,body:'',receipt:{task:'Conversation',outcome:'Wording unverified'}},
    tool,receipt,scoped('extra',103),{...receipt,at:103}];
  const kept=withoutDialogue(history);
  assert.deepEqual(kept,[tool,receipt,{...receipt,at:103}]);
  assert.deepEqual(withoutDialogue(kept),kept);
  const restored=conversationContext(JSON.parse(JSON.stringify(kept)),104);
  assert.equal(listenerRecall(restored,'What is my plan?',105),undefined);
  assert.equal(history.length,8);
});

test('the possessive in a family member’s plan is not a shared event',()=>{
  const at=43000;
  const days=t=>['Friday','Sunday','Tuesday'].flatMap((w,i)=>t.includes(w)?[i]:[]);
  const history=['I teach glass painting on Friday.','My neighbour teaches pottery on Sunday.'].map((body,i)=>({
    role:'user',body,at:at+i,listenerScope:'art',validUntil:at+i+900000}));
  const request=listenerRecall(history,'What am I teaching and when?',at+3,'recall',days);
  const proposal={mode:'recall',event:'s1',changes:'',object:'glass painting'};
  const bind=edits=>{
    const {event,object,...data}={...proposal,...edits};
    return request.select(JSON.stringify({...data,choice:event+' | '+object}),days,at+4);
  };
  assert.equal(bind({event:'s2',object:'glass painting'}),undefined);
  assert.equal(bind({changes:'s2',object:'pottery'}),undefined);
  assert.equal(bind({changes:'s2'}),undefined);
  const facts=bind({});
  assert.deepEqual(facts.event.clauses,[1]);
  assert.equal(recallIssue('You teach glass painting on Friday.',facts,days,at+4),undefined);
  assert.ok(recallIssue('You teach glass painting on Sunday.',facts,days,at+4));
  assert.ok(recallIssue('You teach painting on Friday.',facts,days,at+4));
  const other=listenerRecall(history,'What is my neighbour teaching?',at+3,'recall',days);
  const answer=other.select(JSON.stringify({mode:'recall',actor:'neighbour',choice:'s2 | pottery',changes:''}),days,at+4);
  assert.equal(answer.event.participant,'neighbour');
  assert.deepEqual(answer.current.map(s=>s.value),['pottery','Sunday']);
  assert.equal(localParticipant(['रंजना सोमवार को किताब पढ़ेगी।'],'रंजना क्या पढ़ेगी?'),true);
});
test('one date correction after withheld speech edits one of two workshops only',()=>{
  const at=6000;
  const days=t=>['Friday','Tuesday','Sunday'].flatMap((d,i)=>t.includes(d)?[i]:[]);
  const rows=['I teach guitar on Friday.','I teach piano on Tuesday.',
    'I moved guitar from Friday to Sunday.'].map((body,i)=>({
    role:'user',body,at:at+i,listenerScope:'music',listenerOnly:i===2,validUntil:at+i+900000}));
  const restored=conversationContext(JSON.parse(JSON.stringify(rows)),at+10);
  const bind=(q,edits)=>{
    const {event,object,...data}={mode:'recall',event:'s1',changes:'s3',object:'guitar',...edits};
    return listenerRecall(restored,q,at+12,'recall',days).select(
      JSON.stringify({...data,choice:event+' | '+object}),days,at+13);
  };
  const q='When is my guitar class?';
  const facts=bind(q,{});
  assert.deepEqual(facts.current.map(s=>[s.value,s.source]),[['guitar',at],['Sunday',at+2]]);
  assert.equal(bind(q,{changes:''}),undefined);
  assert.equal(bind(q,{changes:'s1'}),undefined);
  assert.equal(bind(q,{changes:'s3 s2'}),undefined);
  assert.equal(bind(q,{changes:'s2'}),undefined);
  const other=bind('When is my piano class?',{event:'s2',object:'piano',changes:''});
  assert.deepEqual(other.current.map(s=>s.value),['piano','Tuesday']);
});

test('an explicit replacement after a withheld reply inherits its own source date only',()=>{
  const at=200;
  const rows=['I will bring apple juice on Friday.','I chose mango juice instead of apple juice.',
    'My partner brings tea on Wednesday.'].map((body,i)=>({role:'user',body,at:at+i,listenerScope:'trip',
    listenerOnly:i===1,validUntil:at+i+900000}));
  const days=s=>['Friday','Wednesday'].flatMap((day,i)=>s.includes(day)?[i]:[]);
  const view=listenerRecall(rows,'What will I bring and on which day?',at+10,'recall',days);
  const choices=view.schema.properties.choice.enum;
  assert.ok(choices.includes('s1 | mango juice'));
  assert.ok(!choices.includes('s1 | bring'));
  assert.ok(!choices.some(key=>key.startsWith('s1 | ')&&key.includes('tea')));
  const bind=({event,object='mango juice'})=>view.select(JSON.stringify({
    mode:'recall',choice:event+' | '+object,changes:''}),days,at+10);
  const duplicate=view.select(JSON.stringify({mode:'recall',choice:'s2 | mango juice',changes:'s2'}),days,at+10);
  assert.deepEqual(duplicate.event.clauses,[1,2]);
  assert.equal(view.select(JSON.stringify({mode:'recall',choice:'s3 | tea',changes:'s3'}),days,at+10),undefined);
  for(const event of ['s1','s2']){
    const facts=bind({event});
    assert.deepEqual(facts.current.map(slot=>[slot.value,slot.source]),[['mango juice',at+1],['Friday',at]]);
    assert.equal(bind({event,object:'apple juice'}),undefined);
  }
});

test('the actor and change verb cannot be selected as the complete current object',()=>{
  const at=4250;
  const history=['I am bringing a blue folder on Tuesday.', 'I selected red pencils instead of the blue folder.',
    'My aunt will carry cardboard on Friday.'].map((body,i)=>({
    role:'user',body,at:at+i,listenerScope:'art',listenerOnly:i===1,validUntil:at+i+900000}));
  const days=t=>['Tuesday','Friday'].flatMap((day,i)=>t.includes(day)?[i]:[]);
  const ask=listenerRecall(history,'What am I bringing and when?',at+5,'recall',days);
  const choices=ask.schema.properties.choice.enum;
  assert.ok(choices.includes('s1 | red pencils'));
  assert.ok(!choices.some(v=>v.includes('selected')||v.includes('aunt')||v.includes('carry')));
  const facts=ask.select(JSON.stringify({mode:'recall',choice:'s1 | red pencils',changes:'s2'}),days,at+6);
  assert.equal(facts.event.predicate,'bringing');
  assert.equal(recallIssue('You are bringing red pencils on Tuesday.',facts,days,at+7),undefined);
  for(const draft of ['You are bringing red pencils with your neighbour on Tuesday.',
    'You are bringing red pencils on Tuesday at 9:30.', 'You are bringing pencils on Tuesday.'])
    assert.ok(recallIssue(draft,facts,days,at+7));
});
test('quoted attribution is never evidence for a separate confirmed assertion in the same turn',()=>{
  const at=3200;
  const row={role:'user',body:'“I teach skating on Monday.” I teach sewing on Friday.',at,validUntil:at+900000,listenerScope:'lesson'};
  const lookup=listenerRecall([row],'What am I teaching?',at+1);
  assert.doesNotMatch(JSON.stringify(lookup.messages),/skating/);
  assert.match(JSON.stringify(lookup.messages),/sewing/);
  assert.equal(listenerRecall([{...row,body:'“I teach skating on Monday. I teach sewing on Friday.'}],
    'When do I teach?',at+1),undefined);
});

test('a bounded noun phrase stays complete across a withheld change and a separate dated event',()=>{
  const at=8000;
  const history=['I will bring a green notebook on Friday.','I picked a silver pen instead of the green notebook.',
    'My friend will bring a music box on Monday.'].map((body,i)=>({role:'user',body,listenerScope:'class',
      listenerOnly:i===1,at:at+i,validUntil:at+i+900000}));
  const days=t=>['Friday','Monday'].flatMap((d,i)=>t.includes(d)?[i]:[]);
  const lookup=listenerRecall(history,'What am I bringing and when?',at+8,'recall',days);
  const choices=lookup.schema.properties.choice.enum;
  assert.ok(choices.includes('s1 | silver pen'));
  assert.ok(!choices.includes('s1 | pen'));
  assert.ok(!choices.includes('s1 | silver'));
  assert.ok(!choices.some(c=>c.includes('notebook')));
  assert.ok(!choices.includes('s1 | music box'));
});
test('a retained head noun stays available only with its revised qualifier',()=>{
  const at=32000;
  const history=['I will display a metal sculpture on Monday.','I chose a glass sculpture instead of the metal sculpture.',
    'My sister will display a wood carving on Thursday.'].map((body,i)=>({role:'user',body,listenerScope:'art',
      listenerOnly:i===1,at:at+i,validUntil:at+i+900000}));
  const days=t=>['Monday','Thursday'].flatMap((d,i)=>t.includes(d)?[i]:[]);
  const lookup=listenerRecall(history,'What am I displaying and when?',at+5,'recall',days);
  const choices=lookup.schema.properties.choice.enum;
  assert.ok(choices.includes('s1 | glass sculpture'));
  assert.ok(!choices.some(c=>c.includes('metal')||c.endsWith(' | sculpture')));
  const picked=lookup.select(JSON.stringify({mode:'recall',choice:'s1 | glass sculpture',changes:''}),days,at+6);
  assert.deepEqual(picked.current.map(c=>c.value),['glass sculpture','Monday']);
});
test('a single Roman Hindi event binds its date to the full object after a separate advice request',()=>{
  const at=18000;
  const history=['Main Tuesday ko street photography sikhaunga. Tips de sakte ho?', 'Camera ke bina ho sakta hai?']
    .map((body,i)=>({role:'user',body,listenerOnly:true,listenerScope:'photo',at:at+i,validUntil:at+i+900000}));
  const days=s=>s.includes('Tuesday')?[2]:[];
  const view=listenerRecall(history,'Main kya aur kab sikhaunga?',at+3,'recall',days);
  const choices=view.schema.properties.choice.enum;
  assert.ok(choices.includes('s1 | street photography'));
  assert.ok(!choices.some(c=>c.includes('Tuesday')||c.endsWith(' | photography')));
  const picked=view.select(JSON.stringify({mode:'recall',choice:'s1 | street photography',changes:''}),days,at+4);
  assert.deepEqual(picked.current.map(c=>c.value),['street photography','Tuesday']);
});

test('an activity without an object stays selectable after a failed reply but cannot replace a complete object',()=>{
  const at=18000;
  const days=s=>['Friday','Wednesday'].flatMap((d,i)=>s.includes(d)?[i]:[]);
  function lookup(first){
    const history=[first,'I study chemistry on Wednesday.'].map((body,i)=>({role:'user',body,listenerOnly:!i,
      listenerScope:'family',at:at+i,validUntil:at+i+900000}));
    return listenerRecall(JSON.parse(JSON.stringify(history)),'What is my cousin doing and when?',at+3,'recall',days);
  }
  for(const [first,activity] of [['My cousin is swimming on Friday.','swimming'],['My cousin will sing on Friday.','sing']]){
    const view=lookup(first);
    assert.deepEqual(view.schema.properties.choice.enum,['','s1 | '+activity]);
    const chosen=view.select(JSON.stringify({mode:'recall',choice:'s1 | '+activity,changes:'',actor:'cousin'}),days,at+4);
    assert.deepEqual(chosen.current.map(c=>[c.owner,c.value]),[['cousin',activity],['cousin','Friday']]);
  }
  const view=lookup('My cousin is making glass beads on Friday.');
  assert.ok(!view.schema.properties.choice.enum.includes('s1 | making'));
  assert.ok(view.schema.properties.choice.enum.includes('s1 | glass beads'));
  assert.ok(!lookup('My cousin is not swimming on Friday.').schema.properties.choice.enum.includes('s1 | not'));
});

test('a single Hindi event keeps the named person out of the object grammar',()=>{
  const at=8000;
  const rows=[{role:'user',body:'विजय सोमवार को लोक गीत गाएगा।',listenerScope:'arts',at,validUntil:at+900000}];
  const days=s=>s.includes('सोमवार')?[1]:[];
  const lookup=listenerRecall(rows,'विजय कब क्या गाएगा?',at+2,'recall',days);
  const choices=lookup.schema.properties.choice.enum;
  assert.ok(choices.includes('s1 | लोक गीत'));
  assert.ok(!choices.some(c=>c.endsWith(' | गीत')||c.includes('विजय')||c.includes('सोमवार')||c.includes('गाएगा')));
});

test('an adjacent pronoun revision must name the activity and be explicitly selected before changing its date',()=>{
  const at=13000;
  const days=s=>['Monday','Thursday','Saturday'].flatMap((d,i)=>s.includes(d)?[i]:[]);
  const select=(revision,changes)=>{
    const rows=['My neighbour is skating on Monday.',revision,'I will cook on Saturday.'].map((body,i)=>({
      at:at+i,role:'user',body,listenerScope:'week',validUntil:at+i+900000,listenerOnly:true}));
    const lookup=listenerRecall(rows,'What is my neighbour doing and when?',at+4,'recall',days);
    return lookup.select(JSON.stringify({mode:'recall',actor:'neighbour',choice:'s1 | skating',changes}),days,at+5);
  };
  assert.equal(select('He postponed the skate to Thursday.',''),undefined);
  const replacement=select('He postponed the skate to Thursday.','s2');
  assert.deepEqual(replacement.current.map(s=>s.value),['skating','Thursday']);
  assert.equal(select('He booked a ticket on Thursday.','s2'),undefined);
  assert.equal(select('Rita is skating on Thursday.','s2'),undefined);
});

test('adjacent Hindi questions retain a single identified actor with both parts of the event',()=>{
  const day=text=>text.includes('Sunday')?[0]:[];
  const row={role:'user',body:'Rita will bring a paper lantern on Sunday.',listenerScope:'a',at:50,validUntil:900050};
  const lookup=listenerRecall([row],'रीता कब क्या लाएगी?',100,'recall',day);
  assert.equal(lookup.linkedQuestions,true);
  assert.deepEqual(lookup.namedEvent(day,100).current.map(x=>x.value),['paper lantern','Sunday']);
});

test('a clock qualifier is part of the current choice and cannot be taken from another revision',()=>{
  const rows=['I chose the 7:30 am class.', 'I will take the 10:15 am class instead.'].map((body,i)=>
    ({body,role:'user',listenerScope:'a',at:50+i,validUntil:900050+i}));
  const read=listenerRecall(rows,'Which class did I choose?',100,'recall',()=>[]);
  const value=(choice,relation='supersedes',when=100)=>read.select(JSON.stringify({mode:'recall',relation,choice,changes:''}),()=>[],when);
  const current='s2 | 10:15 am class';
  assert.equal(value(current).current[0].value,'10:15 am class');
  assert.equal(value(current).replaced[0].value,'7:30 am class');
  assert.equal(value(current,'independent'),undefined);
  assert.equal(value(current,'supersedes',900050),undefined);
  assert.equal(value('s1 | 7:30 am class'),undefined);
});

test('relationship and name stay outside the event object after an unanswered statement',()=>{
  const day=t=>['Monday','Wednesday','Sunday'].flatMap((w,i)=>t.includes(w)?[i]:[]);
  const statement=(body,i)=>({body,role:'user',listenerOnly:true,listenerScope:'active',at:50+i,validUntil:900050+i});
  const q='What does Leena bake and on what day?';
  for(const sentence of ['My sister Leena is baking muffins on Monday.',
    'My sister Leena bakes muffins on Monday.', 'Leena, my sister, is baking muffins on Monday.']){
    const rows=[sentence,'My friend Arun is baking biscuits on Sunday.'].map(statement);
    const lookup=listenerRecall(JSON.parse(JSON.stringify(rows)),q,100,undefined,day);
    const pick=object=>JSON.stringify({mode:'recall',actor:'Leena',choice:'s1 | '+object,changes:''});
    assert.deepEqual(lookup.schema.properties.choice.enum,['','s1 | muffins']);
    assert.equal(lookup.select(pick('Leena'),day,100),undefined);
    const result=lookup.select(pick('muffins'),day,100);
    assert.equal(result.event.relationship,'sister');
    for(const answer of ["Leena's sister bakes muffins on Monday.",'Leena ki sister Monday ko muffins banati hai.'])
      assert.match(recallIssue(answer,result,day,100),/named person/);
    assert.deepEqual(result.current.map(s=>[s.owner,s.value,s.turn]),[['Leena','muffins',1],['Leena','Monday',1]]);
    assert.equal(lookup.select(pick('muffins'),day,900050),undefined);
    assert.equal(listenerRecall(withoutDialogue(rows),q,105,'recall',day),undefined);
    const different=listenerRecall([rows[0],{...rows[1],listenerScope:'other'}],q,100,'recall',day);
    assert.equal(different.select(pick('muffins'),day,100),undefined);
  }
  const a=listenerRecall(['My aunt Mita will teach drawing on Sunday.',
    'My aunt Mita will teach singing on Wednesday.'].map(statement),'Which day did Mita choose?',100,'recall',day);
  assert.equal(a.ambiguousDay,true);
  assert.equal(a.select(JSON.stringify({mode:'recall',actor:'Mita',choice:'s1 | drawing',changes:''}),day,101),undefined);
});

test('one participant with a shared action needs a unique object or day, even across languages',()=>{
  const at=5000,until=at+900000;
  const rows=['My cousin Avi will buy a red kite on Monday.','My cousin Avi will buy a silk scarf on Saturday.']
    .map((body,i)=>({role:'user',body,listenerScope:'a',at:at+i,validUntil:until+i}));
  const days=s=>s.toLowerCase().match(/monday|saturday/g)??[];
  const lookup=q=>listenerRecall(rows,q,at+8,'recall',days);
  const recall=(choice,changes='')=>JSON.stringify({mode:'recall',actor:'Avi',choice,changes});
  for(const q of ['What will Avi buy and when?','Avi kya khareedega aur kab?']){
    const ambiguous=lookup(q);
    assert.equal(ambiguous.ambiguousDay,true);
    assert.equal(ambiguous.select(recall('s1 | red kite'),days,at+9),undefined);
  }
  const specific=lookup('What will Avi buy on Monday?');
  assert.deepEqual(specific.select(recall('s1 | red kite'),days,at+9).current.map(s=>s.value),['red kite','Monday']);
  assert.equal(specific.select(recall('s2 | silk scarf'),days,at+9),undefined);
  assert.equal(specific.select(recall('s1 | red kite','s2'),days,at+9),undefined);
  const object=lookup('Avi silk scarf kis din lega?');
  assert.equal(object.select(recall('s2 | silk scarf'),days,at+9).current[1].value,'Saturday');
  assert.equal(object.select(recall('s2 | silk scarf'),days,until+1),undefined);
  assert.equal(lookup('Will Avi buy the red kite on Saturday?').ambiguousDay,true);
});

test('withdrawal retires an event across languages without removing another owner of the same object',()=>{
  const days=s=>/Monday/.test(s)?[1]:/Friday/.test(s)?[5]:[];
  const prior=['My friend Min will bring a brass bell on Friday.',
    'My cousin Sami will bring a brass bell on Monday.',
    'Min will not bring the brass bell anymore.']
    .map((body,i)=>({role:'user',body,at:10+i,validUntil:900010+i,listenerScope:'day',listenerOnly:i===2}));
  const fromDisk=JSON.parse(JSON.stringify(prior));
  const read=actor=>listenerRecall(fromDisk,actor+' kya layega aur kab?',80,'recall',days);
  const retired=read('Min'),active=read('Sami');
  assert.deepEqual(retired.schema.properties.choice.enum,['']);
  assert.equal(JSON.parse(retired.messages[1].content).availableEvents,undefined);
  assert.deepEqual(JSON.parse(active.messages[1].content).availableEvents,['s2 | brass bell']);
  const pick=JSON.stringify({actor:'Sami',mode:'recall',choice:'s2 | brass bell',changes:''});
  assert.equal(retired.select(pick,days,80),undefined);
  const selected=active.select(pick,days,80);
  assert.deepEqual(selected.current.map(f=>f.turn),[2,2]);
  assert.equal(active.select(pick,days,900011),undefined);
});

test('restored privacy exclusions cannot expose private text or orphan model wording',()=>{
  const row={role:'user',at:300,validUntil:900300,listenerScope:'local',body:'Keep my details private. Never call Mum.'};
  const next={...row,body:'The rehearsal is on Friday.',at:360,validUntil:900360};
  for(const hidden of [row,{role:'user',body:row.body}]){
    const restored=conversationContext([hidden,{role:'model',body:'sensitive echoes'},next],370);
    assert.deepEqual(restored,[next]);
  }
});

test('script changes protect private actors without joining similar people',()=>{
  const subjects=['Kiran will bring a red bowl on Tuesday.','Veena will bring a tall vase on Friday.'];
  assert.equal(localParticipant(subjects,'वीना क्या लाएगी?'),true);
  assert.equal(localParticipant(subjects,'किरण क्या लाएगी?'),true);
  assert.equal(localParticipant(subjects,'वीणावादक कौन है?'),false);
  assert.equal(localParticipant(['मोहन ने टोकरी ली।'],'Mohan kya laya?'),true);
  const now=Date.now();
  const sources=[subjects[1],'Vina will bring a blue plate on Saturday.'].map((body,i)=>({
    body,role:'user',listenerScope:'private',at:now-100+i,validUntil:now-100+i+900000}));
  const selection=listenerRecall(sources,'वीना क्या लाएगी?',now,'recall');
  assert.ok(selection.ambiguous);
});

test('one dated actor retains the object and weekday when the speaker refers to the actor indirectly',()=>{
  const now=Date.now(),at=now-400;
  const days=text=>text.includes('Monday')?[1]:[];
  const row=body=>({role:'user',body,listenerScope:'plans',at,validUntil:at+900000});
  const recall=(prior,question)=>listenerRecall(prior.map(row),question,now,'recall',days);
  const ask='What will she take and when?';
  const person='My aunt Amina will take a metal flask on Monday.';
  const selection=JSON.stringify({mode:'recall',actor:'Amina',choice:'s1 | metal flask',changes:''});
  const bound=recall([person],ask).select(selection,days,now);
  assert.equal(bound.event.participant,'Amina');
  assert.deepEqual(bound.current.map(f=>f.value),['metal flask','Monday']);
  assert.equal(recall([person,'My cousin Tia will take crayons on Monday.'],ask).select(selection,days,now),undefined);
  const single=recall(['Tarun will wear cotton trousers on Monday.'],'Tarun ki trousers ka fabric?');
  assert.ok(single.schema.properties.choice.enum.includes('s1 | cotton trousers'));
  assert.ok(single.attributes.includes('cotton'));
});

test('indirect actor binding survives an undated aside without making another person available',()=>{
  const now=Date.now(),days=s=>s.includes('Friday')?[5]:[];
  const load=(aside,ask)=>listenerRecall(['My uncle Keshav will bring a silver bowl on Friday.',aside]
    .map((body,i)=>({role:'user',body,at:now-100+i,validUntil:now+899900+i,listenerScope:'team'})),ask,now,'recall',days);
  for(const question of ['Unhone kis din kya lana hai?', 'What will he bring, and on which day?', 'उन्होंने क्या लाना है और कब?']){
    const pick=JSON.stringify({mode:'recall',actor:'Keshav',choice:'s1 | silver bowl',changes:''});
    const recall=load('I admired the view.',question);
    assert.ok(recall.linkedQuestions,question);
    const result=recall.select(pick,days,now);
    assert.deepEqual(result?.current.map(f=>f.value),['silver bowl','Friday'],question);
    assert.equal(load('My brother Kunal will bring a tin mug on Friday.',question).select(pick,days,now),undefined);
  }
});

test('only a single complete named plan can skip redundant event selection',()=>{
  const now=Date.now(),days=s=>['Sunday','Monday','Friday'].flatMap((v,i)=>s.includes(v)?[i]:[]);
  const lookup=(history,question='What will Kara carry and when?',purpose='recall')=>listenerRecall(history.map((body,i)=>({
    role:'user',body,listenerScope:'climb',at:now-100+i,validUntil:now+899900+i})),question,now,purpose,days);
  const prior=['Kara will carry a white helmet on Monday.', 'Leon will take a map on Sunday.'];
  const plan=lookup(prior);
  assert.deepEqual(plan.namedEvent(days,now)?.current.map(s=>s.value),['white helmet','Monday']);
  assert.equal(plan.namedEvent(days,now+900001),undefined);
  assert.equal(lookup(prior,'Who packed the helmet?').namedEvent(days),undefined);
  assert.equal(lookup(prior,undefined,'advice').namedEvent(days),undefined);
  assert.equal(lookup([...prior,'Kara will pack a satchel on Friday.']).namedEvent(days),undefined);
  assert.equal(lookup([...prior,'Actually I changed it.']).namedEvent(days),undefined);
});
