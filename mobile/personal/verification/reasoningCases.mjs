// Immutable, synthetic histories. No answers, grader notes or model output.
// Score G grounded, R relevant, U complete and useful, F idiomatic register.
// Require all four for success and count single facts apart from full speech.
const ask=(id,lang,ask,prior=[])=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
const team=['My uncle Yusuf will deliver a copper kettle on Thursday.',
  'My aunt Priya will deliver a ceramic vase on Sunday.',
  'Yusuf will deliver a bamboo rack instead of the copper kettle.','I enjoy coastal hikes.'];
const classPlan=['तनु शनिवार को नीली पतंग बनाएगी।','कविता सोमवार को लाल टोपी बनाएगी।','तनु शनिवार की जगह मंगलवार को पतंग बनाएगी।'];
export const challenges=Object.freeze([
  ask('a','mixed','Subah grass pe chhoti water drops milti hain, baarish bhi nahi hui thi. Aisa kyun?',[]),
  ask('b','en','Any idea how an insulated bottle keeps a cold drink cold?'),
  ask('c','hi','एक बात समझाइए, पहाड़ों में आवाज़ लौटकर कैसे आती है?'),
  ask('d','mixed','Yusuf ka naya plan batao, kya deliver karenge aur kaunse din?',team),
  ask('e','en','Which material is Yusuf’s replacement item made from?',team),
  ask('f','hi','तनु अब कब और क्या बनाएगी?',classPlan),
  ask('g','mixed','Yusuf ki delivery ka din yaad hai?',team),
  ask('h','hi','कविता की टोपी किस रंग की होगी?',classPlan),
  ask('i','en','What will Priya deliver and on which day?',team),
  ask('j','mixed','Photos mein background blur ho raha hai. Usko clear karne ka koi easy tareeka?'),
  ask('k','mixed','Photos mein background clear aa raha hai. Thoda blur chahiye, kya try karun?'),
  ask('l','hi','परदे नहीं हटा सकता, फिर भी कमरे में थोड़ी और धूप चाहिए। कोई उपाय?'),
  ask('m','en','Leave my contacts alone and do not call anyone. My shoes squeak on the floor. Any quick ideas?'),
  ask('n','hi','मेरे पास कैची नहीं है। कागज़ को सीधा कैसे काटूँ?'),
  ask('o','en','No calls please. My kitchen drawer keeps jamming. What could I check before taking it apart?'),
]);
