// Disjoint confirmation panel frozen before adjusting realization.
export const confirmation=[
  {id:'musician',lang:'hi',prior:['मेरे भाई बुधवार को तबला बजाएँगे।','मैं शनिवार को भाषण दूँगी।'],ask:'मेरे भाई कब क्या बजाएँगे?',want:'Listener’s brother plays tabla Wednesday. No speaker swap.'},
  {id:'craft',lang:'en',prior:['I will display a silk scarf on Monday.','I chose a clay lamp instead of the silk scarf.'],ask:'What will I display and on which day?',want:'The listener will display a clay lamp on Monday.'},
  {id:'receipt',lang:'mixed',prior:['Nora will present a travel diary on Thursday.','I will show a pencil sketch on Friday.'],ask:'Nora kab aur kya present karegi?',want:'Nora presents the travel diary Thursday.'},
  {id:'area',lang:'mixed',prior:['Main room mein book shelf lagana chahta hoon.'],ask:'Deewar mein hole nahi kar sakta. Books kaise arrange karun?',want:'Practical freestanding organization requiring no wall holes.'},
];
for(const sample of confirmation){Object.freeze(sample.prior);Object.freeze(sample);}
Object.freeze(confirmation);