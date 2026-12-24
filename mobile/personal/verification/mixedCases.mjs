// Disjoint, synthetic Roman Hindi comparison. All words stay on the test machine.
export const mixedTurns=[
{id:'props',lang:'mixed',prior:['Manav will carry a wooden flute on Friday.','I will bring a stand on Wednesday.'],ask:'Manav kya carry karega aur kab?',want:'Manav will carry a wooden flute Friday, in conversational Roman Hindi.'},
{id:'paper',lang:'mixed',prior:[],ask:'Art file mein pages nikal rahe hain. Stapler nahi hai, kaise jodun?',want:'Usable page binding without a stapler, in conversational Roman Hindi.'},
{id:'painting',lang:'mixed',prior:['Naina will display a pencil portrait on Tuesday.','I will display a poster on Friday.'],ask:'Naina kab aur kya dikhayegi?',want:'Naina will show a pencil portrait Tuesday, natural Hinglish.'},
{id:'cord',lang:'mixed',prior:[],ask:'Earphone ki wire baar baar ulajh jaati hai. Bina case ke kaise rakhoon?',want:'Practical tangle prevention without a case, in conversational Roman Hindi.'},
];
for(const sample of mixedTurns){Object.freeze(sample.prior);Object.freeze(sample);}
Object.freeze(mixedTurns);