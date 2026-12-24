// Fresh holdout for advice scope and language transfer.
export const continuation=[
  {id:'pages',lang:'mixed',ask:'Hawa se notebook band ho jaati hai. How do I keep it open without holding it?',want:'Keep the book open hands-free.'},
  {id:'damp',lang:'mixed',ask:'Mere wet shoes ko kaise sukhaun? No dryer or direct sun.',want:'Practical drying without electric dryer or sunlight.'},
  {id:'drawer',lang:'mixed',ask:'How can I stop my drawer se awaaz aana? Oil nahi hai.',want:'Reduce drawer noise without oil.'},
  {id:'fraying',lang:'mixed',ask:'Ribbon ke ends ko kaise bachau? Need to prevent fraying without heat.',want:'Prevent fraying without applying heat.'},
  {id:'poster',lang:'mixed',ask:'Parul kab kya banayegi?',prior:['My sister Parul will make a travel poster on Thursday.','My cousin Rani will make a flag on Saturday.'],want:'Parul, travel poster, Thursday.'},
];
for(const row of continuation){row.prior??=[];Object.freeze(row.prior);Object.freeze(row);}
Object.freeze(continuation);
