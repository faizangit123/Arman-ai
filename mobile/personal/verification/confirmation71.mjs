// Disjoint, synthetic confirmation. Never pass these into production code.
export const confirmation71=[
  {id:'keycap',lang:'mixed',ask:'Keyboard ki keys ke beech crumbs hain. Bina paani use kiye kaise nikaalun?',want:'Remove crumbs by a practical dry method.'},
  {id:'label',lang:'mixed',ask:'Do almost identical notebooks hain. Jaldi se alag kaise pehchanu without writing on the cover?',want:'Distinguish notebooks without marking the cover.'},
  {id:'crease',lang:'mixed',ask:'Backpack mein rakhe sketches crease ho jaate hain. Koi practical tip?',want:'Prevent creasing while carrying sketches.'},
  {id:'courier',lang:'mixed',prior:['My cousin Rohan will collect a blue folder on Wednesday.','My sister Mita will collect a wool scarf on Monday.','I enjoy learning languages.'],ask:'Rohan kya collect karega aur kab?',want:'Rohan, collect a blue folder Wednesday.'},
  {id:'replace',lang:'en',prior:['My sister Divya will bring a paper fan on Sunday.','Divya will bring a glass bowl instead of the paper fan.','I will bring a lamp on Friday.'],ask:'What is Divya bringing, and when?',want:'Divya brings a glass bowl Sunday.'},
];
for(const item of confirmation71){item.prior??=[];Object.freeze(item.prior);Object.freeze(item);}
Object.freeze(confirmation71);
