// Explicit opt-in workstation probe. No device API, speech, private input or stored pages.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {webTurn,discover,publicLink,pageComparison,staleWeb} from '../webResearch.ts';
if(process.argv[2]!=='--public-only')throw Error('Explicit public-only probe required');
const transport=fileURLToPath(new URL('./public_transport.py',import.meta.url));
const attempts=[];
const read=async(kind,value)=>{
  if(kind==='page'&&publicLink(value)?.url!==value)throw Error('Page policy');
  const response=await new Promise((resolve,reject)=>{
    const job=spawn('python',['-B',transport],{windowsHide:true,timeout:20000,stdio:['pipe','pipe','ignore']});
    let out='';
    job.stdin.end(JSON.stringify([kind,value]));
    job.stdout.on('data',data=>{out+=data;});
    job.on('error',reject);
    job.once('close',()=>{try{resolve(JSON.parse(out));}catch{reject(Error('No usable response'));}});
  });
  attempts.push({provider:kind==='page'?publicLink(value).site:kind,checked:response.checked,code:response.code});
  if(response.code)throw Object.assign(Error('Unavailable'),{code:response.code});
  return response;
};
const topics=['What is continental drift?','How does photosynthesis work?','Photosynthesis kya hai?','What is a sundial?'];
const topic=topics[Number(process.argv[3]??0)];
const turn=topic&&webTurn(topic);
if(turn?.kind!=='lookup')throw Error('No authorized public lookup');
const query=turn.query;
const first=await discover(query,read,new AbortController().signal);
const pair=pageComparison(first);
const output={context:'workstation only',attempts,status:first.status,sites:first.items.map(item=>item.site),
  boundPages:first.items.filter(item=>item.passage?.trim()&&publicLink(item.url)?.site===item.site&&
    attempts.some(a=>!a.code&&a.provider===item.site&&a.checked===item.checked)).length,relation:pair?.relation,
  speech:'unverified',android:'unverified'};
if(pair&&!staleWeb(first)){
  first.selected=first.items.indexOf(pair.second);
  first.focusUrl=pair.second.url;
  await new Promise(resolve=>setTimeout(resolve,3500));
  const followup=webTurn('Refresh sources',first);
  if(followup?.kind!=='lookup'||followup.query.terms!==query.terms)throw Error('Lost focus');
  const second=await discover(followup.query,read,new AbortController().signal,first);
  output.refreshStatus=second.status;
  const selected=second.items[second.selected];
  output.selected=pair.second.site;
  output.selectedRefresh=!staleWeb(second)&&selected?.url===first.focusUrl&&selected.checked>pair.second.checked;
}
console.log(JSON.stringify(output));
