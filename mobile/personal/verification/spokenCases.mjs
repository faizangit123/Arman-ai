// Unseen confirmation for the conversational rewrite and method check.
export const spoken=[
  {id:'sleeve',lang:'mixed',ask:'How can I keep my sleeves dry when washing dishes? Rubber band nahi hai.',want:'Keep cuffs dry without rubber bands.'},
  {id:'cup',lang:'mixed',ask:'Table pe mug ka nishaan padta hai. How to prevent it without a coaster?',want:'Protect surface from marks without a coaster.'},
  {id:'pencil',lang:'mixed',ask:'Pencil baar baar girti hai. How do I stop it rolling off my desk?',want:'Prevent pencil rolling off.'},
  {id:'bag',lang:'mixed',ask:'Bina scissors ke how can I open a taped paper bag?',want:'Open the bag without scissors.'},
  {id:'parcel',lang:'mixed',ask:'Ira kya layegi aur kab?',prior:['My friend Ira will bring a wool blanket on Friday.','I will bring a cotton sheet on Wednesday.'],want:'Ira, wool blanket, Friday.'},
];
for(const row of spoken){row.prior??=[];Object.freeze(row.prior);Object.freeze(row);}
Object.freeze(spoken);
