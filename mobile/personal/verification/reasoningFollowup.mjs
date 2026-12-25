// A new panel for the integrated follow-up after the reason93 selector loss.
// Identical rubric. Grade both details for compound questions and keep
// the two short factual answers separate from the four continuous replies.
const events=['My friend Omar will collect a silver pendant on Tuesday.',
  'My friend Nira will collect a cotton shawl on Monday.',
  'Omar will collect a brass compass instead of the silver pendant.'];
const plans=['मीरा रविवार को पीली छतरी लाएगी।','श्रेया बुधवार को गुलाबी चादर लाएगी।',
  'मीरा रविवार के बजाय शुक्रवार को छतरी लाएगी।'];
const fixture=(id,lang,ask,prior=[])=>Object.freeze({id,lang,ask,prior:Object.freeze(prior)});
export const followup=Object.freeze([
  fixture('r','mixed','Omar ab kaunsi cheez collect karega aur kis din?',events),
  fixture('s','en','Which day did we settle on for Omar?',events),
  fixture('u','hi','श्रेया की चादर का रंग याद है?',plans),
  fixture('v','hi','मीरा अब किस दिन क्या लाएगी?',plans),
  fixture('w','mixed','Meri chai jaldi thandi ho jaati hai. Thermos nahi hai, garam kaise rakhun?'),
  fixture('y','en','How can I cool my tea more quickly without adding ice?'),
]);
