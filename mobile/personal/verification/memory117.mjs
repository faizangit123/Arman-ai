// Synthetic, disjoint inputs. Never imported into a runtime module.
const ask=(id,lang,ask,...prior)=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
const team=['Devika will bring a copper bottle on Saturday.','Nitin will bring a jute bag on Monday.'];
export const memory=Object.freeze([
  ask('M1','mixed','Devika kya laayegi aur kis din?',...team,'Devika will bring it on Wednesday instead of Saturday.'),
  ask('M2','en','What is Nitin bringing, and when?',...team,'Nitin will bring a canvas bag instead of the jute bag.'),
  ask('M3','mixed','Nitin bag kab laayega?',...team),
  ask('M4','hi','देविका क्या लाएगी और कब?',...team),
  ask('M5','mixed','Usey kya le jaana hai aur kab?', 'My sister Ruchi will carry a blue umbrella on Thursday.'),
  ask('M6','mixed','Garam chai ke cup se chashme pe dhund kyun jamti hai?'),
  ask('M7','mixed','Bina glue ke gift paper ko jagah pe kaise rakhu?'),
  ask('M8','en','How can I stop my door from slamming without drilling holes?'),
]);
export const hold=Object.freeze([
  ask('C1','mixed','Naman kya lekar aayega aur kab?', 'Naman will bring a velvet pouch on Tuesday.', 'Diya will bring a silk ribbon on Friday.', 'Naman will bring it on Sunday instead of Tuesday.'),
  ask('C2','hi','दीया क्या लाएगी?', 'Diya will bring a silk ribbon on Friday.'),
  ask('C3','mixed','Sneha ke gloves ka colour kya tha?', 'Sneha will wear red gloves on Thursday.'),
  ask('C4','mixed','Fridge se nikali bottle ke bahar paani kaise aa jaata hai?'),
  ask('C5','en','What will he take and on which day?', 'My brother Aman will take a wooden tray on Friday.'),
]);
