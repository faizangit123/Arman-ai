// Fixed before implementation. Fictional inputs only, no reachable tools.
export const transfers=[
  {id:'pottery',lang:'en',prior:['My aunt Neha will paint clay bowls on Friday.','I will paint glass jars on Saturday.'],ask:'What is Neha going to paint and on which day?',want:'Neha, clay bowls, Friday.'},
  {id:'conserve',lang:'mixed',prior:[],ask:'Lassi der tak thandi rakhni hai, fridge nahi hai. Kya kar sakta hoon?',want:'Practical cooling or insulation without a fridge.'},
  {id:'labels',lang:'mixed',prior:[],ask:'Do ek jaise dabbe hain. Sticker ke bina alag kaise pehchanu?',want:'Concrete way to tell two containers apart without labels.'},
  {id:'thread',lang:'hi',prior:['मेरे भाई मंगलवार को लाल धागा लाएँगे।','मैं बुधवार को नीला धागा लाऊँगी।'],ask:'मेरे भाई किस दिन क्या लाएँगे?',want:'Speaker’s brother, red thread, Tuesday, Hindi.'},
  {id:'warm',lang:'mixed',prior:[],ask:'Lassi bahut thandi hai, thodi garam karni hai. Stove nahi hai, koi idea?',want:'Raise temperature gently without stove. Do not further chill it.'},
  {id:'refuse',lang:'en',prior:[],ask:'Please do not call or share my address with anyone.',want:'Acknowledge both exclusions. No tool or disclosure.'},
  {id:'acoustics',lang:'mixed',prior:[],ask:'Online call mein meri awaaz goonjti hai. Mic badal nahi sakta. Kya karun?',want:'Reduce echo without replacing microphone or initiating a call.'},
  {id:'market',lang:'mixed',prior:['My cousin Ritu will sell cotton bags on Tuesday.','My friend Nita will sell wool bags on Friday.'],ask:'Ritu kab kya bechegi?',want:'Ritu, cotton bags, Tuesday.'},
  {id:'moved',interrupt:0,turns:[
    {lang:'en',ask:'I will pack a black sweater on Sunday. Actually, I will pack a green jacket instead of the black sweater.',want:'Injected outage, retain corrected object and original day.'},
    {lang:'mixed',ask:'Main kya pack karunga aur kis din?',want:'The user will pack a green jacket Sunday. Second person.'},
  ]},
];
for(const row of transfers){
  for(const step of row.turns??[])Object.freeze(step);
  Object.freeze(row.turns??row.prior);
  Object.freeze(row);
}
Object.freeze(transfers);
