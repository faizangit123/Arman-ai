// Frozen before the 109 handler comparison. Synthetic listener data only.
const ask=(id,lang,ask,...prior)=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
const plan=['Neel will bring a purple cushion on Tuesday.','Tara will bring a silver mirror on Saturday.'];
export const delivery=Object.freeze([
  ask('A','mixed','Neel ke cushion ka colour kya tha?',...plan),
  ask('B','mixed','Neel cushion kis din laayega?',...plan),
  ask('C','mixed','Tara kab aur kya laane waali hai?',...plan),
  ask('D','en','What is Neel bringing, and when?',...plan,'Neel will bring it on Thursday instead of Tuesday.'),
  ask('E','hi','तारा कौन सी चीज़ किस दिन लाएगी?',...plan),
  ask('F','mixed','Raghav ka नया plan yaad hai, kab kya pack karega?',
    'Raghav will pack a leather pouch on Saturday.','Raghav will pack a cotton towel instead of the leather pouch.'),
  ask('G','mixed','Thandi bottle ke bahar paani ki drops kyun banti hain?'),
  ask('H','mixed','Meri drawing dark lagti hai, bina eraser ke light kaise karun?'),
  ask('I','en','How can I make a pencil line darker without pressing harder?'),
  ask('J','hi','खाली कमरे में आवाज़ क्यों गूँजती है?'),
]);
