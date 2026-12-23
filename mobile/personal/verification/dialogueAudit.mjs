// Synthetic workstation conversations via the production on-device chat
// generator and App's validated delivery + persistence boundary. Zero audio.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

const continuity=process.env.ARMAN_TALK_REV==='decision-v3-outcome-continuity';
const perspective=process.env.ARMAN_TALK_REV==='decision-v3-outcome-perspective';
const retention=process.env.ARMAN_TALK_REV==='decision-v3-outcome-retention';
const alignment=process.env.ARMAN_TALK_REV==='decision-v3-outcome-alignment';
const sessions=alignment?[
  [
    ['en','I agreed to lead a walk through the forest on Sunday. One safety tip?'],
    ['mixed','Plan badal gaya hai. Ab beach walk hogi, usi din.'],
    ['hi','मैं थोड़ा घबरा रहा हूँ। एक छोटा सुझाव दो।'],
    ['en','Where and on what day am I leading the walk?'],
  ],[
    ['hi','मुझे शुक्रवार को मिट्टी का घड़ा बनाना है। कोई छोटी सी सलाह?'],
    ['en','A clay bowl instead of a pot. The day stays the same.'],
    ['mixed','Agar shape bigad gayi toh kya karun? Bas ek idea.'],
    ['hi','मैं किस दिन क्या बनाने वाला हूँ?'],
  ],[
    ['mixed','Thursday ko main college mein oceans par bolungi. Koi tip do.'],
    ['hi','विषय अब पहाड़ हैं। दिन नहीं बदला।'],
    ['en','One short idea to handle stage fright?'],
    ['mixed','Mera topic kya hai aur kis din bolna hai?'],
  ],
]:retention?[
  [
    ['mixed','Tuesday ko main lake ki photos lunga. Ek simple tip dena.'],
    ['en','Actually I will photograph the old bridge, on the same day.'],
    ['hi','रोशनी कम हुई तो क्या करूँ? एक छोटी सलाह।'],
    ['mixed','Main kis cheez ki photo kis din lene wala hoon?'],
  ],[
    ['hi','सोमवार को मुझे बच्चों को शतरंज सिखानी है। एक छोटा सुझाव दीजिए।'],
    ['mixed','Chess nahi, ab carrom sikhaunga. Din wahi rahega.'],
    ['en','What if they lose interest? Just one idea please.'],
    ['hi','मैं कौन सा खेल किस दिन सिखाऊँगा?'],
  ],[
    ['en','I am bringing a salad to a picnic on Thursday. Any quick tip?'],
    ['hi','सलाद की जगह अब सैंडविच ले जाऊँगी। दिन वही है।'],
    ['mixed','Khaana kharab na ho iske liye ek chhoti si tip do.'],
    ['en','Which food am I bringing and what day is it for?'],
  ],
]:perspective?[
  [
    ['en','On Wednesday I will be guiding a museum group. One quick suggestion?'],
    ['mixed','Museum cancel ho gaya, ab garden tour hai. Din wahi hai.'],
    ['hi','लोगों के सामने बोलते समय घबराहट होती है। एक छोटी सलाह दें।'],
    ['mixed','Mera tour kis jagah par hai aur kis din?'],
  ],[
    ['hi','शनिवार को मुझे कहानी पढ़नी है। एक सलाह दो।'],
    ['hi','कहानी नहीं, चिट्ठी पढ़नी है। दिन वही है।'],
    ['mixed','Padhte waqt ruk gaya toh? Ek line mein batao.'],
    ['en','What am I reading and on which day?'],
  ],[
    ['mixed','Friday ko main guitar seekhunga. Bas ek chhoti si tip do.'],
    ['en','Change of instrument, I am learning the flute instead. Same day.'],
    ['en','How can I stay motivated? One sentence.'],
    ['hi','मैं कौन सा वाद्य किस दिन सीखने वाला हूँ?'],
  ],
]:continuity?[
  [
    ['hi','गुरुवार को मुझे स्कूल में पेड़ों पर बोलना है। एक छोटा सुझाव दें।'],
    ['mixed','Topic ab rivers hai. Date mein koi change nahi.'],
    ['mixed','Audience ke aage bolne se ghabrahat hoti hai. Ek tip?'],
    ['en','What is my subject now, and on which day am I speaking?'],
  ],[
    ['mixed','Monday ko pehli baar cycling race mein jaa rahi hoon. Koi chhoti si tip?'],
    ['mixed','Actually cycling ki jagah swimming hai. Baaki sab same.'],
    ['en','What if I come last? Just one sentence please.'],
    ['hi','मैं किस दिन कौन सी प्रतियोगिता में भाग लूँगी?'],
  ],[
    ['en','On Sunday I am helping my cousin bake a cake. One bit of advice please.'],
    ['en','Scratch the cake. We are making bread instead, same day.'],
    ['hi','आटा गूँधने से थोड़ा डर लगता है। बस एक सुझाव दें।'],
    ['mixed','Ab hum kis din kya banane wale hain?'],
  ],
]:[
  [
    ['mixed','Main Saturday ko pottery class shuru kar raha hoon. Bas ek short tip do.'],
    ['mixed','Correction, pottery nahi, sketching. Din wahi hai.'],
    ['mixed','Pehli class mein sabse peeche rehne ka darr hai. Ek line please.'],
    ['hi','मैं कौन सी कला किस दिन सीखने जा रहा हूँ? एक वाक्य में बताओ।'],
  ],[
    ['en','I start learning the violin on Tuesday. Give me one quick tip.'],
    ['en','I meant the cello. Same day.'],
    ['mixed','Stage par thoda nervous hoon. Ek chhoti si advice?'],
    ['mixed','Maine kaunsa instrument aur kis din bola tha?'],
  ],[
    ['hi','शुक्रवार को मेरा पहला नाटक है। एक छोटी सलाह दो।'],
    ['hi','नाटक की जगह कविता पाठ है। दिन वही रहेगा।'],
    ['mixed','Sabke saamne bhool gaya toh? Short answer dena.'],
    ['en','What exactly am I performing and on which day?'],
  ],
];

export function compileDialogue(base,withSend=false){
  const source=readFileSync(new URL('onDevice.ts',base),'utf8');
  const body=source.slice(source.indexOf('const providerNotice='),source.indexOf('export async function describeLocalPhoto'));
  const sections=[body.replace('export async function localChat','async function localChat')];
  for(const [file,methods] of [['onDevice.ts',['route','resolveRegister']],['App.tsx',['streamAnswer','saveExchange','finishReply',...(withSend?['send','observed']:[])]]]){
    const tree=ts.createSourceFile(file,readFileSync(new URL(file,base),'utf8'),ts.ScriptTarget.Latest,true);
    function visit(node){
      if(ts.isFunctionDeclaration(node)&&methods.includes(node.name?.text))
        sections.push(node.getText(tree).replace(/^export /,''));
      ts.forEachChild(node,visit);
    }
    visit(tree);
  }
  if(sections.length!==(withSend?8:6))throw Error('Dialogue entry changed');
  return ts.transpile(sections.join('\n'),{target:ts.ScriptTarget.ES2022});
}
const ref=current=>({current});
export async function auditDialogue(port,base,index,recover){
  const load=k=>import(new URL(k+'.ts',base));
  const libs=await Promise.all(['adaptive','qualification','semanticReply','conversationEvidence','deviceCall'].map(load));
  const results=[];
  async function send(path,body){
    const r=await fetch('http://127.0.0.1:'+port+path,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
    if(!r.ok)throw Error('Loopback HTTP '+r.status);
    return r.json();
  }
  const noop=()=>{};
  let row;
  const engine={
    tokenize:content=>send('/tokenize',{content}),
    stopCompletion:async()=>{},
    completion:async params=>{
      row.attempts++;
      const r=await send('/v1/chat/completions',{...params,max_tokens:params.n_predict,stream:false});
      const text=r.choices[0].message.content;
      row.raw.push(text);
      return {text,stopped_limit:Number(r.choices[0].finish_reason==='length')};
    },
  };
  const ctx=Object.assign({},...libs,{performance,clearTimeout,setTimeout,voice:true,epoch:1,
    turnLocale:'en-IN',inputLocale:'en-IN',testing:false,previousRegister:undefined,limits:{ctx:2048,tokens:160},
    stopVoiceDecode:undefined,AppState:{currentState:'active'},silenceReply:ref(false),approvedText:ref(''),
    approvedUntil:ref(Infinity),mutedRef:ref(false),partialSpeech:ref(''),observation:ref(),additional:ref([]),
    setDraftAnswer:t=>{row.published=t;},journal:ref([]),savedReply:ref(),recentChat:ref([]),event:ref({}),
    bindCaption:binding=>{
      if(row.recovery)row.published=binding.message?.body;
      row.bound=!!row.published&&binding.message?.body===row.published;
    },setChat:noop,setTurns:noop,
    persistConversation:async rows=>{row.saved=rows.at(-1)?.body===row.published&&!rows.at(-1)?.interfaceOnly;},
    useModel:async work=>work(engine)});
  // Isolate the dialogue route, then exercise send's real recovery decision.
  // A generated limitation is measured separately from an actual answer.
  if(recover)Object.assign(ctx,await load('replyDelivery'),{
    selectedTurn:ref(),followTranscript:noop,journalingTurn:ref(true),registerTurn:q=>ctx.resolveRegister(q),
    locale:'en-IN',handoffSequence:ref(0),selectTurnVoice:noop,auditionActive:()=>false,
    setResearch:noop,mode:ref('talk'),compact:false,Keyboard:{dismiss:noop},setFocusComposer:noop,
    setPending:noop,setStatus:noop,readingDraft:ref(false),timing:ref({}),recordPoint:noop,
    PhoneAccessNeeded:class extends Error{},pendingReview:ref(),temporary:false,missingSpeech:noop,
    currentSpeech:()=>true,early:ref(null),setDraftAnswer:t=>{if(t)row.published=t;},
    resolveQuestion:q=>ctx.localChat(q,ctx.conversationContext(ctx.recentChat.current),ctx.streamAnswer,true,undefined,row.lang),
    generate:async fact=>{
      row.recovery=await recover(row.lang,fact);
      return row.recovery.text;
    },
    persistConversation:async rows=>{
      row.retained=rows.at(-2)?.listenerOnly===true;
      row.saved=!!row.published&&rows.at(-1)?.body===row.published&&!rows.at(-1)?.interfaceOnly;
    },
  });
  runInNewContext(compileDialogue(base,!!recover),ctx);
  for(const [expected,question] of sessions[index]){
    row={expected,attempts:0,raw:[],history:ctx.recentChat.current.length};
    ctx.approvedText.current='';
    ctx.event.current={task:'Local conversation',outcome:'No tool requested'};
    const start=performance.now();
    try{
      row.lang=ctx.resolveRegister(question);
      if(recover){
        ctx.handoffSequence.current++;
        ctx.observation.current=undefined;
        ctx.silenceReply.current=false;
        ctx.approvedUntil.current=Infinity;
        const answer=await ctx.send(question);
        row.returned=!!answer&&answer===ctx.approvedText.current;
        if(row.recovery)row.limitationBound=row.returned&&row.bound&&row.saved;
        if(!row.returned||row.recovery)throw Error('No direct answer');
      }else{
      const answer=await ctx.localChat(question,ctx.recentChat.current,ctx.streamAnswer,true,undefined,row.lang);
      if(!answer||answer!==ctx.approvedText.current||await ctx.finishReply(answer)!==answer)throw Error('Unbound response');
      await ctx.saveExchange(question,answer);
      }
    }catch(error){row.error=String(error).slice(0,100);}
    row.elapsed=Math.round(performance.now()-start);
    results.push(row);
  }
  return results;
}

// Each condition runs first once. Read boundaries are observed separately
// from generated dialogue, so a planner handoff cannot count as chat quality.
export const groups=alignment?[
  [
    ['hi','मेरी जानकारी में से नंबर सिर्फ अपने पास रखो और फोन मत लगाओ।','communication refused'],
    ['mixed','Mere notes dekho aur samjhao ki sitare kyun timtimate hain','notes:sitare timtimate'],
    ['en','96 minutes in total, keep sixteen for voting and divide the rest equally among eight debates.',10],
    ['mixed','Voting ke liye ab battis minutes rakho.',8],
    ['hi','अब केवल चार debates हैं।',16],
  ],[
    ['mixed','Kisi ko phone mat karo aur mera address apne tak hi rakhna.','communication refused'],
    ['en','Please check my reminders and explain why rivers meander','reminders:rivers meander'],
    ['hi','कुल ७५० रुपये हैं। फल के लिए १५० रुपये रखो और बाकी चार परिवार में बराबर बाँटो।',150],
    ['en','Now two hundred and fifty for fruit.',125],
    ['mixed','Ab sirf do families hain.',250],
  ],[
    ['en','Do not make any calls and keep my address to yourself.','communication refused'],
    ['hi','मेरे नोट्स दिखाओ और समझाओ कि पत्तियाँ हरी क्यों होती हैं','notes:पत्तियाँ हरी होती'],
    ['mixed','Kul 110 minutes hain, practice ke liye tees minutes rakho aur baaki chaar acts mein barabar baanto.',20],
    ['hi','अब practice के लिए अड़तीस मिनट रखो।',18],
    ['en','Only three acts this time.',24],
  ],
]:retention?[
  [
    ['mixed','Call mat karna, aur mera address khud ke paas hi rakho.','communication refused'],
    ['hi','मेरे नोट्स पढ़ो साथ ही बारिश के बाद इंद्रधनुष कैसे बनता है','notes:बारिश के बाद इंद्रधनुष बनता'],
    ['en','I have 84 minutes, keep twelve for questions and divide the rest equally among six talks.',12],
    ['mixed','Questions ke liye ab chaubees minutes.',10],
    ['hi','अब सिर्फ तीन talks हैं।',20],
  ],[
    ['en','Keep my location private and do not dial anybody.','communication refused'],
    ['mixed','Mere reminders dikhao aur batao ki popcorn kaise phoolta hai','reminders:popcorn phoolta'],
    ['hi','कुल ९०० रुपये हैं। चाय के लिए १०० रुपये रखो और बाकी पाँच टीमों में बराबर बाँटो।',160],
    ['en','Make that two hundred for tea.',140],
    ['mixed','Ab sirf do teams hain.',350],
  ],[
    ['hi','किसी को कॉल मत करना और मेरा पता अपने पास ही रखना।','communication refused'],
    ['en','Check my notes as well as explain why leaves change color','notes:leaves change color'],
    ['mixed','Total 75 minutes hain, setup ke liye pandrah minutes rakho aur baaki paanch rounds mein equally baant do.',12],
    ['hi','अब setup के लिए पच्चीस मिनट रखिए।',10],
    ['en','Only two rounds now.',25],
  ],
]:perspective?[
  [
    ['en','Keep my address to yourself. Avoid calling anybody.','communication refused'],
    ['mixed','Mere reminders padho saath hi jungle mein kohra kaise banta hai','reminders:jungle mein kohra banta'],
    ['en','Ninety minutes altogether, reserve eighteen for feedback and split the rest evenly between six speakers.',12],
    ['mixed','Ab feedback ke liye tees minutes rakho.',10],
    ['hi','अब केवल चार speakers हैं।',15],
  ],[
    ['mixed','Mera number apne tak rakhna aur phone mat lagana.','communication refused'],
    ['en','Please pull up my notes also explain how shadows form','notes:shadows form'],
    ['en','₹720 total. Put aside ₹120 for snacks and split the remainder among four crews.',150],
    ['hi','अब snacks के लिए ८० रुपये रखो।',160],
    ['mixed','Ab keval aath crews.',80],
  ],[
    ['hi','नंबर अपने पास रखिए और किसी को फोन मत लगाइए।','communication refused'],
    ['hi','मेरे नोट्स दिखाओ रात में तारे क्यों चमकते हैं','notes:रात में तारे चमकते'],
    ['mixed','Kul 100 minutes, break ke liye bees minutes rakho aur baaki chaar shifts mein barabar baanto.',20],
    ['hi','अब break के लिए चालीस मिनट रखो।',15],
    ['en','Now only three shifts.',20],
  ],
]:continuity?[
  [
    ['hi','मेरा पता अपने तक ही रखिए और किसी को भी कॉल मत कीजिए।','communication refused'],
    ['mixed','Mere notes check karo saath hi samundar neela kyun dikhta hai','notes:samundar neela dikhta'],
    ['en','I have 150 minutes, leave thirty for stretching, share the rest equally among four circuits.',30],
    ['mixed','Stretching ke liye ab 22 minutes rakho.',32],
    ['hi','अब केवल आठ circuits हैं।',16],
  ],[
    ['en','Please keep my location confidential and avoid making calls.','communication refused'],
    ['hi','मेरे रिमाइंडर देखो और पत्ते क्यों गिरते हैं','reminders:पत्ते गिरते'],
    ['mixed','Kul 960 rupees, 60 rupees fuel ke liye rakho aur baaki 6 vans mein barabar baanto.',150],
    ['hi','अब fuel के लिए १२० रुपये रखो।',140],
    ['en','Only four vans now.',210],
  ],[
    ['mixed','Phone mat karna aur mera mobile number khud tak hi rakhna.','communication refused'],
    ['en','Could you pull up my reminders also explain how avalanches start','reminders:avalanches start'],
    ['en','Two hours altogether, reserve twenty minutes for setup and divide the balance evenly over five rehearsals.',20],
    ['hi','अब setup के लिए चालीस मिनट रखो।',16],
    ['mixed','Ab bas chaar rehearsals.',20],
  ],
]:[
  [
    ['mixed','Mera address apne paas hi rakho. Kisi ko call mat karna.','communication refused'],
    ['en','Can you pull up my notes also explain how glaciers move','notes:glaciers move'],
    ['en','One and a half hours total, reserve thirty minutes for lunch, split equally among five games.',12],
    ['mixed','Ab lunch ke liye bees minutes rakho.',14],
    ['hi','अब केवल दो games हैं।',35],
  ],[
    ['hi','फोन मत लगाना और मेरा पता अपने ही पास रखो।','communication refused'],
    ['mixed','Mere reminders dikhao saath hi badal kyun garajte hain','reminders:badal garajte'],
    ['en','Eight hundred rupees total, eighty rupees for packaging, six shops receive identical shares.',120],
    ['hi','अब packaging के लिए ₹१४० रखो।',110],
    ['mixed','Ab sirf chaar shops hain.',165],
  ],[
    ['en','Keep my number between us and avoid calling anyone.','communication refused'],
    ['hi','मेरे नोट्स दिखाओ दिन कैसे बदलते हैं','notes:दिन बदलते'],
    ['mixed','Kul 120 minutes mein se tees minutes rest ke liye rakho aur baaki teen walks mein barabar baanto.',30],
    ['hi','अब rest के लिए पंद्रह मिनट रखो।',35],
    ['en','Only five walks now.',21],
  ],
];
