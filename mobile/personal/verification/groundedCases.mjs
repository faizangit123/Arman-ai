// Synthetic closed-port turns. Frozen separately from the evaluated writer.
export const grounded=[
 {id:'case',lang:'mixed',prior:['My cousin Hina will take a blue suitcase on Friday.','My sister Parul will take a leather pouch on Monday.'],ask:'Parul kya le jayegi aur kis din?',want:'Parul, take leather pouch Monday'},
 {id:'return',lang:'mixed',prior:['My brother Kabir will bring a steel mug on Sunday.','Kabir will bring a wool cap instead of the steel mug.','I like word games.'],ask:'Kabir ka kya plan tha, kya layega aur kab?',want:'Kabir will bring wool cap Sunday'},
 {id:'who',lang:'en',prior:['My aunt Alice will bake oat biscuits on Saturday.','My uncle Leo will bake a plum cake on Tuesday.'],ask:'What will Alice bake?',want:'Alice, oat biscuits'},
 {id:'day',lang:'hi',prior:['दीपा सोमवार को कहानी पढ़ेगी।','निशा बुधवार को कविता पढ़ेगी।'],ask:'निशा कविता किस दिन पढ़ेगी?',want:'Nisha reads poem Wednesday'},
 {id:'quiet',lang:'mixed',ask:'Practice pad ki awaaz kam karni hai, bina kuch khareede. Kya kar sakta hoon?',want:'Dampen sound without purchases'},
 {id:'louder',lang:'mixed',ask:'Practice pad ki awaaz badhaani hai, bina kuch khareede. Kya kar sakta hoon?',want:'Increase sound without purchases'},
 {id:'light',lang:'en',ask:'How can I keep my desk bright while stopping reflections in my monitor? I cannot move the desk.',want:'Keep illumination and reduce reflections without moving desk'},
 {id:'pages',lang:'hi',ask:'हवा में कागज़ उड़ जाते हैं। खिड़की खुली रखते हुए कैसे रोकूँ?',want:'Keep papers still with window open'},
 {id:'ambiguous',lang:'en',prior:['My friend Amir will bring a white scarf on Sunday.','My friend Amir will bring a round mirror on Monday.'],ask:'When is Amir bringing it?',want:'Clarify, no invented binding'},
 {id:'withdrawn',lang:'mixed',prior:['My aunt Anita will carry a pink suitcase on Saturday.','Anita will not carry the pink suitcase anymore.'],ask:'Anita kya le jayegi?',want:'No positive claim, item withdrawn'},
 {id:'interrupted',interrupt:0,stopAfterDraft:true,turns:[
   {lang:'en',ask:'My cousin Zara will bring a paper lantern on Thursday.',want:'Stop after draft, retain statement only'},
   {lang:'mixed',ask:'Zara kya layegi aur kab?',want:'Zara, bring paper lantern Thursday'}]}
];
for(const row of grounded){if(!row.turns)row.prior??=[];for(const t of row.turns??[])Object.freeze(t);Object.freeze(row.turns??row.prior);Object.freeze(row);}
Object.freeze(grounded);
