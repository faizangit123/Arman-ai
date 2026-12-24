// Fictional evaluation only. Fixed before modifying the conversational checks.
// No account, phone journal, file input or user-provided text is accepted.
export const pairs=[
  {id:'shade',lang:'mixed',prior:['Main balcony mein herbs uga rahi hoon.'],ask:'Dhoop zyada aati hai. Pots move nahi kar sakti, ab kya karun?',want:'Reduce exposure without moving the pots.'},
  {id:'clasp',lang:'en',prior:['I chose a cloth pouch instead of a box.'],ask:'Compare a zip and a button for keeping loose beads inside. Which would you pick?',want:'Contrast both closures and make a reasoned choice. Do not change the pouch.'},
  {id:'social',lang:'hi',prior:['मैं शुक्रवार को कविता पढ़ूँगी।','मेरी सहेली रविवार को गाना गाएगी।'],ask:'मेरी सहेली क्या करेगी और किस दिन?',want:'Friend will sing Sunday, not the speaker.'},
  {id:'hand',lang:'mixed',prior:['Tanya will carry a sketch pad on Monday.','I will carry markers on Saturday.'],ask:'Tanya kya layegi aur kab?',want:'Tanya brings the sketch pad Monday.'},
  {id:'contrast',lang:'hi',prior:['मेरे पास पुरानी सूती चादर है।'],ask:'कपड़ा काटना नहीं है। मोड़ना और लपेटना कैसे अलग हैं?',want:'Distinguish folding from wrapping without cutting.'},
  {id:'swap',lang:'en',prior:['I will exhibit a clay jug on Thursday.','I chose a woven mat instead of the clay jug.'],ask:'What will I exhibit and on what day?',want:'Woven mat Thursday. No jug.'},
];
export const sequences=[
  {id:'switch',interrupt:0,turns:[
    {lang:'mixed',ask:'Ira Saturday ko puppet show karegi. Stage chhota hai, koi tip?',want:'Give a space-saving idea. This answer will be interrupted.'},
    {lang:'en',ask:'What will Ira perform and on which day?',want:'Ira will perform a puppet show Saturday.'},
  ]},
  {id:'exposure',turns:[
    {lang:'mixed',ask:'Phone se photo lete waqt shadow halki kaise karun?',want:'A usable method for softening a shadow.'},
    {lang:'mixed',ask:'Ab mujhe shadow aur dark chahiye, flash nahi chala sakta. Kaise?',want:'Darken the shadow without flash. Opposite of prior goal.'},
  ]},
];
for(const sample of [...pairs,...sequences]){
  for(const item of sample.turns??sample.prior)if(typeof item==='object')Object.freeze(item);
  Object.freeze(sample.turns??sample.prior);
  Object.freeze(sample);
}
Object.freeze(pairs);
Object.freeze(sequences);
