import type {Creation} from './companionLogic';

// Keep the displayed cell addresses stable even when a cost hasn't been given.
const labels=['Transport','Lodging','Food','Other'];
const categories=[
  /^(?:transport|travel|train|flights?|tickets?|सफर|यात्रा|ट्रेन|फ्लाइट)$/iu,
  /^(?:lodging|stay|hotels?|accommodation|rehna|होटल|ठहरना)$/iu,
  /^(?:food|meals?|khana|खाना)$/iu,
  /^(?:other|miscellaneous|extras?|baaki|बाकी)$/iu,
];
const start=/^(?:(?:please )?(?:make|create|prepare|start)(?: a| my| new)* (?:travel|trip) budget(?: workbook)?|(?:travel|trip|सफर|यात्रा) (?:ka |का )?(?:budget|बजट) (?:banao|bana do|बनाओ|बना दो))$/iu;
const invalid='Please give each cost once in rupees, like “train 2500, hotel 5000”. I kept the previous values.';
const digits=(s:string)=>s.replace(/[०-९]/g,c=>String(c.charCodeAt(0)-0x966));
// Android may return words for a cost or a cell row even with numeric hints.
// Accept only complete, ordered amounts. Never guess at a partial transcript.
const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const roman='shunya ek do teen chaar paanch chhe saat aath nau das'.split(' ');
const hindi='शून्य एक दो तीन चार पाँच छह सात आठ नौ दस'.split(' ');
function underHundred(words:string[]){
  const [first,last]=words;
  if(words.length===1){
    if(/^[1-9]\d?$/.test(first))return Number(first);
    for(const dictionary of [small,roman,hindi]){
      const value=dictionary.indexOf(first);
      if(value>=0)return value;
    }
  }
  const multiple=tens.indexOf(first);
  if(multiple<2)return;
  if(words.length===1)return multiple*10;
  const unit=small.indexOf(last);
  if(words.length===2&&unit>0&&unit<10)return multiple*10+unit;
}
function spokenAmount(input:string){
  const words=input.toLowerCase().replace(/([a-z])-([a-z])/g,'$1 $2').split(/\s+/);
  if(words.length>14)return;
  let total=0, previous=Infinity;
  for(const [pattern,scale] of [[/^(?:lakhs?|लाख)$/,100000],[/^(?:thousand|hazaar|hazar|हजार|हज़ार)$/,1000],
    [/^(?:hundred|sau|सौ)$/,100]] as const){
    const i=words.findIndex(word=>pattern.test(word));
    if(i<0)continue;
    const count=underHundred(words.slice(0,i));
    if(!count || count*scale>=previous)return;
    total+=count*scale;
    previous=scale;
    words.splice(0,i+1);
    if(!words.length)return String(total);
    if(words[0]==='and')words.shift();
  }
  const rest=underHundred(words);
  if(rest!==undefined&&(!total||rest>0))return String(total+rest);
}
function amount(input:string){
  const s=input.trim().replace(/^(?:₹|INR|Rs\.?)\s*/i,'').replace(/\s*(?:rupees?|rupaye|रुपये)$/iu,'');
  if(!/^(?:\d{1,10}|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(s))return spokenAmount(s);
  const value=Number(s.replace(/,/g,''));
  return value<1e10?String(value):undefined;
}
type BudgetResult={message:string;draft?:Creation};
export function travelBudget(input:string,active:Creation|undefined,hinglish:boolean):BudgetResult|undefined {
  const q=digits(input.trim().replace(/[.!?]+$/,''));
  const initial=start.test(q);
  if(!initial&&active?.kind!=='travel')return;
  const values=initial?labels.map(()=>''):active!.body.split('\n').slice(1,5).map(line=>line.split('\t')[1]);
  const build=():Creation=>{
    const total=values.reduce((sum,x)=>sum+Math.round(Number(x)*100),0)/100;
    return {kind:'travel',type:'xlsx',name:initial?'Travel budget':active!.name,
      body:['Category\tAmount (INR)',...labels.map((label,i)=>label+'\t'+values[i]),'Total\t'+total].join('\n')};
  };
  if(initial)return {draft:build(),message:hinglish
    ?'Train, hotel aur khane ka kharcha rupaye mein batao. Jaise train 2500, hotel 5000.'
    :'What are your costs in rupees? Say “train 2500, hotel 5000, food 900”. I’ll leave missing costs blank.'};
  const cell=q.replace(/^(?:(?:change|set|update)(?: cell)? )?b (two|three|four|five|do|teen|chaar|paanch|दो|तीन|चार|पाँच) /iu,
    (match,row:string)=>match.replace(/b .+ $/iu,'B'+underHundred([row.toLowerCase()])+' '));
  const change=/^(?:change|set|update)(?: cell)? ([a-z]+)\s*(\d+) (?:to|as) (.+)$/i.exec(cell)
    ?? /^([a-z]+)\s*(\d+) (?:ko|mein|को|में) (.+?) (?:kar do|daal do|कर दो|डाल दो)$/iu.exec(cell);
  if(change){
    if(!/^b$/i.test(change[1])||!/^([2-5])$/.test(change[2]))
      return {message:'Change a cost in B2 to B5. I calculate the total in B6.'};
    const value=amount(change[3]);
    if(value===undefined)return {message:invalid};
    values[Number(change[2])-2]=value;
  }else{
    const items=q.replace(/^(?:actually|instead|make that|actually,)\s+/i,'')
      .split(/\s*(?:,(?!\d)|;|\s+(?:and|aur|और)\s+(?=\p{L}))/iu);
    // Join the "and" inside e.g. "two hundred and fifty" only when it
    // continues a number. Any unrecognized cost invalidates the entire turn.
    for(let i=items.length-1;i>0;i--){
      if(/(?:hundred|thousand|lakh)$/i.test(items[i-1]) && amount(items[i])!==undefined){
        items[i-1]+=' and '+items[i];items.splice(i,1);
      }
    }
    const seen=new Set<number>();
    for(const item of items){
      const [key,...rest]=item.trim().split(/\s+/);
      const index=categories.findIndex(r=>r.test(key));
      if(index<0)return seen.size?{message:invalid}:undefined;
      const value=amount(rest.join(' ').replace(/^(?:is|was|costs?|ka|ke|का|के)\s+/i,''));
      if(value===undefined||seen.has(index))return {message:invalid};
      values[index]=value;
      seen.add(index);
    }
  }
  const draft=build();
  const total=draft.body.split('\t').at(-1);
  const detail=labels.flatMap((label,i)=>values[i]?[label+' B'+(i+2)+' ₹'+values[i]]:[]).join(', ');
  return {draft,message:detail+(hinglish?'. Total ₹'+total+'. Kahan save karun?':'. Total ₹'+total+'. Where should I save it?')};
}
export function travelBudgetEmpty(d:Creation){
  return d.kind==='travel'&&d.body.split('\n').slice(1,5).every(row=>row.endsWith('\t'));
}
export function saveInNewFolder(command:string){
  return /^(?:create|make) (?:a |the )?folder (?:called |named )?(.{1,90}?) and save(?: it)? there$/i.exec(command)?.[1]
    ?? /^(.{1,90}?) (?:naam ka )?(?:folder|फोल्डर) (?:bana ke|banake|बना के|बनाकर) (?:wahin|wahi|usmein|वहीं|उसमें) (?:save|सेव) (?:karo|kar do|करो|कर दो)$/iu.exec(command)?.[1];
}
