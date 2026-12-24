// Frozen synthetic user turns. No answer key is visible to the model.
const ask=(id,lang,question,prior=[])=>Object.freeze({id,lang,ask:question,prior:Object.freeze(prior)});
export const details=Object.freeze([
  ask('loom','en','What is the shawl made from?', ['My uncle Harsh will bring a cotton shawl on Friday.','My niece Daya will bring a velvet pouch on Monday.']),
  ask('paint','mixed','Farah ki tray ka shade kaunsa hai?', ['My colleague Farah will bring a green tray on Saturday.','My friend Tara will bring a brown box on Sunday.']),
  ask('craft','hi','रेखा क्या बनाएगी और किस दिन?', ['रेखा मंगलवार को चटनी बनाएगी।','कविता गुरुवार को लड्डू बनाएगी।']),
  ask('swap','mixed','Dev kya lekar aayega aur kis din?', ['My cousin Dev will bring a glass vase on Wednesday.','Dev will bring a brass bell instead of the glass vase.','The library is quiet.']),
  ask('shade','en','No calls, please. How can I keep sunlight off my monitor without closing the blinds?'),
  ask('sound','hi','वीडियो कॉल में खिड़की के बाहर का शोर आ रहा है। मेरे पास हेडसेट नहीं है। आवाज़ साफ़ कैसे रखूँ?'),
]);
