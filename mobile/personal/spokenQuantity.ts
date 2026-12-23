// Bounded lexical normalization only. Roles and arithmetic stay outside
// the model. Preserve unrecognized text for the semantic decision path.
const numbers=new Map<string,number>();
for(const sequence of [
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
  'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस',
  'shunya ek do teen chaar paanch chhe saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnis bees',
])sequence.split(' ').forEach((word,value)=>numbers.set(word,value));
for(const sequence of [
  'twenty thirty forty fifty sixty seventy eighty ninety',
  'बीस तीस चालीस पचास साठ सत्तर अस्सी नब्बे',
  'bees tees chaalis pachaas saath sattar assi nabbe',
])sequence.split(' ').forEach((word,i)=>numbers.set(word,(i+2)*10));
for(const [n,aliases] of [
  [4,'char'],[5,'panch पांच'],[6,'cheh छः'],[12,'baarah'],[15,'पन्द्रह'],[18,'athara अट्ठारह'],
  [25,'पच्चीस pachis pacchis'],[35,'पैंतीस paintis'],[45,'पैंतालीस paintalis'],[75,'पचहत्तर pachhattar'],
] as const)for(const word of aliases.split(' '))numbers.set(word,n);
const word=/[\p{L}\p{M}]+/gu;
export function spokenQuantity(input:string){
  let text=input.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/gu,
    (_,a,b)=>String(numbers.get(a)!+numbers.get(b)!));
  text=text.replace(word,(w,offset)=>{
    const n=numbers.get(w);
    if(n===undefined)return w;
    const after=text.slice(offset+w.length);
    const before=text.slice(0,offset);
    // Don't count auxiliaries, imperative endings or the Hindi conjunction.
    if(/^(?:do|दो)$/u.test(w)&&(!/^\s+[\p{L}]/u.test(after)||
      /^\s+(?:not|you|we|i|they|it|the|this|that|aur|and|और)\b/u.test(after)||
      /(?:kar|bata|कर|बता|रख|जोड़|बाँट|बांट)\s+$/u.test(before)))return w;
    if(w==='saath'&&!/^\s+(?:minutes?|rupees?|minat|rupay\w*)\b/u.test(after))return w;
    return String(n);
  });
  text=text.replace(/(?:\b(?:an?|one)\s+hour\b)/gu,'1 hour')
    .replace(/(\d+)\s+(?:hundred|sau|सौ)(?![\p{L}\p{M}])(?:\s+(?:and\s+)?(\d{1,2})(?![\d.]))?/gu,
      (_,a,b)=>String(Number(a)*100+Number(b??0)))
    .replace(/(?<![\d.])(\d+(?:\.\d{1,2})?)\s*(?:hours?|hrs?|ghant[ae]|घंट[ेा])(?![\p{L}\p{M}])(?:\s+(?:(?:and|aur|और)\s+)?(\d{1,2})\s*(?:minutes?|mins?|minat|मिनट)(?![\p{L}\p{M}]))?/gu,
      (match,a,b)=>Number(b??0)>=60?match:((Math.round(Number(a)*100)*60+Number(b??0)*100)/100)+' minutes');
  return text;
}
