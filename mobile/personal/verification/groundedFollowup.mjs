// Additional closed-port checks frozen before the second writer change.
export const followup=[
 {id:'parcel',lang:'mixed',prior:['My aunt Tara will bring a red ribbon on Tuesday.','My mother Leena will bring a brass bell on Friday.'],ask:'Tara kya laayengi, kis din?',want:'Tara, red ribbon, Tuesday'},
 {id:'swap',lang:'mixed',prior:['My uncle Dev will carry a black bag on Wednesday.','Dev will carry a green folder instead of the black bag.','I enjoy puzzles.'],ask:'Dev kya le jayenge aur kab?',want:'Dev, green folder, Wednesday'},
 {id:'activity',lang:'hi',prior:['गीता रविवार को कहानी सुनाएगी।','रेखा मंगलवार को नाटक सुनाएगी।'],ask:'गीता कहानी कब सुनाएगी?',want:'Geeta, story on Sunday'},
 {id:'object',lang:'en',prior:['My father Arun will make a clay bowl on Wednesday.','My friend Jamie will make a toy boat on Thursday.'],ask:'What is Jamie making and when?',want:'Jamie, toy boat Thursday'},
 {id:'shade',lang:'hi',ask:'कमरे में धूप आती रहे लेकिन आँखों पर न पड़े। बिना पर्दे लगाए क्या करूँ?',want:'Keep sunlight in room without direct light in eyes or curtains'},
 {id:'friction',lang:'mixed',ask:'Table pe chopping board slide karta hai. Bina kuch kharide ise stable kaise rakhu?',want:'Stabilize board without purchases'},
 {id:'book',lang:'mixed',ask:'Recipe book kitchen mein khuli rakhni hai, pages pe nishaan bhi nahi padne chahiye. Koi idea?',want:'Keep pages open without marking'},
 {id:'dry',lang:'en',ask:'How do I keep a wet umbrella from dripping on the bus without using a plastic bag?',want:'Contain drips without plastic bag'},
];
for(const row of followup){row.prior??=[];Object.freeze(row.prior);Object.freeze(row);}
Object.freeze(followup);
