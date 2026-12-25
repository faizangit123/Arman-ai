// Disjoint five-way rotation, synthetic local histories only.
const turn=(id,lang,ask,...prior)=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
export const continuity=Object.freeze([
  turn('K1','hi','सोनल किस दिन क्या पहनेगी?', 'Sonal will wear a linen kurta on Wednesday.','Vani will wear a velvet dress on Friday.'),
  turn('K2','mixed','Dev kya lekar aayega aur kaun se din?', 'Dev will bring a copper bowl on Monday.', 'Dev will bring it on Thursday instead of Monday.'),
  turn('K3','en','Which seat did I pick earlier?', 'I picked the window seat rather than the aisle seat.'),
  turn('K4','mixed','Mez par papers pankhe se udte hain. Fan band kiye bina inhe kaise sambhalun?'),
  turn('K5','mixed','Unhone kya laane ka plan banaya tha, aur kab?', 'My aunt Preeti will bring a clay lamp on Friday.', 'The music was relaxing.'),
]);
