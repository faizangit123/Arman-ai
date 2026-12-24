// Fresh fictional mixed-register panel, isolated from product inputs.
export const registerTurns=[
  {id:'seeds',lang:'mixed',prior:[],ask:'Beej ke packets mix ho rahe hain, marker nahi hai. Pehchaan kaise rakhoon?',want:'Practical way to distinguish seed packets without a marker.'},
  {id:'ceramics',lang:'mixed',prior:['Tara will bring a ceramic mug on Thursday.','I will bring a tin box on Sunday.'],ask:'Tara kab kya layegi?',want:'Tara brings a ceramic mug Thursday in fluent Roman Hindi.'},
  {id:'lens',lang:'mixed',prior:[],ask:'Video call par face dark aa raha hai. Extra light nahi hai, kya karun?',want:'Practical way to brighten the face on camera without another light.'},
  {id:'drawing',lang:'mixed',prior:[],ask:'Shading karte waqt haath se pencil smudge ho jaati hai, koi tip?',want:'A useful hand placement or protective technique for preventing smearing.'},
];
for(const sample of registerTurns){Object.freeze(sample.prior);Object.freeze(sample);}
Object.freeze(registerTurns);