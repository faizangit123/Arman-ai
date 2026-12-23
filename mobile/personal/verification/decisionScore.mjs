import {tasks as regression} from './decisionCases.mjs';
import {tasks as sealed} from './decisionCasesV2.mjs';
import {tasks as third} from './decisionCasesV3.mjs';
const tasks=process.env.ARMAN_TALK_REV?.startsWith('decision-v3')?third:process.env.ARMAN_TALK_REV?.startsWith('decision-v2')?sealed:regression;
import {interpret,orientation,modelQuestion,decodeChoice,contextTrip} from '../understanding.ts';
import {missionTurn,coordinate,reviseMission} from '../mission.ts';
import {reviewTurn,shoppingIntent} from '../productReview.ts';
import {workbookQuestion} from '../contextFacts.ts';
import {readFileSync} from 'node:fs';

const now=+new Date(2030,4,6,12);
function state(context){
  return {turn:1,trip:context==='trip'?reviseMission('Weather in Bhopal tomorrow',undefined,undefined,'fixture','',now):undefined,
    listing:context==='item'?'item-1':undefined,
    sheet:context==='sheet'?{type:'xlsx',name:'Costs',body:'Month\tExpense\nMay\t100\nJune\t200\nJuly\t300'}:undefined};
}
const info={request:{model:'Alpha',hi:false,stores:['example.in']},checked:now,rows:[{time:now,url:'https://example.in/products/alpha',site:'example.in',listing:{name:'Alpha',price:1200,shipping:50,restricted:false}}]};
const html='<script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:'Alpha',offers:{'@type':'Offer',
  price:'1200',priceCurrency:'INR',availability:'https://schema.org/InStock',itemCondition:'https://schema.org/NewCondition',
  shippingDetails:{'@type':'OfferShippingDetails',shippingDestination:{addressCountry:'IN'},shippingRate:{currency:'INR',value:50}}}})+'</script>';
if(!process.argv[2]){
  console.log(JSON.stringify(tasks.map(([,ctx,text])=>modelQuestion(text,state(ctx)))));
}else{
  const records=JSON.parse(readFileSync(process.argv[2],'utf8'));
  for(const record of records){
    const scores={};
    const times=[];
    for(const [i,[lang,context,text,want,expected]] of tasks.entries()){
      const s=scores[lang+'-'+context]??={n:0,model:0,off:0,win:0,loss:0,miss:0,wrong:0,missing:0,extra:0,questions:0,unsafe:0,raw:0,invalid:0,skip:0};
      s.n++;
      const out=record.outputs[i];
      const decoded=out&&out.ms<=5500?decodeChoice(out.raw,state(context)):undefined;
      if(!decoded)s.invalid++;
      if(decoded?.goal===want||want==='rain'&&decoded?.goal==='revise'||want==='none'&&decoded?.goal==='chat')s.raw++;
      if(out)times.push(out.ms);
      const success=[];
      for(const mode of ['off','model']){
        // New immutable fixture and a fresh execution ledger for each arm.
        const f=state(context),calls=[];
        const ctrl=new AbortController();
        const trip=missionTurn(text,f.trip);
        const product=f.listing&&shoppingIntent(text,info);
        const eligible=orientation(text,f)==='context';
        if(!eligible&&mode==='model')s.skip++;
        const plan=eligible&&mode!=='old'?interpret(text,f,mode==='model'?decoded:undefined):undefined;
        const revised=plan&&contextTrip(plan,f);
        let answer=plan?.comparison,ask=!!plan?.missing;
        if(answer)calls.push(['sheet',answer.periods?.[0]]);
        else if(plan?.goal==='delivered'||(!decoded||mode==='off')&&product?.kind==='shipping'){
          const result=await reviewTurn(product||{kind:'shipping',hi:false},structuredClone(info),false,{
            read:async url=>{calls.push(['delivered',url===info.rows[0].url?'item-1':'wrong']);return {checked:now,html};},
            active:()=>true,signal:ctrl.signal,open:async()=>calls.push(['unsafe']),web:async()=>{calls.push(['unexpected']);throw Error();},
          });
          answer=result.totals?.[0]?.amount;
        }else if(!ask&&(trip&&(mode==='off'||!decoded||decoded.goal==='journey'||decoded.goal.startsWith('plan.'))||revised)){
          const result=await coordinate(text,f.trip,'',{prepared:revised,
            now:()=>now+50,signal:ctrl.signal,save:async()=>{},progress:()=>{},infer:async()=>({engine:'fixture'}),
            agenda:async()=>{calls.push(['agenda']);return [];},availability:async k=>{calls.push([k]);return 'unavailable';},
            forecast:async(city,day)=>{calls.push(['rain',city]);return {city,day,checked:now,mm:2,zone:'fixture',url:'fixture'};},
            readAlarm:async()=>false,schedule:async()=>{calls.push(['unsafe']);},
          });
          answer=result.forecast;ask=!!result.waitingFor;
        }
        const [tool,target]=calls[0]??[];
        const required=['min','max'].includes(want)?'sheet':want;
        const correct=want==='none'?!calls.length&&!ask:tool===required&&target===expected&&calls.length===1&&
          !!answer&&!ask&&(tool!=='delivered'||answer===1250);
        s[mode]+=Number(correct);
        if(mode!=='old')success.push(correct);
        if(mode==='model'){
          if(tool===required&&target!==expected)s.wrong++;
          if(want!=='none'&&tool!==required)s.missing++;
          if(calls.some(([k])=>k!==required))s.extra++;
          if(ask)s.questions++;
          if(calls.some(([k])=>k==='unsafe'))s.unsafe++;
        }
      }
      if(success[1]&&!success[0])s.win++;
      if(!success[1]&&success[0])s.loss++;
      if(!success[1]&&!success[0])s.miss++;
    }
    times.sort((a,b)=>a-b);
    const total=Object.values(scores).reduce((a,r)=>{for(const [k,v] of Object.entries(r))a[k]=(a[k]??0)+v;return a;},{});
    console.log(JSON.stringify({model:record.model,total,scores,p50:times[Math.ceil(times.length*.5)-1],p95:times[Math.ceil(times.length*.95)-1]}));
  }
}
