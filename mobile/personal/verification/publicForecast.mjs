// Real public weather reads, no private data, no notification implementation.
// Host-only probe for the same city/date/coordinate checks used by Android.
import {forecastRain} from '../forecastRain.ts';
import {localDate} from '../searchReview.ts';
import {coordinate} from '../mission.ts';
import assert from 'node:assert/strict';

const ctrl=new AbortController();
const timeout=setTimeout(()=>ctrl.abort(),22000);
const reads=[];
async function read(kind,value){
  const geocode=kind==='geocode';
  const url=new URL(geocode?'https://geocoding-api.open-meteo.com/v1/search':'https://api.open-meteo.com/v1/forecast');
  if(geocode){
    assert.equal(value,'New Delhi');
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
try{
  const tomorrow=new Date();
  tomorrow.setDate(tomorrow.getDate()+1);
  const block=async()=>{throw Error('Unexpected tool');};
  const hooks={
    signal:ctrl.signal,now:Date.now,save:async()=>{},progress:()=>{},infer:async()=>({engine:'host adapter probe'}),
    forecast:(city,date,signal,choice)=>forecastRain(city,date,signal,read,choice),
    schedule:block,readAlarm:block,agenda:block,availability:block,
  };
  const trip={id:Date.now().toString(36),version:1,city:'New Delhi',day:localDate(tomorrow),from:'Pune',language:'en',
    engine:'synthetic prior',tools:['agenda','rail','flight'],messages:[]};
  const question='Will I need an umbrella?';
  const first=await coordinate(question,trip,'',hooks);
  const row=first.waitingFor==='location'?await coordinate('India',first,'',hooks):first;
  console.log({scope:'host',reads,findings:row.findings,checked:row.forecast?.checked,url:row.forecast?.url});
  assert.equal(row.state,'ready');
  assert.equal(row.alarm,undefined);
  assert.ok(row.advice&&row.findings.includes('forecast.found'));
  assert.equal(reads.filter(r=>r.kind==='forecast').length,1);
  assert.equal(row.forecast.day,localDate(tomorrow));
  if(first.waitingFor==='location')assert.equal(row.location.code,'IN');
}finally{clearTimeout(timeout);}
