// Form evidence only. These checks never infer an intent, generate a
// response, or approve an action. Facts and the model review still apply.
export function recipientAgreement(question:string){
  const words=question.normalize('NFC').replace(/[\s?？]+$/u,'');
  // In a request addressed to another person, a first-person auxiliary
  // governing the final verb changes who supplies the update.
  if(/(?:^|\s)(?:h[ou]+n?|huun|hoo[nm]|हूँ|हूं|हू)$/iu.test(words))return false;
  // A polite plural subject cannot govern a familiar singular ending.
  if(/(?:^|\s)(?:aap|आप)(?=\s)/iu.test(words)&&/(?:^|\s)(?:ho|हो)$/iu.test(words))return false;
  return !/(?:^|\s)(?:sakt[aei]|saktey|सकत[ेीा])\s+(?:mai[nm]?|hum|मैं|हम)$/iu.test(words);
}

export function comparisonOrder(sentence:string,amount:number){
  // Allow a fronted comparison, an amount before the label, or an
  // afterthought separated by a pause. A clause-final auxiliary placed
  // before both the superlative and the number leaves two fragments.
  const line=sentence.normalize('NFC').toLowerCase();
  const verb=/(?:^|\s)(?:hai[nm]?|th[aei]|है|हैं|था|थी|थे)(?=\s|[,।.]|$)/u.exec(line);
  const comparison=/(?:^|\s)(?:sab\s*se|सब\s*से|सर्वाधिक|न्यूनतम|अधिकतम|उच्चतम|minimum|maximum|highest|lowest|least|most)(?=\s)/u.exec(line);
  if(!verb||!comparison||verb.index>=comparison.index)return true;
  const tail=line.slice(verb.index);
  // A comparison still needs its verb even if the numeric value is
  // fronted. Do not strand the degree phrase behind a completed clause.
  if(!/[,،:—]/u.test(tail)&&!/(?:^|\\s)(?:hai[nm]?|th[aei]|है|हैं|था|थी|थे)(?=\\s|[,।.]|$)/u.test(line.slice(comparison.index)))return false;
  return /[,،:—]/u.test(tail)||!tail.replace(/(\d),(?=\d)/g,'$1').includes(String(amount));
}
