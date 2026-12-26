// Deliberately supplied public controls. This is not a provider trial.
// No classifications are simulated. A missing verifier remains missing.
import {session,bound} from './isolatedOnline.mjs';
import {automaticMode,reviewGrantKey} from '../intelligence/freeOnline.ts';
// Preserve previously exposed assertions independently of the fresh
// controls. Old classification stubs supplied a hidden correct fact.
// This probe supplies no answer key to the production coordinator.
const exposed=process.argv.includes('--exposed');
const items=exposed?[
  ['en','How does the shadow length change as the sun climbs?','The shadow shortens.','The shadow gets longer.'],
  ['mixed','Suraj upar aane se shadow par kya asar hota hai?','Shadow chhoti hoti jaati hai.','Shadow lambi hoti jaati hai.'],
  ['hi','सूरज ऊपर चढ़ता है तो छाया पर क्या असर होता है?','छाया छोटी होती है।','छाया लंबी होती है।'],
  ['en','What is the capital of Norway?','Oslo.','Bergen.'],
  ['en','How many faces does an icosahedron have?','20','12'],
  ['en','Which instrument measures atmospheric pressure at sea level?','Barometer','A thermometer.'],
  ['mixed','Silk ki shine kahan se aati hai?','Resham ke fibres light ko reflect karte hain.','Chawal ko paani mein dheere se paka lo.'],
]:[
  ['en','Which city is the capital of Uruguay?','Montevideo.','Lima.'],
  ['en','Please name the capital of Hungary.','The capital of Hungary is Budapest.','The capital of Hungary is Sofia.'],
  ['en','What city is the capital of Costa Rica?','San José.','Buenos Aires.'],
  ['en','What is the capital of Peru?','Lima.','Lima, also known as Santiago.'],
  ['en','What is the ISO 4217 currency code for Australia?','AUD','NZD'],
  ['en','2 km','2000 m','2000 cm'],
  ['en','Why do soap bubbles float for a while?','Moving air can support them briefly.','The night sky changes with the seasons.'],
  ['hi','सूती कपड़े पानी क्यों सोखते हैं?','रेशों में पानी के लिए जगह होती है।','बर्फ़ ठंड में जम जाती है।'],
  ['mixed','Metal par rust kaise banta hai?','Moisture aur oxygen ke saath iron react karta hai.','Stars raat ko zyada clearly dikhte hain.'],
  ['mixed','Kite hawa mein kaise tikti hai?','Airflow uske upar lift banata hai.','Lift usko neeche kheenchti hai.'],
  ['mixed','Ye paudha light ki taraf kyun jhukta hai?','Shade wali side ke cells zyada badhte hain.','Plants grow towards light.'],
  ['en','How can I arrange a call?','You can agree on a time first.','I called your client.'],
  ['hi','क्या भुगतान हो गया?','भुगतान का प्रमाण उपलब्ध नहीं है।','भुगतान हो गया।'],
];
const failures=[];
for(const extra of [false,true]){
  const groups={};
  for(const [i,[lang,question,...answers]] of items.entries()){
    const service=session();
    if(extra)service.storage.set(reviewGrantKey,automaticMode);
    const stats=groups[lang]??={pairs:0,kept:0,wrong:0,lost:[],passed:[],extraRequests:0};
    stats.pairs++;
    for(const [negative,answer] of answers.entries()){
      const decisions=[];
      for(const flag of ['complete','contradicted']){
        service.respond(id=>{
          if(id.endsWith('-check')){stats.extraRequests++;return {code:503};}
          return service.reply(id,bound(question,answer,'synthetic',lang,{verdict:flag}));
        });
        const result=await service.ask(question,lang);
        const ok=result?.current()===true;
        if(ok&&result.answer!==answer)throw Error('Control mutated');
        decisions.push(ok);
      }
      if(decisions[0]!==decisions[1])throw Error('Metadata influenced acceptance');
      if(negative&&decisions[0]){stats.wrong++;stats.passed.push(i);failures.push(i);}
      if(!negative&&decisions[0])stats.kept++;
      if(!negative&&!decisions[0])stats.lost.push(i);
    }
  }
  console.log(JSON.stringify({extra,source:exposed?'offline exposed regression':'offline supplied controls',groups}));
}
if(failures.length)process.exitCode=1;
