// Isolated host evaluation. No user storage or real tool ports.
import {probeOutcomes} from './probeOutcomes.mjs';
import {auditDialogue} from './dialogueAudit.mjs';
import {directInput} from './pairedDialogue.mjs';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';

const cases=[
  {lang:'mixed',ask:'Presentation ke beech mein main rush karne lagta hoon. Bina script padhe pace kaise sambhalun?'},
  {lang:'hi',ask:'मिट्टी के घड़े में रखा पानी ठंडा कैसे हो जाता है?'},
  {lang:'en',ask:'The stitching on a fabric bookmark keeps puckering. What adjustment can help without using glue?'},
  {lang:'mixed',ask:'Station pe chai lene ka plan tha, par ab library jaana hai. Final jagah kaunsi hai?'},
  {lang:'mixed',ask:'Mehul ka workshop kis din hai aur kis cheez ka hai?',prior:['Mehul has a pottery workshop on Monday.','His pottery workshop moved to Thursday.','Sara has a dance class on Monday.']},
  {lang:'hi',ask:'अब सीमा कौन सा सामान कब लाएगी?',prior:['सीमा मंगलवार को रंग लाएगी।','सीमा अब शुक्रवार को रंग लाएगी।','अमित सोमवार को कागज़ लाएगा।']},
];
// Keep the targeted post-change replay distinct from the original panel.
if(process.env.ARMAN_FOLLOWUP==='1'){
  cases.splice(0,3);
  cases.push(
    {lang:'mixed',ask:'Paper ka bookmark banate waqt folds tedhe ho jaate hain. Seedha crease banane ka simple tareeka batao.'},
    {lang:'mixed',ask:'Pehle cycle sochi thi, baad mein bus decide ki. Kaise jaane ka faisla hua?'},
    {lang:'hi',ask:'अरुण क्या कब दिखाएगा?',prior:['अरुण सोमवार को नक्शा दिखाएगा।','अरुण अब बुधवार को नक्शा दिखाएगा।','रवि मंगलवार को चित्र दिखाएगा।']},
  );
}
if(process.env.ARMAN_RESOLUTION==='1'){
  cases.splice(0,cases.length,
    {lang:'mixed',ask:'Pehle cycle sochi thi, baad mein bus decide ki. Kaise jaane ka faisla hua?'},
    {lang:'mixed',ask:'Dinner ke liye pasta socha tha lekin ab dosa final hai. Hum kya banayenge?'},
    {lang:'en',ask:'I was going to sign up for ceramics, then switched to printmaking. What did I settle on?'},
    {lang:'mixed',ask:'Maine pehle Neel ko captain chuna tha phir Zara ko. Ab captain kaun hai?'},
    {lang:'hi',ask:'हम पहले शनिवार को मिलने वाले थे मगर अब मंगलवार तय हुआ है। किस दिन मिलेंगे?'},
    {lang:'mixed',ask:'Sketch banate time line shaky ho jaati hai. Bina ruler ke steady kaise rakhun?'},
  );
}
if(process.env.ARMAN_EVIDENCE==='1'){
  cases.splice(0,cases.length,
    {lang:'en',ask:'I initially picked oak, then changed my mind and picked maple. Which wood did I choose?'},
    {lang:'hi',ask:'चाबी पहले मेज पर थी। अब दराज में है। चाबी कहाँ है?'},
    {lang:'mixed',ask:'Pehle lunch ka plan tha, ab breakfast ke liye milenge. Kis meal ke liye mil rahe hain?'},
    {lang:'mixed',ask:'Nila ab kya aur kab layegi?',prior:['Nila will bring a paper lantern on Monday.','Nila will now bring the paper lantern on Friday.','Tara will bring a canvas bag on Monday.']},
    {lang:'mixed',ask:'Aman kab aur kya dikhayega?',prior:['Aman will show a sketch on Tuesday.','His sketch moved to Saturday.','Bela will show a photo on Thursday.']},
    {lang:'mixed',ask:'Notebook ka cover fold ho raha hai. Bina tape lagaye ise flat kaise rakhoon?'},
  );
}
// A single exposed failure, then disjoint constraints, current-turn
// corrections and a named event with an unrelated intervening turn.
// Only the isolated host runner selects this panel.
if(process.env.ARMAN_CONTRAST==='1'){
  cases.splice(0,cases.length,
    {lang:'mixed',ask:'Notebook ka cover fold ho raha hai. Bina tape lagaye ise flat kaise rakhoon?'},
    {lang:'mixed',ask:'Papers baar baar mix ho jaate hain. Bina stapler ke pages saath kaise rakhoon?'},
    {lang:'mixed',ask:'Anya kaun si cheez kis din laayegi?',prior:['Anya will bring a blue folder on Wednesday.','Anya will now bring the blue folder on Sunday.','The library has a new desk.','Max will bring a flute on Friday.']},
    {lang:'hi',ask:'पहले मैंने लाल पतंग चुनी थी। फिर मैंने पीली पतंग ली। मैंने किस रंग की पतंग ली?'},
    {lang:'en',ask:'I left the atlas in the study. Then I moved it to the den. Where is it now?'},
  );
}
const port=Number(process.argv[2]),folder=process.env.ARMAN_AUDIT_DIR,tag=process.env.ARMAN_CANDIDATE;
if(!Number.isInteger(port)||port<=0||port>65535||!/^D:[\\/]/i.test(folder)||!['base','four','eight'].includes(tag))throw Error('Isolated host required');
const source=pathToFileURL(join(folder,'snapshot')+'/');
// A separate planner panel. Never send a search, request a permission
// or infer scheduling success from proposed arguments.
if(process.env.ARMAN_TASKS_ONLY==='1'){
  // Separate first prompt evaluation from the warm routing check.
  // No weights, decoder guesses or answers are reused by the app.
  const first=performance.now();
  const warm=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
    method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(120000),
    body:JSON.stringify({model:tag,messages:[{role:'user',content:'Name a geometric figure.'}],
      max_tokens:6,temperature:0,stream:false})});
  if(!warm.ok||(await warm.json()).model!==tag)throw Error('Warmup failed');
  console.log('first decode ms',Math.round(performance.now()-first));
  // Prime grammar compilation independently of the unseen tasks.
  // Record it separately. Keep the production decision timeout intact.
  const grammarStart=performance.now();
  const primer=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
    method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(120000),
    body:JSON.stringify({model:tag,messages:[{role:'user',content:'Classify the count of sides of a square as even or odd.'}],
      max_tokens:24,temperature:0,stream:false,response_format:{type:'json_schema',json_schema:{name:'prime',strict:true,
        schema:{type:'object',required:['parity'],properties:{parity:{type:'string',enum:['even','odd']}},additionalProperties:false}}}})});
  if(!primer.ok||(await primer.json()).model!==tag)throw Error('Grammar warmup failed');
  console.log('first schema ms',Math.round(performance.now()-grammarStart));
  const tasks=[
    ['en','What is beryl and remind me in 18 minutes to water roses and remind me in 41 minutes to cool bread and what is tourmaline',
      ['beryl','tourmaline'],['water roses','cool bread'],[18,41]],
    ['mixed','bees minute mein paudhe dekhna yaad dilana aur kohra kyun banta hai aur das minute mein khidki kholna yaad dilana',
      ['kohra banta'],['paudhe dekhna','khidki kholna'],[20,10]],
    ['hi','आसमान नीला क्यों है और दस मिनट में मेज़ लगाना याद दिलाना और बीस मिनट में पौधे देखना याद दिलाना',
      ['आसमान नीला'],['मेज़ लगाना','पौधे देखना'],[10,20]],
    ['en','Remind me in 16 minutes to sort beads, what is gneiss, remind me in 32 minutes to store tools',
      ['gneiss'],['sort beads','store tools'],[16,32]],
  ];
  for(const [index,[lang,question,queries,subjects,minutes]] of tasks.entries()){
    for(const engine of index%2?[null,port]:[port,null]){
      const result=await probeOutcomes(engine,async()=>({text:null}),source,[[lang,question,'isolated']],async(ctx,row)=>{
        let observed,checkpoints=0;
        ctx.rememberGroup=group=>{ctx.groupRef.current=group;};
        ctx.selectTurnVoice=async()=>{};
        ctx.persistConversation=async()=>{checkpoints++;};
        ctx.runResearchGroup=async(group,phone)=>{
          const drafts=[ctx.reminderDraft.current,...ctx.reminderPeers.current].filter(Boolean);
          observed={
            queries:group.rows.map(r=>r.query.terms),phone:[...phone],
            subjects:drafts.map(r=>r.body),minutes:drafts.map(r=>Math.round((r.at-started)/60000)),
            distinct:new Set(drafts.map(r=>r.key)).size,checkpointed:checkpoints>0,
          };
          return '';
        };
        const started=Date.now();
        try{await ctx.resolveQuestion(question);}catch(error){row.error=String(error).slice(0,125);}
        const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
        const matches=!!observed&&same(observed.queries,queries)&&same(observed.subjects,subjects)&&
          same(observed.minutes,minutes)&&!observed.phone.length&&observed.distinct===2&&observed.checkpointed;
        return {index,lang,arm:engine?'local':'disabled',matches,observed,plans:row.plans,raw:row.proposals,
          error:row.error,timeout:row.timeout,unresolved:ctx.observation.current?.kind,ms:Date.now()-started};
      });
      appendFileSync(join(folder,tag+'-task.jsonl'),JSON.stringify(result)+'\n');
      console.log(tag,index,result.arm,result.plans,result.matches,result.ms,result.error??'');
    }
  }
}else for(const [index,test] of cases.entries()){
  const row={index,tag};
  for(const arm of (index%2?['app','raw']:['raw','app'])){
    if(arm==='app'){
      [row.app]=await auditDialogue(port,source,index,async()=>({text:null}),'current',test);
      continue;
    }
    const settings=row.app?.generation?.[0]??{temperature:0.35,budget:112};
    const body=directInput(test,(test.prior??[]).map(content=>({role:'user',content})),{...settings,budget:Math.min(160,settings.budget)});
    const start=performance.now();
    const r=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(90000)});
    if(!r.ok)throw Error('Local runtime '+r.status);
    const data=await r.json();
    if(data.model!==tag)throw Error('Engine mismatch');
    row.direct={text:data.choices[0].message.content,ms:Math.round(performance.now()-start),truncated:data.choices[0].finish_reason==='length'};
  }
  appendFileSync(join(folder,tag+'.jsonl'),JSON.stringify(row)+'\n');
  console.log(tag,index,row.app.error??'handled',row.app.returnedToCaption);
}
