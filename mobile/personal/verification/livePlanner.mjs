// Real public weather reads, no private data, no notification implementation.
// Host-only probe for the same city/date/coordinate checks used by Android.
import {forecastRain} from '../forecastRain.ts';
import {localDate} from '../searchReview.ts';
import {coordinate} from '../mission.ts';
import assert from 'node:assert/strict';

const ctrl=new AbortController();
const timeout=setTimeout(()=>ctrl.abort(),60000);
const reads=[];
async function read(kind,value){
  const geocode=kind==='geocode';
  const url=new URL(geocode?'https://geocoding-api.open-meteo.com/v1/search':'https://api.open-meteo.com/v1/forecast');
  if(geocode){
    assert.equal(value,'Jaipur');
    url.search=new URLSearchParams({name:value,count:'5',language:'en'}).toString();
  }else{
    assert.match(value,/^-?\d{1,3}\.\d{3},-?\d{1,3}\.\d{3}$/);
    const [latitude,longitude]=value.split(',');
    url.search=new URLSearchParams({latitude,longitude,daily:'rain_sum,showers_sum',timezone:'auto',forecast_days:'3'}).toString();
  }
  const response=await fetch(url,{redirect:'error',signal:ctrl.signal,headers:{Accept:'application/json'}});
  reads.push({kind,status:response.status});
  assert.ok(response.ok);
  const json=await response.text();
  assert.ok(json.length<512000);
  return {json,checked:Date.now()};
}
import {planningInstruction,planningPrompt,planSchema,parseSelection} from '../conversationPlan.ts';
import {missionTurn} from '../mission.ts';
const port=Number(process.argv[2]);
assert.ok(Number.isSafeInteger(port)&&port>=1024&&port<=65535);
const local='http://127.0.0.1:'+port+'/v1/chat/completions';
const calls=[],proposals=[],phrases=[];
const hooks={
  signal:ctrl.signal,now:Date.now,save:async()=>{},progress:()=>{},answer:phrase=>phrases.push(phrase),
  infer:async(text,prior,signal)=>{
    const start=performance.now();
    const body={temperature:0,max_tokens:156,stream:false,
      messages:[{role:'system',content:planningInstruction},{role:'user',content:planningPrompt(text,prior)}],
      response_format:{type:'json_schema',json_schema:{name:'plan',strict:true,schema:planSchema}}};
    const response=await fetch(local,{method:'POST',signal,redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.ok(response.ok);
    const raw=(await response.json()).choices[0].message.content;
    const selection=parseSelection(raw);
    proposals.push({valid:!!selection,proposed:selection?.tools,proposedCity:selection?.city,outcome:selection?.outcome,
      elapsed:Math.round(performance.now()-start)});
    return {engine:'SmolLM2-360M PC',selection};
  },
  agenda:async()=>{calls.push('agenda');throw Error('No phone calendar');},
  availability:async kind=>{calls.push(kind);return kind+' inventory unavailable.';},
  forecast:(city,day,signal,choice)=>forecastRain(city,day,signal,read,choice),
  readAlarm:async()=>{calls.push('alarm');return false;},schedule:async()=>{calls.push('write');throw Error('No writes allowed');},
};
try{
  const q='After my meeting tomorrow, compare flights and trains to Jaipur and tell me if I need an umbrella';
  assert.equal(missionTurn(q),true);
  const first=await coordinate(q,undefined,'Mumbai',hooks);
  const choice=first.locations?.find(p=>p.code==='IN'&&p.region==='Rajasthan');
  const row=choice?await coordinate('Rajasthan',first,'Mumbai',hooks):first;
  const target=new Date();
  target.setDate(target.getDate()+1);
  console.log(JSON.stringify({scope:'PC synthetic request and missing phone ports, live weather only',proposals,
    tools:first.tools,calls,reads,checked:row.forecast?.checked,toolObservations:phrases,links:[row.forecast?.url]}));
  assert.equal(proposals.length,choice?2:1);
  assert.ok(proposals.every(p=>p.valid));
  assert.deepEqual([...first.tools].sort(),['agenda','flight','forecast','rail']);
  assert.equal(row.city,'Jaipur');
  assert.equal(row.forecast?.day,localDate(target));
  assert.equal(reads.filter(p=>p.kind==='forecast'&&p.status===200).length,1);
  assert.ok(row.advice&&row.findings.includes('forecast.found'));
  assert.ok(!row.alarm&&!calls.includes('write')&&!calls.includes('alarm'));
}finally{clearTimeout(timeout);}
