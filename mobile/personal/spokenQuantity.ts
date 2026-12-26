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
// Hindi has lexical cardinal forms between decades. They cannot be
// parsed by adding a tens word to a units word as in English.
for(const entries of [
  'इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस',
  'इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस',
  'इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास',
  'इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ',
  'इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर',
  'इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्नासी अस्सी',
  'इक्यासी बयासी तिरासी चौरासी पचासी छियासी सतासी अट्ठासी नवासी नब्बे',
  'इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे',
  'ikkis bais teis chaubis pachchis chhabbis sattais atthais untis tees',
  'iktis battis taintis chauntis paintis chhattis saintis adtis untalis chaalis',
  'iktalis bayalis taintalis chavalis paintalis chhiyalis saintalis adtalis unchas pachaas',
  'ikyavan bavan tirpan chauvan pachpan chhappan sattavan atthavan unsath saath',
  'iksath basath tirsath chaunsath painsath chhiyasath sadsath adsath unhattar sattar',
  'ikhattar bahattar tihattar chauhattar pachhattar chhihattar satahattar athahattar unnasi assi',
  'ikyasi bayasi tirasi chaurasi pachasi chhiyasi satasi atthasi navasi nabbe',
  'ikyanve banve tiranve chauranve panchanve chhiyanve sattanve atthanve ninyanve',
].entries()){
  const [decade,sequence]=entries;
  sequence.split(' ').forEach((token,i)=>{
    const value=21+10*(decade%8)+i;
    numbers.set(token.normalize('NFC'),value);
    if(/[a-z]is$/u.test(token))numbers.set(token.slice(0,-2)+'ees',value);
  });
}
for(const [n,aliases] of [
  [4,'char'],[5,'panch पांच'],[6,'cheh छः'],[12,'baarah'],[15,'पन्द्रह'],[18,'athara अट्ठारह'],
  [25,'पच्चीस pachis pacchis'],[35,'पैंतीस paintis'],[45,'पैंतालीस paintalis'],[75,'पचहत्तर pachhattar'],
] as const)for(const word of aliases.split(' '))numbers.set(word,n);
// Read one cardinal without doing the time or unit conversions used
// by the allocation planner. The caller must bind it to a counted noun.
export function cardinalToken(token:string){
  return numbers.get(token.normalize('NFC').toLowerCase());
}
const word=/[\p{L}\p{M}]+/gu;
export function spokenQuantity(input:string){
  let text=input.normalize('NFC').replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/gu,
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
  // Convert fractions only as a complete duration, never fractional
  // group counts, prices or dates. Reject unconsumed fractions upstream.
  text=text.replace(/\b(\d+)\s+(?:hours?\s+)?and a half(?:\s+hours?)?\b(?=\s*(?:[,.;?!]|$|total\b|for\b|of\b|available\b))/gu,
      (match,n)=>/\bhours?\b/u.test(match)?String(Number(n)*60+30)+' minutes':match)
    .replace(/\b(?:an? )?quarter (?:of )?an? hour\b/gu,'15 minutes')
    .replace(/\b(?:an? )?half (?:an? )?hour\b|(?:^|(?<=\s))(?:aadha|adha|आधा)\s+(?:ghanta|घंटा)(?![\p{L}\p{M}])/gu,'30 minutes')
    .replace(/(?<![\p{L}\p{M}])(?:dedh|derh|डेढ़|डेढ)\s+(?:hours?|ghant[ae]|घंट[ेा])(?![\p{L}\p{M}])/gu,'90 minutes')
    .replace(/(?:\b(?:an?|one)\s+hour\b)/gu,'1 hour')
    .replace(/(\d+)\s+(?:hundred|sau|सौ)(?![\p{L}\p{M}])(?:\s+(?:and\s+)?(\d{1,2})(?![\d.]))?/gu,
      (_,a,b)=>String(Number(a)*100+Number(b??0)))
    .replace(/(?<![\d.])(\d+(?:\.\d{1,2})?)\s*(?:hours?|hrs?|ghant[ae]|घंट[ेा])(?![\p{L}\p{M}])(?:\s+(?:(?:and|aur|और)\s+)?(\d{1,2})\s*(?:minutes?|mins?|minat|मिनट)(?![\p{L}\p{M}]))?/gu,
      (match,a,b)=>Number(b??0)>=60?match:((Math.round(Number(a)*100)*60+Number(b??0)*100)/100)+' minutes');
  return text;
}
