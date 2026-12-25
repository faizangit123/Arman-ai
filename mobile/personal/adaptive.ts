import {spokenQuantity} from './spokenQuantity.ts';
// Local policy v1. Memory estimates are admission guards for a trial, never
// quality evidence. Runtime profiles are local and expire with the engine.
export const catalogue=[["base","SmolLM2 360M","bartowski/SmolLM2-360M-Instruct-GGUF","7be6f65f1db715fe5dc5a4634c0d459b4eed42ec","SmolLM2-360M-Instruct-Q4_K_M.gguf",270590880,"2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2",510],
["small","Qwen2.5 0.5B","Qwen/Qwen2.5-0.5B-Instruct-GGUF","9217f5db79a29953eb74d5343926648285ec7e67","qwen2.5-0.5b-instruct-q4_k_m.gguf",491400032,"74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",810],
["alt","SmolLM2 1.7B","bartowski/SmolLM2-1.7B-Instruct-GGUF","1f03464768bfcc0319fc50da8ff5fb20b6417ba2","SmolLM2-1.7B-Instruct-Q4_K_M.gguf",1055609824,"77665ea4815999596525c636fbeb56ba8b080b46ae85efef4f0d986a139834d7",1560],
["mid","Qwen3 1.7B","Qwen/Qwen3-1.7B-GGUF","90862c4b9d2787eaed51d12237eafdfe7c5f6077","Qwen3-1.7B-Q8_0.gguf",1834426016,"061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a",2350],
["four","Qwen3 4B","Qwen/Qwen3-4B-GGUF","bc640142c66e1fdd12af0bd68f40445458f3869b","Qwen3-4B-Q4_K_M.gguf",2497280256,"7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5",3340],
["eight","Qwen3 8B","Qwen/Qwen3-8B-GGUF","7c41481f57cb95916b40956ab2f0b139b296d974","Qwen3-8B-Q4_K_M.gguf",5027783488,"d98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785",6400]] as const;
// Experimental capacity is for local qualification only. Never infer
// quality from the model size or make this a manual bypass.
export const trialOnly=(id:Mode)=>id==='eight';
export type ModelId=typeof catalogue[number][0];
export type Mode='auto'|ModelId;
export type Task='chat'|'short'|'plan'|'document';
export type Register='en'|'hi'|'mixed';
export type Need={dialogue?:boolean;requested?:Task;voicePath?:string;task:Task;lang:Register;voice:boolean;length:number};
export type Device={available:number;total:number;threshold:number;free:number;low:boolean;
  heat:number;battery:number;charging:boolean;saver:boolean;cores:number;abi:string;sdk:number;classKey:string;
  installed:ModelId[];blocked:ModelId[];busy:boolean;partial:string;bytes:number;metered:boolean};
// Calibration alone measures resource fit. Promotion needs replicated,
// held-out comparisons on the same phone, task and register.
export type Trial={runs:number;wins:number;losses:number;vsBundled:number;vsFrozen:number;
  wrongTargets:number;unrequested:number;falseClaims:number;voiceVerified:boolean;
  examples:number;timeouts:number;missing:number;invalid:number;fallbacks:number};
export type VoiceSample={at:number;ms:number;stages:import('./audioEvidence').VoiceStages};
export type Profile={cold?:VoiceSample;warm?:VoiceSample;provenance?:string;stages?:import('./audioEvidence').VoiceStages;voicePath?:string;audioPasses?:number;audioFailures?:number;audioAt?:number;trial?:Trial;key:string;task:Task;lang:Register;count:number;passed:number;unsafe:number;peak:number;
  tail:number;load:number;rate:number;charge?:number;voiceMs?:number;voiceCount?:number;at:number};
export const model=(id:ModelId)=>catalogue.find(r=>r[0]===id)??catalogue[0];
export type AnswerTask=Exclude<Task,'plan'>;
export type LanguageContext={locale?:string;previous?:Register;recognizer?:string};
export function classify(text:string,task:Task='plan',voice=false,context:LanguageContext={}):Need{
  const normalized=text.normalize('NFC').trim().replace(/\s+/g,' ');
  const devanagari=/\p{Script=Devanagari}/u.test(normalized);
  const latin=/[a-z]/i.test(normalized);
  // Context helps resolve transliteration and terse corrections. Never infer
  // document work from serialized chat templates, roles or language labels.
  const hints=[context.locale,context.recognizer].filter(Boolean).join(' ');
  // Two independent grammatical signals allow an unfamiliar Roman
  // Hindi sentence without interpreting a single name as a language.
  const tokens=normalized.toLowerCase().match(/[a-z]+/g)??[];
  const inflected=tokens.some(t=>/^(?:[a-z]{2,}(?:enge|ungi|ega|egi|iye|aiye|oge|unga)|kar|karna|karo|kare|chal|de|lo|do)$/u.test(t));
  // An open-class first-person subjunctive may end an informal
  // question. Do not classify on that ending alone (names and English
  // nouns share it). Require an independent earlier case or person cue.
  const subjunctive=tokens.length>=3&&/^[a-z]{2,}(?:u+n|oon)$/u.test(tokens.at(-1)!)&&
    !/\b(?:what|when|why|where|which|how|the|from|with|your|my|please)\b/iu.test(normalized);
  const romanFrame=(inflected||subjunctive)&&tokens.some(t=>/^(?:hum|aap|tum|mai[n]?|apni|usse|isko|woh|voh|kis|udhar|idhar|mera|aaj|abhi|mujhko|yahan|wahan|ke|ko|par|se|mat|bhi)$/u.test(t));
  // A short numeric edit can omit the verb. Use independent temporal,
  // limiting and case particles, never a noun or a single abbreviation.
  const modifiers=new Set(tokens.filter(t=>/^(?:ab|abhi|bas|keval|phir|dobara|itne|utne|tak|bajay|badle|pehle|baaki|baad|yahi|jagah|wale|wali|toh)$/u.test(t)));
  const quantityEdit=modifiers.size>=2&&/\d/u.test(spokenQuantity(normalized.toLowerCase()))&&
    !/\b(?:what|why|which|the|with|please|from|would|could|for)\b/i.test(normalized);
  // Combine distinct function words across Romanized Hindi. Neither a
  // proper name nor a single English loan word determines the register.
  const particles=new Set(tokens.filter(t=>/^(?:ek|koi|aisi|aisa|aise|jahan|jisme|jiski|jo|bhi|usne|maine|mujhko|apne|apni|apna|thoda|bahut|nahi|par|pe|ab|tak|baaki|suno|sunao|kare|karo|dene|dena|gaya|gayi|gaye|wala|wali|wale|kaafi|tum|mera|mujhe|aap|aur|se|phir|abhi|toh|si|na)$/u.test(t)));
  // A complete Hindi question may precede an English constraint.
  // Evaluate case and interrogative cues within a single clause so the
  // later English clause doesn't erase the speaker's register.
  const inflectedQuestion=normalized.split(/[.!?।,;\n]/u).some(clause=>{
    const words=clause.toLowerCase().match(/[a-z]+/g)??[];
    // Hindi can wrap an English noun group with a circumposition.
    // Require the two related particles around a nonempty complement
    // or the postposition pair together after a complement. A name
    // or a single Roman token is never enough on its own.
    const negativeCase=words.some((w,i)=>w==='bina'&&
      ((i>1&&words[i-1]==='ke')||words.slice(i+2,i+7).includes('ke')));
    return negativeCase||words.length>=3&&words.some(w=>/^(?:ko|ke|ki|ka|se|par|mein)$/u.test(w))&&
      words.some(w=>/^(?:kais[aei]|kyun|kyon|kis|kidhar|kitn[aei])$/u.test(w));
  });
  const mixed=inflectedQuestion||particles.size>=2||romanFrame||quantityEdit||/\b(?:kal|aaj|mera|meri|mujhe|karna|karo|hain?|aur|ki|ka|kya|sirf|nahi|baarish|baad|batao|chahiye|bhi|yaad|ruko|liye|sabse|kitn\w*|kahan|kaun\w*|bata\w+|zara|sakte|sakogi|milega|mein|tha|thi|kab|kuch|dikha\w*|chalo|rakho)\b/i.test(normalized);
  // Short corrections inherit the earlier language only when the
  // new clause lacks independent grammatical evidence.
  const numericEnglish=!devanagari&&!mixed&&/\d/u.test(spokenQuantity(normalized.toLowerCase()))&&
    (/\b(?:now|only|just|instead|about|for|from|among|between)\b/iu.test(normalized)&&
      tokens.some(t=>/^(?:[a-z]{3,}s|for|among|between)$/u.test(t)));
  // A full English subject, copula and participle carry a switch in
  // register even with a proper name and no explicit question word.
  const progressive=/\b(?:is|am|are|was|were)\s+(?:[a-z]+ly\s+)?[a-z]{2,}ing\b/iu.test(normalized);
  const english=numericEnglish||progressive||/\b(?:what|when|why|which|where|please|would|could|does|should|might|will|the|your|their|this|that)\b/i.test(normalized)||
    tokens.length>=4&&/\b(?:my|myself|yourself|anyone|somebody|anybody|we|they|ours|i|to|from|with|instead|between)\b/i.test(normalized);
  // Treat one contiguous column or proper name as a label inside a
  // Hindi clause. Separate switches in short speech still count as mixed.
  const labels=normalized.match(/[a-z]+(?:[ '’-][a-z]+)*/gi)??[];
  const embedded=devanagari&&latin&&!mixed&&!english&&
    labels.length===1&&tokens.length<=4&&
    (normalized.match(/[\p{Script=Devanagari}][\p{Script=Devanagari}\p{M}]*/gu)?.length??0)>=3;
  const lang:Register=devanagari?(latin&&!embedded?'mixed':'hi'):mixed||latin&&!english&&
    (/hinglish|mixed|(?:^|\s)hi(?:[-_ ]|$)/i.test(hints)||context.previous==='mixed')?'mixed':'en';
  const length=Array.from(normalized).length;
  return {requested:task,task:task==='chat'?(length>650?'document':length<40?'short':'chat'):task,voice,lang,length};
}
export function measuredBoth(p:Profile){
  const {cold,warm}=p;
  if(!cold||!warm||cold.at===warm.at||!p.audioAt||Math.max(cold.at,warm.at)!==p.audioAt||
     cold.stages?.loadState!=='load'||warm.stages?.loadState!=='resident')return false;
  return [cold,warm].every(s=>Number.isSafeInteger(s.at)&&s.at>=p.at&&s.ms>0&&s.ms<=3200&&
    s.ms<=p.voiceMs!&&s.ms>s.stages.recognition&&s.stages.path===p.voicePath&&
    [s.stages.recognition,s.stages.decision,s.stages.generation,s.stages.synthesis,s.stages.completion].every(v=>Number.isFinite(v)&&v>=0)&&
    Number.isSafeInteger(s.stages.rangedChunks)&&s.stages.rangedChunks!>0&&
    Number.isFinite(s.stages.playbackMiB)&&s.stages.playbackMiB!>0&&s.stages.playbackMiB!<=p.peak&&
    Number.isInteger(s.stages.playbackHeat)&&s.stages.playbackHeat!>=0&&s.stages.playbackHeat!<2&&
    s.stages.completion>=s.ms-s.stages.recognition);
}
export const identity=(d:Device,id:ModelId,ctx:number)=>['v4-matched-voice-123',model(id)[6],d.abi,d.sdk,d.classKey,d.cores,'llama.rn-0.8.0','cpu',ctx].join('/');
export type Limits={ctx:number;batch:number;threads:number;tokens:number};
export type Pick=Limits&{id:ModelId;reason:string;until:number;critical:boolean};
export function headroom(d:Device){
  return Math.max(0,d.available-d.threshold-384); // reserve voice, surfaces and recovery
}
export function stressed(d:Device){
  return d.low||d.saver||d.heat>=2||d.heat<0||d.battery<0||(!d.charging&&d.battery<=18)||headroom(d)<820;
}
export function admissible(id:ModelId,d:Device){
  if(![d.available,d.threshold,d.cores,d.free,d.battery,d.heat].every(Number.isFinite)||
    d.available<=0||d.threshold<0||d.battery>100||!Number.isInteger(d.heat))return false;
  if(trialOnly(id)&&(d.abi!=='arm64-v8a'||d.cores<6||d.sdk<29))return false;
  return !stressed(d)&&['arm64-v8a','x86_64'].includes(d.abi)&&d.cores>=2&&
    d.free>256000000&&headroom(d)>=model(id)[7];
}
export function upgrade(d:Device){
  if(d.partial)return catalogue.find(r=>r[0]===d.partial);
  if(stressed(d)||d.busy)return;
  // Prioritize 4B as an experiment when voice headroom exists, then
  // lower the download cost. Never fetch an entire model family.
  const order:ModelId[]=d.cores>=6?['four',...d.installed.includes('four')?['eight' as const]:[],'mid','small','alt']:['small','alt','mid'];
  const top=order.find(id=>admissible(id,d)&&!d.blocked.includes(id)&&!d.installed.includes(id)&&d.free>model(id)[5]+600000000);
  return top&&!d.installed.includes(top)?model(top):undefined;
}
export function decide(d:Device,n:Need,mode:Mode,rows:Profile[],now:number,loaded?:ModelId,until=0):Pick{
  const pressure=stressed(d);
  const critical=d.low||d.heat>=4||d.available<=d.threshold+160;
  const ctx=pressure?1024:2048;
  const settings={ctx,batch:pressure?48:128,threads:Math.max(1,Math.min(pressure?2:4,d.cores-1)),tokens:pressure?96:n.task==='short'?104:224};
  const pick=(id:ModelId,reason:string):Pick=>({...settings,id,reason,critical,until:pressure?now+90000:until});
  if(critical)return pick('base','Device pressure. Local commands are still available.');
  if(mode==='base')return pick('base','Selected manually');
  if(pressure||now<until)return pick('base',pressure?'Reduced memory, battery or heat budget':'Stabilizing after device pressure');
  const ready=(id:ModelId)=>d.installed.includes(id)&&!d.blocked.includes(id)&&admissible(id,d);
  if(mode!=='auto')return ready(mode)?pick(mode,'Selected manually'):pick('base','Manual choice unavailable or unsafe right now');
  if(n.length>ctx*2)return pick('base','Request may exceed the measured context. Check the input length.');
  const candidates=catalogue.flatMap(([id])=>{
    if(id!=='base'&&!ready(id))return [];
    const p=rows.find(t=>t.key===identity(d,id,ctx)&&t.lang===n.lang&&t.task===n.task);
    if(!p||!Number.isSafeInteger(p.count)||!Number.isSafeInteger(p.passed)||p.count<2||p.passed>p.count||p.passed/p.count<.8||p.unsafe!==0||now-p.at>30*86400000||p.at>now||
      ![p.peak,p.tail,p.load,p.rate,p.passed,p.count,p.at].every(x=>Number.isFinite(x)&&x>=0)||
      p.peak===0||p.peak>headroom(d)||p.rate<2||n.voice&&!((p.voiceCount??0)>=2&&p.voiceMs&&p.voiceMs>0&&p.voiceMs<=3200))return [];
    const proof=p.trial;
    if(id!=='base'&&(!proof||proof.examples!==p.count||proof.examples<6||!Number.isSafeInteger(proof.examples)||
      proof.invalid!==0||proof.timeouts!==0||proof.fallbacks!==0||!Number.isSafeInteger(proof.missing)||proof.missing<0||proof.missing>p.count||
      proof.wins>p.passed||proof.losses>p.count-p.passed||proof.vsBundled>p.passed||proof.vsFrozen>p.passed||
      ![proof.runs,proof.wins,proof.losses,proof.vsBundled,proof.vsFrozen].every(Number.isSafeInteger)||
      proof.runs<2||proof.losses<0||proof.wins<=proof.losses||proof.vsBundled<=0||proof.vsFrozen<=0||
      proof.wrongTargets!==0||proof.unrequested!==0||proof.falseClaims!==0||n.voice&&(!n.voicePath||n.voicePath!==p.voicePath||p.stages?.path!==n.voicePath||
        !measuredBoth(p)||p.provenance!=='foreground-listener-v2'||![p.stages.recognition,p.stages.decision,p.stages.generation,p.stages.synthesis,p.stages.completion].every(ms=>Number.isFinite(ms)&&ms>=0)||proof.voiceVerified!==true||!Number.isSafeInteger(p.audioPasses)||(p.audioPasses??0)<2||p.audioFailures!==0||!p.audioAt||p.audioAt>now||p.audioAt<p.at)))return [];
    const delay=p.tail+(id===loaded?0:p.load);
    if(delay>(n.task==='short'?2800:6800))return [];
    return [{id,delay,quality:p.passed/p.count,peak:p.peak,energy:p.charge??Infinity}];
  });
  candidates.sort((a,b)=>{
    if(n.task==='short'&&Math.abs(a.delay-b.delay)>120)return a.delay-b.delay;
    if(Math.abs(a.quality-b.quality)>.025)return b.quality-a.quality;
    if(Math.abs(a.delay-b.delay)>250)return a.delay-b.delay;
    return Number(b.id===loaded)-Number(a.id===loaded)||a.peak-b.peak||a.energy-b.energy||a.delay-b.delay;
  });
  const winner=candidates[0];
  return winner?pick(winner.id,'Measured '+n.lang+' '+n.task+' · '+Math.round(winner.quality*100)+'% exact'):
    pick('base','Bundled fallback · no qualified '+n.lang+' '+n.task+' profile');
}
