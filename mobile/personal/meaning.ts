import type {Selection,Tool} from './conversationPlan.ts';

export type Outcome='dialogue'|'exposure'|'itinerary'|'arrival'|'forecast'|'withdraw';
type Intent={outcome:Outcome;dependencies:Tool[];prohibited:boolean;readOnly:boolean;practical:boolean};
const noNet=/\bno (?:web|internet|network|online|lookup)\b|\b(?:do not|don't|don’t|never|without|stop)\s+(?:(?:ever|please|any|going|go|use|using|do|a|the)\s+)*(?:look(?:ing)?\b|search|web|online|internet|network|brows|check(?:ing)?\s+(?:anything|online))|(?:online|internet|search|lookup|वेब|ऑनलाइन).{0,25}(?:mat\b|nahi|मत|नहीं)|(?:mat\b|मत).{0,15}(?:dekho|खोज|देख|search)|offline only/i;
const mention=/\b(?:translat\w*|mean(?:s|ing)?|grammar|pronounc\w*|metaphor|idiom|quote|quotation|hypothetic\w*|pretend|imagine|story|poem|definition|fiction|define|matlab|anuvad)\b|अनुवाद|मतलब|कहानी|उदाहरण|कविता|["“”‘«»]|(?:^|\s)'[^']+'/iu;
const decline=/\b(?:just|only|bas|sirf)\s+(?:tell|answer|say|bata|batao)|\b(?:cancel|drop|skip|no|never|don't|do not)\s+(?:the |any |that |my )?(?:remind|notification|alert|alarm)|(?:alarm|remind\w*|yaad|याद|अलार्म).{0,20}(?:mat\b|nahi|मत|नहीं)|सिर्फ बताओ/i;
const decision=/\b(?:need|should|will|would|could|must|take|bring|carry|pack|wear|worth|chance|risk|expect|chahiye|padega|pad[e]?gi|lagega|zaroor|kya|leke|le ja|rakhu|lun|lu|hoga)\b|चाहिए|होगा|पड़ेग|क्या|लूँ|ले जाऊँ|सकता|रखूँ|\?/i;
const protection=/\b(?:umbrella|raincoat|waterproof\w*|poncho|parasol|dry|soak\w*|wet|drench\w*|chhat\w*|chata|bheeg\w*)\b|छात|भीग|गील|बरसाती/i;
const directWeather=/weather|forecast|\brain(?:s|ing|fall)?\b|बारिश|मौसम|baarish|mausam/i;
const request=/\b(?:can|should|would|could|will|do|need|how|is|am|shall|any|what|help|please|check|find|compare|take|kya|hoga|batao)\b|[?？]|क्या|कब|कैसे|होगा|बताओ/i;
const action=/\b(?:pay|book|buy|send|submit|save|remind|order|email|whatsapp|call|delete|schedule|cancel|write|register|give permission)\b|भेज|भुगतान|बुक करो|सेव करो/i;
const launch=/^(?:(?:please|can you|could you) )?(?:open|launch|start|close)\b/i;
export const excludedLookup=(s:string)=>noNet.test(s);
// An explanation can be one of several requested reads. Protect
// metalinguistic speech and discussions about actions separately.
const discussion=(s:string)=>mention.test(s)||/(?:\bexplain why\b|समझाओ)/iu.test(s)&&
  (action.test(s)||!/\b(?:my|mere|meri)\s+(?:private\s+|saved\s+|next\s+)?(?:notes|reminders?|meeting|appointment|calendar)\b|(?:मेरे|मेरी|मेरा)\s+(?:निजी\s+|अगली\s+)?(?:नोट्स|रिमाइंडर|बैठक|मीटिंग|कैलेंडर)/iu.test(s));
export const quotedRequest=(s:string)=>discussion(s)&&
  !/^(?:create|note|remember|write|save|append|search|find|send|message|email|text|set|add)\b/i.test(s);
// Conditional questions about an unspecified third party describe a
// situation. Keep them off private file and personal data executors.
const hypothetical=/^(?:why|when|where|how|what|under what conditions)\s+(?:would|might|could|should|does|do)\s+(?:someone|somebody|anyone|people|one|a person|a user)\b/iu;
export const discussionOnly=(s:string)=>discussion(s)||hypothetical.test(s.trim())||/^(?:what (?:is|are)|why (?:do|does)|how (?:do|does)|tell me about|कैसे काम)/i.test(s)&&!/\b(?:today|tomorrow|now|my)\b|आज|कल/i.test(s);
export const withdrawReminder=(s:string)=>decline.test(s);
export function considerMeaning(text:string,hasContext:boolean){
  return text.length>=5&&text.length<=420&&!action.test(text)&&!launch.test(text)&&!discussionOnly(text)&&!noNet.test(text)&&
    (request.test(text)||hasContext);
}
export function interpretNeed(text:string,prior:boolean,proposal?:Selection):Intent{
  const readOnly=decline.test(text);
  const result=(outcome:Outcome,dependencies:Tool[]=[],prohibited=false,practical=false):Intent=>
    ({outcome,dependencies,prohibited,readOnly,practical});
  if(noNet.test(text)||discussionOnly(text))return result('dialogue',[],true);
  const intent=proposal?.outcome;
  const evidence=proposal?.evidence?.trim()??'';
  const grounded=evidence.length>=4&&text.toLowerCase().includes(evidence.toLowerCase());
  const implied=grounded&&request.test(text)&&!action.test(text)&&proposal?.tools.includes('forecast')&&
    (intent==='exposure'||intent==='forecast')&&(prior||!!proposal.city);
  // Resolve purpose separately from lexical mentions of a provider. The
  // outcome grants at most a public read and never a calendar read or write.
  if((protection.test(text)&&decision.test(text))||implied)
    return result('exposure',['forecast'],false,true);
  if(prior&&readOnly)return result('withdraw',[]);
  if(prior&&directWeather.test(text)&&request.test(text)&&!action.test(text))return result('forecast',['forecast']);
  if(prior&&intent==='itinerary'&&grounded&&!action.test(text)&&request.test(text)){
    const mode=proposal?.tools.filter(t=>t==='rail'||t==='flight')??[];
    if(mode.length===1)return result('itinerary',mode);
  }
  return result('dialogue');
}
