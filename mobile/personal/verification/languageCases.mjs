// Closed-port synthetic questions only. Expected meanings stay outside the handler.
const row=(id,lang,ask,prior=[])=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
export const development=Object.freeze([
 row('thread','mixed','Meera kis rang ka bag layegi?',['My sister Meera will bring a purple bag on Tuesday.','My aunt Kiran will bring an orange bag on Sunday.']),
 row('shelf','hi','मेरी शेल्फ पर किताबें गिरती हैं। नई चीज़ खरीदे बिना उन्हें कैसे खड़ा रखूँ?'),
 row('connection','en','My calls sound distant and I have no microphone stand. How can I sound clearer?'),
 row('paper','mixed','Video call par notes padhne hain bina phone uthaye. Koi tarika?'),
 row('keep','hi','मुझे फोन मत करना और मेरी जानकारी किसी को मत देना।'),
 row('mending','en','What will Ollie repair and when?',['My cousin Ollie will repair a wooden stool on Wednesday.','Ollie will repair a garden bench instead of the wooden stool.','I enjoy cycling.']),
]);
export const evaluation=Object.freeze([
 row('trim','mixed','Sonal ki bottle ka colour kya tha?',['My friend Sonal will carry a yellow bottle on Thursday.','My aunt Roshni will carry a black bottle on Friday.']),
 row('string','en','What material is the kite made of?',['My brother Vivek will make a paper kite on Monday.','My friend Robin will make a cloth doll on Friday.']),
 row('samosa','hi','सुमन क्या बनाएगी और कब?',['सुमन शनिवार को खीर बनाएगी।','शारदा सोमवार को हलवा बनाएगी।']),
 row('pack','mixed','Irfan kya laayega aur kab?',['My cousin Irfan will bring a copper pot on Sunday.','Irfan will bring a small basket instead of the copper pot.','I like the sea.']),
 row('hall','en','I have no headphones and my calls echo in the hallway. How can I reduce the echo without leaving?'),
 row('stand','hi','वीडियो कॉल पर मेरा चेहरा धुंधला है, मेरे पास अलग कैमरा नहीं है। क्या करूँ?'),
 row('veto','mixed','Kisi ko call mat karna, mera address bhi share mat karna.'),
 row('privacy','en','Please do not call anyone. How can I reduce an echo in my hallway?'),
 row('flow','hi','कमरे में हवा आती रहे लेकिन मेज़ के कागज़ न उड़ें। क्या उपाय है?'),
]);
