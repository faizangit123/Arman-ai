import test from 'node:test';
import assert from 'node:assert/strict';
import {answerScope,conversationContext,expiredTurn,resultPhase,listenerRecall,recallIssue,predicateIssue,correctionScope} from './conversationEvidence.ts';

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
    const bind=s2=>req.select(JSON.stringify({mode:'recall',s1:first,s2}),days,now+10);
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
