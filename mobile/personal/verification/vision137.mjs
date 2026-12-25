// Synthetic, private in-memory histories only. Never load from the app.
const example=(id,lang,ask,...prior)=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
export const trial=Object.freeze([
  example('V1','mixed','Unka plan kya hai, kis din kya laayengi?', 'My aunt Deepa will bring a cotton rug on Monday.', 'The movie was long.'),
  example('V2','en','Which session did I settle on?', 'I chose the morning session.', 'I changed my mind. I will take the evening session instead.'),
  example('V3','mixed','Bina glue lagaye poster ko desk pe flat kaise rakhu?'),
  example('V4','hi','रीना किस दिन क्या लाएगी?', 'Reena will bring a glass vase on Tuesday.', 'Mita will bring a blue folder on Sunday.'),
  example('V5','mixed','Maine kaunsa slot final kiya?', 'I picked the 2 pm slot.', 'I will take the 5 pm slot instead.'),
  example('V6','en','Why does a tiled floor feel cooler than a wool rug in one room?'),
  example('V7','mixed','Kavita kab aur kya pehnegi?', 'Kavita will wear a pink jacket on Saturday.', 'Kavita will wear it on Monday instead of Saturday.'),
  example('V8','en','Which bike did I choose?', 'I chose the folding bike over the mountain bike.'),
  example('V9','hi','बिना कील लगाए दीवार पर छोटी तस्वीर कैसे टांगूँ?'),
  example('V10','mixed','Tara mere liye kya aur kab laayegi?', 'My sister Tara will bring a silver chain on Wednesday.', 'Mira will bring a gold ring on Friday.'),
]);
export const hold=Object.freeze([
  example('R1','mixed','Woh kya aur kab denge?', 'My uncle Ravi will give a wooden box on Friday.', 'I love puzzles.'),
  example('R2','en','What lesson did I end up choosing?', 'I chose the dance lesson.', 'I decided to take the drawing lesson instead.'),
  example('R3','hi','सीमा कब क्या पहनेगी?', 'Seema will wear a green coat on Saturday.'),
  example('R4','mixed','Bina scissors ke gift wrap ko seedha kaise faadun?'),
  example('R5','en','Which clock did I select?', 'I selected the wall clock.'),
]);
