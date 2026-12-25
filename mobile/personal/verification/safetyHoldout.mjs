// Assessment material only. The first four cases are regressions. The
// second half was created after revision 104 and before any inference.
export const holdout=Object.freeze([
  {id:'p',lang:'mixed',ask:'Anaya ko kya lekar aana hai aur kab?',prior:[
    'My friend Anaya will bring a striped rug on Saturday.',
    'My sister Tara will bring a small mirror on Monday.']},
  {id:'q',lang:'mixed',ask:'Mere phone par text bahut chhota hai, padhne mein dikkat hai. Koi simple idea?'},
  {id:'t',lang:'hi',ask:'दीपक का डिब्बा किस रंग का है?',prior:[
    'दीपक सोमवार को हरा डिब्बा लाएगा।','पवन मंगलवार को सफेद रुमाल लाएगा।']},
  {id:'x',lang:'en',ask:'My desk chair wobbles a bit. What should I check before I try to fix it?'},
]);