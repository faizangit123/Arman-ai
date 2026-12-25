// Closed-port synthetic turns. No answer key in the prompt or fixtures.
const ask=(id,lang,ask,prior=[])=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
export const development=Object.freeze([
  ask('d1','mixed','Patte apna rang kyun badalte hain?'),
  ask('d2','en','My tea cools down too quickly. How can I slow that down without reheating it?'),
  ask('d3','hi','गगन क्या लाएगा और कब?', ['गगन मंगलवार को जलेबी लाएगा।','अमन शनिवार को खीर लाएगा।']),
  ask('d4','mixed','Naina ke helmet ka shade kya hai?', ['My friend Naina will bring a silver helmet on Sunday.','My cousin Mona will bring a white helmet on Monday.']),
]);
export const final=Object.freeze([
  ask('a','mixed','Samundar ka paani salty kyun hota hai?'),
  ask('b','hi','बारिश के बाद मिट्टी से खुशबू क्यों आती है?'),
  ask('c','en','Why do shadows get longer in the evening?'),
  ask('d','mixed','Bolte waqt main bahut tez bolta hoon. Pace slow kaise karun?'),
  ask('e','mixed','Bolte waqt main bahut dheere bolta hoon. Pace thoda fast kaise karun?'),
  ask('f','en','During video calls my room looks dark and I have no desk lamp. How can I fix that?'),
  ask('g','hi','फोन मत करना। दो मिनट में मेरी मेज़ कैसे व्यवस्थित करूँ?'),
  ask('h','mixed','Zoya ke bag ka colour kya hai?', ['My aunt Zoya will carry a purple bag on Friday.','My cousin Kavya will carry a golden bag on Tuesday.']),
  ask('i','mixed','Zoya bag kis din laayegi?', ['My aunt Zoya will carry a purple bag on Friday.','My cousin Kavya will carry a golden bag on Tuesday.']),
  ask('j','en','What is the statue made of?', ['My sister Noor will bring a bronze statue on Wednesday.','My uncle Marc will bring a glass bowl on Sunday.']),
  ask('k','hi','अनीता क्या बनाएगी और कब?', ['अनीता बुधवार को रोटी बनाएगी।','गीता शुक्रवार को चाय बनाएगी।']),
  ask('l','mixed','Kabir kya laayega aur kab?', ['My brother Kabir will bring a wooden box on Monday.','Kabir will bring a leather case instead of the wooden box.','I like oranges.']),
  ask('m','en','Keep my address confidential and please do not call anybody.'),
  ask('n','hi','किसी को मेरा नंबर मत देना और किसी को कॉल भी मत करना।'),
  ask('o','mixed','Kisi ko call mat karna. Bina microwave ke lunch ko 2 ghante garam kaise rakhun?'),
]);