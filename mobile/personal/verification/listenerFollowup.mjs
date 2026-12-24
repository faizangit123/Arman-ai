// Frozen before checking advice under the revised scope and sampler.
export const listenerFollowup=[
  {id:'bookmark',lang:'mixed',ask:'Meri book ka page yaad kaise rakhu without folding it?',want:'Keep the reading place without folding the page.'},
  {id:'chill',lang:'mixed',ask:'Cycle pe jaate waqt kaan thande ho jaate hain, koi simple tip?',want:'Practical protection from cold while biking.'},
  {id:'trays',lang:'mixed',ask:'Desk pe receipts mix ho jaati hain. Kaise sort karun?',want:'A usable way to organize receipts.'},
  {id:'instrument',lang:'mixed',prior:['My brother Naman will carry a bronze bell on Thursday.','Naman will carry a bamboo flute instead of the bronze bell.','I like drawing.'],ask:'Naman kya le jaayega aur kab?',want:'Naman, carry a bamboo flute, Thursday.'},
  {id:'shared',lang:'en',prior:['My cousin Manoj will collect a brass key on Tuesday.','My cousin Manoj will collect a dining chair on Sunday.'],ask:'What will Manoj collect on Tuesday?',want:'Manoj, collect a brass key, Tuesday.'},
];
for(const item of listenerFollowup){item.prior??=[];Object.freeze(item.prior);Object.freeze(item);}
Object.freeze(listenerFollowup);
