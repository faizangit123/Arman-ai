// Explicit opt-in workstation probe. No device API, speech, private input or stored pages.
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {automaticQuery,corroborate,readEvidence,webTurn,discover,publicLink,pageComparison,staleWeb} from '../webResearch.ts';
if(process.argv[2]!=='--public-only')throw Error('Explicit public-only probe required');
const transport=fileURLToPath(new URL('./public_transport.py',import.meta.url));
const attempts=[];
const digest=value=>createHash('sha256').update(value).digest('hex');
const bound=(item,phase)=>!!item?.passage?.trim()&&publicLink(item.url)?.site===item.site&&
  attempts.some(a=>a.phase===phase&&!a.code&&a.provider===item.site&&a.urlHash===digest(item.url)&&
    a.checked===item.checked&&a.lines>0);
const reader=phase=>async(kind,value)=>{
  const started=performance.now();
  if(kind==='page'&&publicLink(value)?.url!==value)throw Error('Page policy');
  const response=await new Promise((resolve,reject)=>{
    const job=spawn('python',['-B',transport],{windowsHide:true,timeout:20000,stdio:['pipe','pipe','ignore']});
    let out='';
    job.stdin.end(JSON.stringify([kind,value]));
    job.stdout.on('data',data=>{out+=data;});
    job.on('error',reject);
    job.once('close',()=>{try{resolve(JSON.parse(out));}catch{reject(Error('No usable response'));}});
  });
  // Reuse an already-permitted response in memory. A looser diagnostic
  // is never passed to discover(), published or counted as a bound page.
  let scope,proof;
  if(automatic&&kind==='page'&&response.lines?.length){
    const link=publicLink(value);
    const read=async()=>response;
    const exact=await readEvidence(link,query,read);
    const loose=!exact&&(query.definition||query.mechanism)&&
      await readEvidence(link,{terms:query.terms,mixed:query.mixed},read);
    if(exact&&query.definition){
      const {referencePublisher}=await import('../intelligence/publicEvidence.ts');
      const single=corroborate({query,selected:0,status:[],items:[exact]});
      const stripped=exact.passage.replace(/\s*\([^()]+\)/g,'');
      proof={reference:referencePublisher(link.site,link.url)??false,single:single.state,
        bound:!!exact.heading,qualified:/[;?]|\b(?:only|except|before|after|might|could|currently|once)\b/i.test(exact.passage),
        count:/\d/.test(exact.passage),nounFirst:stripped.toLowerCase().replace(/^(?:an?|the) /,'').startsWith(query.terms+' '),
        copula:/\b(?:is|are|means|refers? to)\b/i.test(stripped),length:exact.passage.length};
    }
    scope=exact?'eligible':loose?'missing requested relation':'insufficient topic or safe passage';
  }
  attempts.push({phase,scope,proof,provider:kind==='page'?publicLink(value).site:kind,
    ...(kind==='page'?{urlHash:digest(value),lines:response.lines?.length}:{terms:value}),
    elapsedMs:Math.round(performance.now()-started),checked:response.checked,code:response.code});
  if(response.code)throw Object.assign(Error('Unavailable'),{code:response.code});
  return response;
};
const topics=['What is continental drift?','How does photosynthesis work?','Photosynthesis kya hai?','What is a sundial?','What is geothermal energy?','Solar eclipse kya hai?','What is wind energy?','What is origami?','What is a glacier?','What is a rainbow?','What is a microscope?','Tsunami kya hai?','What is a seismometer?','What is a coral reef?','What is an ecosystem?','What is a telescope?','What is a geyser?','What is a peninsula?','What is a black hole?','What is a galaxy?','What is a tide?','What is an earthquake?','What is a volcano?','What is plate tectonics?','What is a comet?','What is an asteroid?','What is an exoplanet?','What is a meteor?'];
const topic=topics[Number(process.argv[3]??0)];
const turn=topic&&webTurn(topic);
if(turn?.kind!=='lookup')throw Error('No authorized public lookup');
const automatic=process.argv[4]==='--automatic';
const query=automatic?automaticQuery(topic):turn.query;
if(!query||!query.terms||automatic&&query.terms===topic)throw Error('No scoped search terms');
const first=await discover(query,reader('first'),new AbortController().signal);
const pair=pageComparison(first);
const output={context:'workstation only',attempts,status:first.status,sites:first.items.map(item=>item.site),
  boundPages:first.items.filter(item=>bound(item,'first')).length,
  relation:pair&&bound(pair.first,'first')&&bound(pair.second,'first')&&!staleWeb(first)?pair.relation:undefined,
  speech:'unverified',android:'unverified'};
if(automatic){
  const evidence=corroborate(first);
  output.verification=evidence.state;
  // No page text leaves the process. Track exactly which step failed.
  const {conceptWords,referencePublisher,effect}=await import('../intelligence/publicEvidence.ts');
  const topic=conceptWords(query.terms);
  output.scope=first.items.map(item=>{
    const tokens=conceptWords(item.passage).filter(t=>!topic.includes(t));
    return {host:item.site,reference:!!referencePublisher(item.site,item.url),heading:!!item.heading,
      definingVerb:/\b(is|are|means|refers to|consists of)\b/i.test(item.passage),
      number:/\d/.test(item.passage),direction:effect(item.passage),
      shared:first.items.filter(b=>b!==item).map(b=>tokens.filter(t=>conceptWords(b.passage).includes(t)).length)};
  });
  output.queryClass=query.verification;
  if('first' in evidence&&!bound(evidence.first,'first')||
     'second' in evidence&&!bound(evidence.second,'first'))
    throw Error('Unbound pages');
}
if(!automatic&&output.relation&&pair){
  first.selected=first.items.indexOf(pair.second);
  first.focusUrl=pair.second.url;
  await new Promise(resolve=>setTimeout(resolve,3500));
  const followup=webTurn('Refresh sources',first);
  if(followup?.kind!=='lookup'||followup.query.terms!==query.terms)throw Error('Lost focus');
  const second=await discover(followup.query,reader('refresh'),new AbortController().signal,first);
  output.refreshStatus=second.status;
  const selected=second.items[second.selected];
  output.selected=pair.second.site;
  output.selectedRefresh=!staleWeb(second)&&selected?.url===first.focusUrl&&
    selected.checked>pair.second.checked&&bound(selected,'refresh');
}
if(process.argv[5]==='--sample-local'){
  const port=Number(process.argv[6]);
  if(!automatic||process.env.ARMAN_SCOPED_DIALOGUE!=='1'||process.env.OLLAMA_NO_CLOUD!=='1'||
     process.env.ARMAN_CANDIDATE!=='four'||!Number.isInteger(port)||port<1||port>65535)
    throw Error('Isolated local scope required');
  const {readFileSync}=await import('node:fs');
  const {runInNewContext}=await import('node:vm');
  const {default:ts}=await import('typescript');
  const {checkedReply,replyPrompt}=await import('../semanticReply.ts');
  const tree=ts.createSourceFile('App.tsx',readFileSync(new URL('../App.tsx',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
  const app={pageComparison,corroborate,staleWeb,event:{current:{}},additional:{current:[]},observed:d=>d};
  function visit(node){
    if(ts.isFunctionDeclaration(node)&&node.name?.text==='cite')
      runInNewContext(ts.transpileModule(node.getText(tree),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,app);
    else ts.forEachChild(node,visit);
  }
  visit(tree);
  const fact=app.cite(first);
  output.verifiedDraft=[];
  if(fact?.kind==='source')for(const language of ['mixed','en']){
    for(const repair of [false,true]){
      const start=performance.now();
      const result=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(40000),
        headers:{'content-type':'application/json'},body:JSON.stringify({
          model:'four',temperature:0,max_tokens:100,stream:false,messages:replyPrompt(fact,language,repair)})});
      const response=await result.json();
      if(!result.ok||response.model!=='four')throw Error('Unmatched local generation');
      const draft=response.choices[0],text=draft.message.content.trim();
      const accepted=draft.finish_reason==='stop'&&!!checkedReply(fact,text,Date.now(),language);
      output.verifiedDraft.push({language,repair,accepted,ms:Math.round(performance.now()-start),
        sample:text.length<=240&&!/https?:|@|\p{N}{5}/u.test(text)?text:undefined});
      if(accepted)break;
    }
  }
}
console.log(JSON.stringify(output));
