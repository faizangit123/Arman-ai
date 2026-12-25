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

import {waitingDestination} from './understanding.ts';
import {restoreMission} from './mission.ts';
test('an interruption is not a corrected place with or without a proposal',()=>{
  for(const q of ['Actually, forget the trip for a minute','Actually, hold on for just a second','Actually pause for a moment','Zara ruko']){
    for(const p of [undefined,choice('revise',q.split(' ')[1]),choice('rain')]){
      const response=interpret(q,focus,p);
      assert.equal(response.reason,'trip paused',q);
      assert.deepEqual(response.reads,[]);
      assert.equal(contextTrip(response,focus),undefined);
    }
  }
});
test('unresolved revisions survive restore without reusing the previous city or repeating an alarm',()=>{
  const plan=interpret('Switch to Ujjain or switch to Indore',focus,choice('revise','Ujjain'));
  const blocked=waitingDestination(trip,plan);
  assert.equal(blocked.city,'');
  assert.equal(blocked.day,trip.day);
  const active={turn:7,trip:restoreMission(JSON.stringify(blocked),now)};
  assert.ok(active.trip);
  for(const p of [choice('rain','',active),undefined])
    assert.deepEqual(interpret('Do I need rain gear there?',active,p).reads,[]);
  const answer=interpret('Ujjain',active);
  const revised=contextTrip(answer,active);
  assert.equal(revised.city,'Ujjain');
  assert.equal(revised.day,trip.day);
  const stale=choice('rain','',active);
  const next={turn:8,trip:revised};
  assert.equal(interpret('Will I get wet there?',next,stale).reads.length,0);
  assert.equal(interpret('Will I get wet there?',next,choice('rain','',next)).target,'Ujjain');
});
test('replacement relationships survive Hindi, Hinglish and English corrections with no supplied target',()=>{
  for(const [q,city] of [['Instead of Kochi, make it Ujjain','Ujjain'],['कोच्चि के बजाय इंदौर','इंदौर'],
      ['Kochi ki jagah ab Vadodara','Vadodara'],['Switch from Kochi to Hubballi','Hubballi']]){
    for(const p of [undefined,choice('revise')]){
      const next=contextTrip(interpret(q,focus,p),focus);
      assert.equal(next?.city,city,q);
      const state={trip:next,turn:12};
      assert.equal(interpret('Will I need a rain jacket there?',state,choice('rain','',state)).target,city);
    }
  }
});

test('time spans before pause instructions cannot become public location queries',()=>{
  for(const q of ['दो मिनट के लिए रुकिए।','Ek pal ke liye ruko','थोड़ी देर के लिए रुको।']){
    for(const p of [undefined,choice('revise',q.split(' ')[1]),choice('rain')]){
      assert.equal(interpret(q,focus,p).reason,'trip paused',q);
    }
  }
});
test('disputed replacement must clear a stale destination without authorizing new capabilities',()=>{
  for(const p of [choice('chat'),choice('research'),{...choice('journey'),independent:true}]){
    const plan=interpret('Instead of Kochi, make it Shimla',focus,p);
    assert.equal(plan.missing,'destination');
    assert.deepEqual(plan.reads,[]);
    const waiting=waitingDestination({...trip,tools:['rail']},plan);
    assert.deepEqual(waiting.focus,['rail']);
    const state={trip:waiting,turn:13};
    for(const q of ['What Is This','क्या हुआ','Thank You']){
      assert.deepEqual(interpret(q,state).reads,[]);
      assert.equal(interpret(q,state).target,'');
    }
    assert.equal(contextTrip(interpret('Puducherry',state),state)?.city,'Puducherry');
  }
});

test('implicit inclusive amounts require an item, transport and an actual computation',()=>{
  const listing={turn:2,listing:'offer-7'};
  for(const text of ['For this listing what does it come to once the courier is paid?',
    'How much for it after postage is factored in?']){
    assert.deepEqual(interpret(text,listing,choice('delivered','',listing)).reads,['shipping']);
  }
  for(const text of ['Who gets paid after the courier arrives?', 'Why is postage added to this item?',
    'What is the history of this delivery method?', 'What should I pay with my credit card?']){
    assert.deepEqual(interpret(text,listing,choice('delivered','',listing)).reads,[]);
  }
});

test('public follow-ups are model-visible without injecting source text and cannot cross threads',()=>{
  const current={turn:9,publicResearch:true};
  const question='What about how long it lasts?';
  const options=modelQuestion(question,current);
  assert.ok(options.format.properties.goal.enum.includes('research'));
  assert.match(options.messages[0].content,/public research thread/);
  const proposal=choice('research','',current);
  assert.equal(interpret(question,current,proposal).goal,'research');
  assert.equal(interpret(question,{turn:9},proposal).reason,'stale scope');
  assert.equal(interpret('Do not look up my private email',current,proposal).goal,'chat');
});

test('a shared control word in an item question can only authorize the selected cost read',()=>{
  const f={listing:'offer-1',turn:12};
  for(const q of ['With carriage included, how much is this one going to set me back?',
    'What is the total for this set of spoons with postage?']){
    assert.equal(orientation(q,f),'listing');
    assert.deepEqual(modelQuestion(q,f).format.properties.goal.enum.sort(),['chat','clarify','delivered']);
    assert.deepEqual(interpret(q,f).reads,[]);
    assert.deepEqual(interpret(q,f,choice('delivered','',f)).reads,['shipping']);
    assert.deepEqual(interpret(q,f,choice('compare','',f)).reads,[]);
    assert.deepEqual(interpret(q,f,{...choice('delivered','',f),independent:true}).reads,[]);
  }
  const limited='Is the total for this set with the delivery charge under ₹450?';
  assert.equal(interpret(limited,f,choice('delivered','',f)).cost.budget,450);
  const request=modelQuestion(limited,{...f,publicResearch:true,trip:{tools:['flight'],waitingFor:'city'}});
  assert.deepEqual(request.format.properties.target.enum,['']);
  assert.doesNotMatch(request.messages[0].content,/itinerary|public research|replacement destination/i);
  for(const q of ['What is the total with delivery, set my preference?', 'What is the shipping cost if you charge this card?',
    'What is the total with delivery charge and set my alerts?', 'Set a shipping budget, what is the total?', 'Can you set an alarm for delivery costs?',
    'What is the shipping cost and set this as default?', 'What is the total with my address set as home?']){
    assert.deepEqual(interpret(q,f,choice('delivered','',f)).reads,[],q);
  }
});

test('decide conversational need before the registry and isolate private history from tool prompts',async()=>{
  const focus={turn:53,conversationFirst:true,listener:['My cousin plans a recital in a private venue.']};
  const calls=[];
  const answers=goal=>JSON.stringify({goal,target:'',register:'mixed'});
  const decision=await resolveDecision('Uske liye koi advice?',focus,async request=>{
    calls.push(request);
    if(calls.length===2){
      assert.deepEqual(request.format.properties.goal.enum,['stored_fact','new_method','adapt_method']);
      assert.deepEqual(request.format.properties.witness.enum,['','u1']);
      return JSON.stringify({witness:'',goal:'adapt_method',target:'',register:'mixed'});
    }
    assert.deepEqual(request.format.properties.goal.enum,['chat','advice','recall','story','tools','adviceFollowup']);
    return answers('adviceFollowup');
  },()=>true);
  assert.equal(decision.purpose,'adviceFollowup');
  assert.equal(calls.length,2);
  assert.match(JSON.stringify(calls.pop()),/private venue/);
  assert.equal(decision.relation,'general');
  assert.deepEqual(interpret('Uske liye koi advice?',focus,decision).reads,[]);
  const request='Compare public sources about coral bleaching';
  const research=await resolveDecision(request,focus,async input=>{
    calls.push(input);
    return answers(calls.length===2?'tools':'research');
  },()=>true);
  assert.equal(research.goal,'research');
  assert.equal(calls.length,3);
  assert.match(JSON.stringify(calls[1]),/private venue/);
  assert.doesNotMatch(JSON.stringify(calls[2]),/private venue/);
  assert.doesNotMatch(JSON.stringify(research),/private venue/);
});
test('a revoked conversation cannot run the second planning stage or supply a reply',async()=>{
  const context={turn:11,conversationFirst:true,listener:['I am learning to swim.']};
  let calls=0;
  const result=await resolveDecision('What about safety?',context,async()=>{
    calls++;context.turn++;
    return JSON.stringify({goal:'tools',target:'',register:'en'});
  },()=>true);
  assert.equal(result,undefined);
  assert.equal(calls,1);
});

test('a matching topic is not an answer source and local ids expire during planning',async()=>{
  for(const [witness,goal,change,expected] of [
    ['u1','new_method',false,'advice'],['','stored_fact',false,undefined],
    ['u1','stored_fact',true,undefined],['u2','stored_fact',false,undefined],
    ['u1','stored_fact',false,'recall'],['','statement',false,undefined],
  ]){
    const focus={turn:66,conversationFirst:true,listener:['My neighbour is learning the oboe.']};
    const result=await resolveDecision('What can make practice easier?',focus,async({format})=>{
      if(!format.properties.witness)return JSON.stringify({goal:'adviceFollowup',target:'',register:'en'});
      if(change)focus.listener[0]='removed';
      return JSON.stringify({witness,goal,target:'',register:'en'});
    },()=>true);
    assert.equal(result?.purpose,expected);
    assert.doesNotMatch(JSON.stringify(result??{}),/oboe|witness|u1/);
    if(result)assert.deepEqual([result.goal,result.target],['chat','']);
  }
});

test('linked listener scope resolves the requested role and register in one phone call',async()=>{
  const {resolveDecision}=await import('./understanding.ts');
  for(const detail of ['day','event','relationship','object','attribute','participant']){
    let calls=0;
    const focus={conversationFirst:true,turn:8,localSubject:true,listener:['Geet will wear a green coat tomorrow.']};
    const plan=await resolveDecision('Geet ka plan?',focus,async q=>{
      calls++;
      assert.ok(q.format.properties.goal.enum.includes('recall.'+detail));
      assert.ok(!q.format.properties.need);
      assert.ok(!q.format.properties.target);
      return JSON.stringify({goal:'recall.'+detail,register:'mixed'});
    },()=>true);
    assert.equal(calls,1);
    assert.equal(plan.purpose,'recall');
    assert.equal(plan.need,detail);
    assert.equal(plan.register,'mixed');
    assert.equal(plan.target,'');
  }
});

test('a speculative tool guess cannot export a cross-script participant to the registry',async()=>{
  const {resolveDecision}=await import('./understanding.ts');
  let calls=0;
  const focus={conversationFirst:true,turn:9,localSubject:true,listener:['Suman will pick up a wooden bowl on Saturday.']};
  const plan=await resolveDecision('सुमन कब आएगी?',focus,async()=>{
    calls++;return JSON.stringify({goal:'tools',register:'hi'});
  },()=>true);
  assert.equal(calls,1);
  assert.equal(plan.goal,'chat');
  assert.equal(plan.purpose,'recall');
  assert.equal(plan.target,'');
});
