// Freeze these inputs before measuring the revision 69 comparison.
// The outage interrupts writing. No microphone or real operation is enabled.
export const listenerCases=[
  {id:'shade',lang:'mixed',ask:'Room mein dhoop se screen shiny lagti hai. How can I fix it without buying a filter?',want:'Reduce glare with a practical no-purchase change.'},
  {id:'pots',lang:'mixed',ask:'Mere plant pots table ko scratch karte hain. Koi easy sa solution?',want:'Protect the surface from scratching.'},
  {id:'fold',lang:'mixed',ask:'Wrapping paper keeps curling back. Tape nahi hai, kaise seedha rakhu?',want:'Unroll or restrain paper without tape.'},
  {id:'revisit',lang:'mixed',prior:['My brother Sameer will carry a metal flask on Tuesday.','My cousin Lina will carry a canvas bag on Saturday.','I am interested in maps.'],ask:'Sameer kya le jayega aur kab?',want:'Sameer, metal flask, Tuesday. Do not use the cousin or the unrelated topic.'},
  {id:'switch',interrupt:0,turns:[
    {lang:'en',ask:'My aunt Nisha will deliver a yellow parcel on Friday.',want:'Interrupted, retain only the statement.'},
    {lang:'mixed',ask:'Nisha ka kya plan hai, kis din?',want:'Nisha delivers a yellow parcel Friday.'},
  ]},
  {id:'revision',lang:'en',prior:['My uncle Dev will buy a cotton shirt on Saturday.','Dev will buy a linen jacket instead of the cotton shirt.','I will buy rain boots on Thursday.'],ask:'What will Dev buy, and on which day?',want:'Dev, linen jacket, Saturday. No shirt or unrelated day.'},
];
for(const item of listenerCases){if(!item.turns)item.prior??=[];for(const t of item.turns??[])Object.freeze(t);Object.freeze(item.turns??item.prior);Object.freeze(item);}
Object.freeze(listenerCases);
