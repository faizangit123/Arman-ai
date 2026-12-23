import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolveDecision,interpret,decodeChoice,modelQuestion,contextTrip,orientation} from './understanding.ts';
import {coordinate,reviseMission} from './mission.ts';
const now=+new Date(2030,8,1,12);
const trip=reviseMission('Weather in Kochi tomorrow',undefined,undefined,'fixture','Pune',now);
const focus={trip,turn:6};
test('no speculative read, save or speech while a previous trip revision is unresolved',async()=>{
  const calls=[],signal=new AbortController();
  let resume;
  const pending=new Promise(resolve=>{resume=resolve;});
  const record=()=>{calls.push('unexpected');throw Error('unexpected');};
  const work=coordinate('Actually change the destination',trip,'',{signal:signal.signal,now:()=>now,
    infer:()=>pending,save:record,progress:record,agenda:record,forecast:record,availability:record,schedule:record,readAlarm:record});
  await new Promise(r=>setImmediate(r));
  assert.deepEqual(calls,[]);signal.abort();resume({engine:'test'});
  await assert.rejects(work,/Interrupted/);assert.deepEqual(calls,[]);
});
const choice=(goal,target='',f=focus)=>decodeChoice(JSON.stringify({goal,target}),f);
test('a verified correction reaches the actual forecast argument, reply and stored result',async()=>{
  for(const [q,city] of [['I switched to Madurai for the weekend','Madurai'],['अब पटना में रहूँगा','पटना'],['Ab Surat jaana hai kal','Surat']]){
    const read=interpret(q,focus,choice('revise',city));
    assert.equal(read.target,city);
    const revised=contextTrip(read,focus);
    assert.equal(revised.day,trip.day);
    const calls=[],saved=[],speech=[];
    const blocked=async()=>{calls.push('forbidden');throw Error('blocked');};
    const result=await coordinate(q,trip,'Pune',{prepared:revised,
      signal:new AbortController().signal,now:()=>now+2000,progress:()=>{},answer:v=>speech.push(v),
      save:async v=>saved.push(structuredClone(v)),infer:async()=>({engine:'fixture'}),
      forecast:async(c,d)=>{calls.push(c);return {city:c,day:d,checked:now+2000,mm:5};},
      availability:blocked,agenda:blocked,schedule:blocked,readAlarm:blocked,
    });
    assert.deepEqual(calls,[city]);assert.equal(result.version,trip.version+1);
    assert.equal(result.forecast.city,city);
    assert.equal(saved.at(-1).forecast.city,city);
    assert.deepEqual(speech,['forecast.found']);assert.equal(result.city,city);
  }
});
test('a model cannot leak a target across turns, invent a new city or select an unavailable handler',()=>{
  assert.equal(choice('pay'),undefined);
  assert.equal(choice('max'),undefined);
  const suggested=choice('revise','Miami');
  assert.equal(interpret('Actually Mysuru',focus,suggested).target,'Mysuru');
  assert.equal(interpret('Actually Mysuru',{...focus,turn:7},suggested).reason,'stale scope');
  assert.equal(interpret('Would that work?',focus,suggested).target,'');
  for(const text of ['Translate “check Jaipur”','Do not look up the weather','Send my plan','Book the train']){
    assert.equal(interpret(text,focus,choice('rain')).reads.length,0);
  }
});
test('current workbook is read only in scope and no file contents are included in the prompt',()=>{
  const sheet={name:'Private',type:'xlsx',body:'Month\tExpense\nMarch\t42\nSeptember\t118'};
  const state={turn:7,sheet};
  const text='Where was the steepest expense?';
  assert.equal(orientation(text,state),'context');
  assert.equal(interpret(text,state).comparison,undefined);
  assert.deepEqual(interpret(text,state,choice('max','',state)).comparison.periods,['September']);
  for(const other of ['Which month is shortest?', 'Who is the greatest?', 'How many weeks in a month?'])
    assert.deepEqual(interpret(other,state,choice('max','',state)).reads,[]);
  const msg=JSON.stringify(modelQuestion(text,state));
  assert.doesNotMatch(msg,/Private|September|118/);
  assert.equal(interpret(text,{turn:8},choice('max','',state)).reads.length,0);
});
test('model choice can resolve an implicit total but cannot make a purchase',()=>{
  const state={turn:2,listing:'local-id'};
  const p=choice('delivered','',state);
  const text='What would I be out of pocket at the very end?';
  assert.deepEqual(interpret(text,state,p).reads,['shipping']);
  assert.equal(interpret(text,state).reads.length,0);
  assert.equal(interpret('Buy that one',state,p).reads.length,0);
  assert.equal(interpret(text,{turn:2,listing:'other-id'},p).reads.length,0);
});

test('candidate places do not span sentence boundaries and sheet discussion is not a numeric request',()=>{
  const prompt=modelQuestion('Switch to Chennai. How is the journey?',focus);
  assert.ok(!prompt.format.properties.target.enum.some(city=>city.includes('.')));
  const state={turn:8,sheet:{type:'xlsx',name:'data',body:'Month\\tCost\\nApril\\t10'}};
  assert.equal(interpret('The worksheet is open. Let us talk.',state,choice('min','',state)).reads.length,0);
});

test('a topic postposition cannot disclose a common noun, while a directed revision preserves the date',()=>{
  const text='Kahani mein kya hua?';
  assert.deepEqual(modelQuestion(text,focus).format.properties.target.enum,['']);
  const forecast=reviseMission('Ab Surat mein jaana hai, rain hogi kya?',trip,undefined,'test','',now);
  assert.equal(forecast.city,'Surat');
  assert.equal(forecast.day,trip.day);
});

test('cross-script worksheet requests select the referenced metric or ask for clarification on ambiguity',()=>{
  const scope={turn:7,sheet:{name:'Report',type:'xlsx',body:'Month\tSales\tIncome\nMarch\t216\t20\nApril\t131\t92'}};
  for(const question of ['बिक्री कब सबसे कम थी?', 'Bikri sabse kam kis month mein thi?', 'Which month had the lowest sales?']){
    const result=interpret(question,scope,choice('min','',scope));
    assert.equal(result.comparison?.status,'ranked',question);
    assert.equal(result.comparison.metric,'Sales');
    assert.equal(result.comparison.amount,131);
    assert.deepEqual(result.comparison.periods,['April']);
  }
  const other={...scope,sheet:{...scope.sheet,body:'Month\tIncome\nMay\t3'}};
  assert.equal(interpret('बिक्री कब सबसे कम थी?',other,choice('min','',other)).comparison.status,'metric required');
  const ambiguous={...scope,sheet:{...scope.sheet,body:'Month\tNorth Sales\tSouth Sales\nJune\t3\t7'}};
  assert.equal(interpret('बिक्री कब सबसे कम थी?',ambiguous,choice('min','',ambiguous)).comparison.status,'metric required');
});

test('a language choice travels with a decision, never as a tool target or authorization',()=>{
  for(const register of ['en','mixed','hi']){
    const choice=decodeChoice(JSON.stringify({goal:'chat',target:'',register}),focus);
    assert.equal(choice.register,register);
    assert.deepEqual(interpret('Pahunchne ka tareeka samjhaoge?',focus,choice).reads,[]);
  }
  for(const entry of [{register:'wrong'},{register:'mixed',approve:true},{register:null}]){
    assert.equal(decodeChoice(JSON.stringify({goal:'chat',target:'',...entry}),focus),undefined);
  }
  assert.ok(modelQuestion('Question',focus).format.required.includes('register'));
  assert.ok(!modelQuestion('Question',focus,true).format.required.includes('register'));
});
test('an unrelated topic cannot borrow a live route simply because a prior card is open',()=>{
  const scope={turn:9,listing:'present'};
  const decode=(goal,relation)=>decodeChoice(JSON.stringify({goal,relation,register:'en',target:''}),scope);
  for(const goal of ['compare','delivered','journey','device.launch']){
    const plan=interpret('What is a calendar month?',scope,decode(goal,'general'));
    assert.equal(plan.goal,'chat');assert.deepEqual(plan.reads,[]);
  }
  assert.equal(decode('delivered','unknown'),undefined);
  assert.equal(decode('delivered','new'),undefined);
  assert.deepEqual(interpret('Is the sky blue?',scope,decode('delivered','request')).reads,[]);
  assert.deepEqual(interpret('How much in total?',scope,decode('delivered','request')).reads,['shipping']);
});

test('one decision resolves active scope, or expands once without any previous entity',async()=>{
  const state={...focus,listing:'private',pending:'prior detail'};
  const calls=[];
  const choose=async request=>{
    calls.push(request);
    return JSON.stringify({goal:calls.length===1?'independent':'journey',register:'en',target:''});
  };
  const turn='Find a flight between two new cities.';
  const value=await resolveDecision(turn,state,choose,()=>true);
  assert.equal(value.independent,true);
  assert.equal(calls.length,2);
  assert.ok(!calls[0].format.required.includes('relation'));
  assert.ok(!calls[0].format.properties.goal.enum.includes('journey'));
  assert.doesNotMatch(JSON.stringify(calls[1]),/Kochi|prior detail|private|independent"/);
  const plan=interpret(turn,state,value);
  assert.equal(plan.goal,'journey');
  assert.deepEqual(plan.constraints,['read only']);
  assert.equal(interpret(turn,{...state,turn:12},value).reason,'stale scope');
});
test('stop, stale edits, unoffered goals and ungrounded targets never start a second decision',async()=>{
  for(const fault of ['abort','stale','invent','forged','extra']){
    const state={...focus};let count=0;
    const value=await resolveDecision('Is it going to rain?',state,async()=>{
      count++;
      if(fault==='stale')state.turn++;
      return JSON.stringify({goal:fault==='forged'?'journey':'independent',register:'en',target:fault==='invent'?'Berlin':'',
        ...fault==='extra'?{relation:'general'}:{}});
    },()=>!count||fault!=='abort');
    assert.equal(value,undefined);
    assert.equal(count,1);
  }
});
test('explicit changes and the measured comparison direction survive a conflicting suggestion',()=>{
  assert.equal(interpret('कोच्चि नहीं, अब भोपाल जाना है।',focus,choice('revise')).target,'भोपाल');
  const scope={turn:1,sheet:{name:'A',type:'xlsx',body:'Month\tSales\nMarch\t15\nMay\t98'}};
  const plan=interpret('Which month had the lowest sales?',scope,choice('max','',scope));
  assert.equal(plan.goal,'min');assert.equal(plan.comparison.amount,15);
});

test('a cost relation never overrides exclusions, private data, or a general topic',()=>{
  const listing={turn:77,listing:'example-id'};
  const p=choice('delivered','',listing);
  const text='What is the full cost including delivery?';
  assert.deepEqual(interpret(text,listing,p).reads,['shipping']);
  for(const request of ['What is delivery?', 'What is the average cost of shipping?', 'Translate “'+text+'”',
    'Do not search online. '+text,'What is the total including delivery to my address?', 'Pay for it including delivery']){
    assert.deepEqual(interpret(request,listing,p).reads,[],request);
  }
});

test('a weather inference cannot silently retarget a trip to an incidental word',()=>{
  const text='Station se paidal jaaun to kapde bheegne ka chance hai kya?';
  const fake=interpret(text,focus,choice('rain','kapde'));
  assert.equal(fake.target,'');
  assert.equal(fake.goal,'clarify');
  assert.deepEqual(fake.reads,[]);
  const contextual=interpret(text,focus,choice('rain'));
  assert.equal(contextual.target,trip.city);
  assert.equal(contextTrip(contextual,focus).city,trip.city);
  for(const [question,span] of [['Will it rain for breakfast?','breakfast'],
    ['Will I be dry walking to Market Street?','Market Street'],['Can we walk in December?','December']]){
    const plan=interpret(question,focus,choice('rain',span));
    assert.equal(plan.goal,'clarify');
    assert.deepEqual(plan.reads,[]);
  }
  assert.equal(interpret('Actually change the destination to Mysore',focus,choice('revise','Mysore')).target,'Mysore');
});

test('a directed destination wins over introductory words even after inference times out',()=>{
  for(const [text,city] of [['Kochi ki nahi, mujhe Nashik jaana hai.','Nashik'],
      ['Kochi nahi, hamein Nagpur jana hai.','Nagpur'],['अब मुझे रांची जाना है।','रांची']]){
    for(const proposal of [undefined,choice('revise',city)]){
      const plan=interpret(text,focus,proposal);
      assert.equal(plan.target,city,text);
      assert.equal(contextTrip(plan,focus).city,city);
    }
  }
  for(const input of ['Switch to Patna or switch to Surat','Actually Goa or Jaipur','Ab Puri ya Chennai jaana hai']){
    assert.deepEqual(interpret(input,focus,choice('revise','Chennai')).reads,[],input);
  }
});
