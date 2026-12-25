// Narrow five-way diagnostic. All questions require full spoken clauses.
const plan=(id,ask,...prior)=>Object.freeze({id,lang:'mixed',ask,prior:Object.freeze(prior)});
export const spokenPlans=Object.freeze([
  plan('J','Naina ka kya program hai, kis din kya le jayegi?',
    'Naina will carry a woven bag on Friday.','Ritu will carry a yellow scarf on Tuesday.'),
  plan('K','Kunal kya collect karega aur kab?',
    'Kunal will collect a desk lamp on Sunday.','Mira will collect a notebook on Monday.'),
  plan('L','Sara ka updated plan batao, kaunsi cheez aur kab?',
    'Sara will pack a glass bowl on Saturday.','Manu will pack a lunch box on Thursday.',
    'Sara will pack a steel cup instead of the glass bowl.'),
  plan('M','Raj ka kya plan tha, kis din kya deliver karenge?',
    'My cousin Raj will deliver a wooden shelf on Monday.','My uncle Prem will deliver a folding table on Friday.'),
  plan('N','Tina ne kab kya lana hai yaad hai?',
    'My sister Tina will bring a silk ribbon on Tuesday.','My brother Dev will bring a pencil on Sunday.'),
]);