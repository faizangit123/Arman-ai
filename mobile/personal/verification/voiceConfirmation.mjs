// Reserved for confirmation after compact local decision + exact fact extraction.
const sample=(id,lang,ask,...prior)=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
const ordinary=['Isha will carry a green notebook on Wednesday.','Kabir will carry a yellow folder on Friday.'];
export const confirmation=Object.freeze([
  sample('Q1','mixed','Isha ki notebook ka rang yaad hai?',...ordinary),
  sample('Q2','mixed','Kabir folder leke kab aayega?',...ordinary),
  sample('Q3','mixed','Isha कब aur kya leke aayegi?',...ordinary),
  sample('Q4','hi','कबीर क्या लाएगा और कब?',...ordinary),
  sample('Q5','en','What is Kabir carrying, and on what day now?',...ordinary,'Kabir will carry it on Sunday instead of Friday.'),
]);
