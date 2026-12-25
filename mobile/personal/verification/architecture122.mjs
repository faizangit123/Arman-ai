// Synthetic histories and disjoint confirmation. No Android or user data.
const turn=(id,lang,ask,...prior)=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
const plan=['Maya will bring a striped scarf on Thursday.', 'Kabir will bring a grey suitcase on Friday.'];
export const trial=Object.freeze([
  turn('A1','mixed','Maya kaun si cheez laayegi aur kab?',...plan,'Maya will bring it on Sunday instead of Thursday.'),
  turn('A2','hi','कबीर क्या लाएगा और किस दिन?',...plan),
  turn('A3','mixed','Usne kis din kya laana hai?','My cousin Mohit will bring a paper lantern on Wednesday.','I enjoyed the music.'),
  turn('A4','en','Which coach did I decide on earlier?', 'I chose the sleeper coach instead of the chair car.'),
  turn('A5','mixed','Kabir ke suitcase ka colour kya hai?',...plan),
  turn('A6','mixed','Bina pin lagaye meri recipe book ka page khula kaise rahega?'),
  turn('A7','en','What makes a metal bench feel colder than a wooden bench in the same garden?'),
  turn('A8','mixed','Maya ka naya plan batao.',...plan,'Maya will bring a silk shawl instead of the striped scarf.'),
]);
export const reserved=Object.freeze([
  turn('D1','mixed','Uske saath kya aayega aur kis din?', 'My brother Harsh will bring a brass bell on Saturday.', 'I like the design.'),
  turn('D2','hi','नैना क्या पहनेगी और कब?', 'Naina will wear a blue jacket on Tuesday.'),
  turn('D3','en','What day is Reva coming?', 'Reva will visit on Sunday.', 'Reva will visit on Tuesday instead.'),
  turn('D4','mixed','Bag mein rakhne par meri drawings mud jaati hain. Bina roll kiye unko kaise bachau?'),
]);
