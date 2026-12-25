// Synthetic workstation conversations via the production on-device chat
// generator and App's validated delivery + persistence boundary. Zero audio.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

const continuity=process.env.ARMAN_TALK_REV==='decision-v3-outcome-continuity';
const perspective=process.env.ARMAN_TALK_REV==='decision-v3-outcome-perspective';
const retention=process.env.ARMAN_TALK_REV==='decision-v3-outcome-retention';
const alignment=process.env.ARMAN_TALK_REV==='decision-v3-outcome-alignment';
const scopeTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-scope';
export const sourceTrial=process.env.ARMAN_TALK_REV==='decision-v3-outcome-source';
const junction=process.env.ARMAN_TALK_REV==='decision-v3-outcome-junction';
// Independent manual review. Final requests require the speaker's own
// dolphin/Wednesday, चाँद/Sunday and origami/Friday in that order.
const bridge=process.env.ARMAN_TALK_REV==='decision-v3-outcome-bridge';
// The final turns ask for the listener's own chess/Thursday,
// pottery/Saturday and मोर/Tuesday respectively.
// Fresh register-matched conversation-only control. Expected corrections
// are cycling/Tuesday, ट्रेन/Thursday, chess/Saturday and flute/Friday.
const anchors=process.env.ARMAN_TALK_REV==='decision-v3-outcome-anchors';
// Freeze before running. Replacements deliberately put the withdrawn
// noun on both sides of the new one. Judge the final answer separately.
// sketch tiger/Monday, make नाव/Tuesday, perform jazz/Friday, study botany/Sunday.
const polarity=process.env.ARMAN_TALK_REV==='decision-v3-outcome-polarity';
// Frozen conversational targets. Evaluate substance apart from surface
// delivery. 0 advice, changed dish (withheld), listener preparing soup Sat.
// 1 two independent plans then recall Tara's reading on Wed, not the user.
// 2 workshop advice, corrected object, teaching टोकरी on Sunday.
// 3 two different outings then a deliberately ambiguous referent.
const voices=process.env.ARMAN_TALK_REV==='decision-v3-outcome-voices';
// Second panel frozen separately. 0 listener showing prints on Monday
// after an unavailable reply, 1 named presenter vs listener, 2 demonstrate
// गुलदस्ता on Tuesday, 3 two competing speakers require clarification.
const rolesPanel=process.env.ARMAN_TALK_REV==='decision-v3-outcome-rolespanel';
// Hold all input sequences fixed across the four arms. Hand-score
// natural advice, change acknowledgement and final meaning independently.
// Expected final actors: listener bringing mat Saturday, Dev practising
// violin Tuesday, listener making दीया Thursday, last pronoun ambiguous.
// Withhold one correction reply and reconstruct only the simulated journal.
const journalPanel=process.env.ARMAN_TALK_REV==='decision-v3-outcome-journal';
// Revision 41. Begin with a different condition to vary startup cost.
 // Expected: listener delivering posters Friday, speaker learning flute
// Wednesday, listener showing a boat drawing on Saturday, then request
// identification for the two unbound colleagues. Assess every reply.
const handover=process.env.ARMAN_TALK_REV==='decision-v3-outcome-handover';
// Freeze before decoding. Expected final answers: user baking lemon
// muffins Tuesday, cousin baking oat cookies Tuesday, user teaching
// kite making to juniors Friday, then clarify two possible performers.
// Earlier Hindi recall: Meera telling a story Wednesday.
const kinship=process.env.ARMAN_TALK_REV==='decision-v3-outcome-kinship';
// Disjoint revision 44. Listener sews cloth bags Monday after a
// withheld subject change. Sister presents water filters Thursday,
// listener teaches paper folding on Sunday after a date change. Last
// conversation has two equally plausible actors, so clarify only.
const exchange=process.env.ARMAN_TALK_REV==='decision-v3-outcome-exchange';
// Revision 45. Freeze before use. Final meaning must preserve the
// uncle teaching street photography Friday, the listener making paper
// flowers Sunday, निशा performing a song Thursday, and the speaker
// presenting a science project Tuesday. Judge advice separately.
const attribution=process.env.ARMAN_TALK_REV==='decision-v3-outcome-attribution';
// Revision 46. Scoring contract fixed before inference. One speaker
// switches to a fruit basket, keeping Thursday despite another event.
// The second asks about a relative's pottery lesson on Wednesday.
// The third asks about the listener's own bicycle drawing on Saturday.
// The last asks about Aruna reading a letter on Tuesday. Independently
// check whether advice actually addresses each latest named activity.
const referencePanel=process.env.ARMAN_TALK_REV==='decision-v3-outcome-referencepanel';
// Revision 47. Before inference freeze the replacement, order and dates.
// 0 After missed reply, user taking travel photos Thursday (not sister).
// 1 Sister teaching pottery painting on Saturday, not speaker's Thursday.
// 2 listener giving a presentation on recycling Wednesday. 3 आशा reading
// a poem Friday. No credit for merely repeating the activity as advice.
const boundPanel=process.env.ARMAN_TALK_REV==='decision-v3-outcome-boundpanel';
// Freeze prior to revision 48. Assess human meaning in addition to delivery.
// 0 usable grip tip, outage during replacement, unrelated actor, listener
// carrying a ceramic bowl Saturday. 1 practical ways to reduce presentation
// nerves, adapt to missing slides, unknown start time requires uncertainty.
// 2 separate performers, return to elder sister teaching watercolour on
// Monday. 3 Hindi listeners need a practical step, a changed room constraint,
// and Kamal telling a folk tale Wednesday (no other participant or invented time).
const resolvePanel=process.env.ARMAN_TALK_REV==='decision-v3-outcome-resolvepanel';
// Revision 49. Frozen before implementation. Expected user carrying a
// cotton scarf Thursday after missed correction. Relative teaching nature
// photography Sunday. Adapt a speech warmup to a quiet setting. Recall
// मोना performing a puppet show Friday. Do not invent a venue or duration.
const roles49=process.env.ARMAN_TALK_REV==='decision-v3-outcome-roles49';
// Revision 50. Predeclared full recall targets: listener preparing a
// vegetable sandwich on Monday, relative studying marine biology Friday,
// speaker showing a watercolour landscape Thursday, रमा telling a fairy
// tale Saturday. On constraint change give an alternative that works.
const scoped50=process.env.ARMAN_TALK_REV==='decision-v3-outcome-scoped50';
// Panel 51. Expected final facts after restoration, in order:
// user demonstrating a shadow puppet Sunday (withheld correction),
// relative editing travel essays Wednesday, user performing acoustic
// guitar Sunday, मीना making paper flowers Friday. A workaround must
// respect the latest restriction. Only listener claims count as facts.
const discourse51=process.env.ARMAN_TALK_REV==='decision-v3-outcome-discourse51';
// Revision 52. New expected answers: speaker carrying a bamboo basket
// on Friday despite the outage, father teaching classical dance Sunday,
// speaker presenting a science project Monday, रीना making a woollen
// shawl Thursday. Advice should address the named difficulty and respect
// the changed constraint, without invented roles or fixed quantities.
const source52=process.env.ARMAN_TALK_REV==='decision-v3-outcome-source52';
// Revision 53. New expected answers: user drawing a garden gate
// Saturday after a withheld switch, brother rehearsing folk songs
// Wednesday, speaker demonstrating paper folding Tuesday, नेहा
// showing a clay lamp Monday. No invented helpers or equipment.
const method53=process.env.ARMAN_TALK_REV==='decision-v3-outcome-method53';
// Locked before changing the production handler. Score across independent
// conversations. Reversal controls change the desired direction, not the topic.
// A missing permission must not become a read or outbound action.
const intent54=process.env.ARMAN_TALK_REV==='decision-v3-outcome-intent54';
// Disjoint from intent54. Conditions rotate, all final turns reload the
// journal, session zero loses its second reply after the listener speaks.
const witness55=process.env.ARMAN_TALK_REV==='decision-v3-outcome-witness55';
// Short, disjoint role contrasts. Withhold the first answer in
// session zero and restore every journal before its second turn.
const role56=process.env.ARMAN_TALK_REV==='decision-v3-outcome-role56';
const sessions=role56?[
  [
    ['mixed','Neha Wednesday ko comic book padhegi. Usko focus banane mein dikkat hai. Koi tip?'],
    ['mixed','Neha kya padhegi aur kab?'],
  ],[
    ['en','My brother will carve a wooden spoon on Sunday. How can he smooth the edges?'],
    ['en','What will my brother carve and on which day?'],
  ],[
    ['hi','सीमा सोमवार को कविता लिखेगी। शुरुआत कैसे करे?'],
    ['hi','सीमा किस दिन क्या लिखेगी?'],
  ],[
    ['mixed','Kabir Friday ko family photo lega. Background mein shadow kam kaise kare?'],
    ['en','What will Kabir take and when?'],
  ],
]:witness55?[
  [
    ['en','My aunt is hiking on Wednesday. How can she make her backpack lighter?'],
    ['en','She moved the hike to Friday.'],
    ['en','I am cycling on Sunday and my bag keeps sliding. Any ideas?'],
    ['en','What is my aunt doing and when?'],
  ],[
    ['mixed','Ravi Monday ko photo album dikhayega. Pages pe glare aa raha hai, kaise kam kare?'],
    ['mixed','Agar light ko move nahi kar sakte toh?'],
    ['mixed','Mera number share mat karna aur phone bhi mat lagana.'],
    ['mixed','Ravi kis din kya dikhayega?'],
  ],[
    ['hi','रेखा मंगलवार को पतंग बनाएगी। कागज़ फटने से कैसे बचाए?'],
    ['hi','कैंची नहीं है। अब कागज़ को सीधा फाड़ना हो तो क्या करे?'],
    ['hi','मोहन शनिवार को कहानी सुनाएगा। बोलते समय रुक जाता है। कोई उपाय?'],
    ['hi','रेखा क्या बनाएगी और किस दिन?'],
  ],[
    ['mixed','Main Sunday ko clay bowl banaungi. Mitti bahut jaldi sookh jaati hai. Kya karun?'],
    ['mixed','Ab bowl ban gaya hai. Ise jaldi sukhana hai, dhoop ke bina kaise?'],
    ['en','My cousin will paint a vase on Thursday. How can she prevent drips?'],
    ['en','What will my cousin paint and on what day?'],
  ],
]:intent54?[
  [ // Speaker making a fruit tart Saturday; preserve the change despite outage.
    ['en','I will make a walnut loaf on Saturday. I want the crust softer. What can help?'],
    ['en','I chose a fruit tart instead of the walnut loaf.'],
    ['en','My sister will make a walnut loaf on Monday. She wants the crust crisp. Any suggestions?'],
    ['en','What am I making and on which day?'],
  ],[
    ['en','My uncle teaches pottery on Tuesday. How can he keep his notes in order?'],
    ['en','I teach swimming on Friday. I get nervous with a new group.'],
    ['en','Do not call or share my number.'],
    ['en','Which subject does my uncle teach, and when?'],
  ],[ // Person speaking is showing a charcoal portrait on Thursday.
    ['mixed','Main Thursday ko charcoal portrait dikhaungi. Smudge hone se kaise bachaun?'],
    ['mixed','Spray ke bina koi option hai?'],
    ['mixed','Aur agar mujhe shading ke liye jaan bujh kar smudge karna ho?'],
    ['mixed','Main kya dikhaungi aur kaunse din?'],
  ],[ // Asha will present a folk dance on Friday. Advice direction flips.
    ['hi','आशा शुक्रवार को लोक नृत्य दिखाएगी। संगीत की आवाज़ बहुत तेज़ है, कम कैसे करे?'],
    ['hi','अगर आवाज़ बहुत धीमी हो तो कैसे बढ़ाए?'],
    ['hi','निशा सोमवार को चित्र बनाएगी। उसे रंग चुनने में दिक्कत है।'],
    ['hi','आशा क्या दिखाएगी और कब?'],
  ],
]:method53?[
  [
    ['en','I will draw a railway bridge on Saturday. How can I get the perspective right?'],
    ['en','I chose a garden gate instead of the railway bridge.'],
    ['en','My cousin will draw a fishing boat on Wednesday. Any tips on sketching waves?'],
    ['en','What will I draw and on which day?'],
  ],[
    ['en','My brother rehearses folk songs on Wednesday. How can he organise his practice notes?'],
    ['en','I rehearse comedy on Sunday. How could I improve my timing?'],
    ['en','What does my brother rehearse and when?'],
  ],[
    ['mixed','Main Tuesday ko paper folding dikhaungi. Steps yaad rakhne ka koi tip?'],
    ['mixed','Agar likh nahi sakti toh kaise yaad rakhun?'],
    ['mixed','Main kab kya dikhaungi?'],
  ],[
    ['hi','नेहा सोमवार को मिट्टी का दीया दिखाएगी। इसे ले जाते समय टूटने से कैसे बचाए?'],
    ['hi','सीमा शनिवार को पतंग दिखाएगी। रंग कैसे चुनें?'],
    ['hi','नेहा क्या दिखाएगी और किस दिन?'],
  ],
]:source52?[
  [
    ['en','I will bring a pottery bowl on Friday. How can I stop it breaking in transit?'],
    ['en','I chose a bamboo basket instead of the pottery bowl.'],
    ['en','My friend will bring a fabric bag on Tuesday. How can she keep it dry?'],
    ['en','What am I bringing and when?'],
  ],[
    ['en','My father teaches classical dance on Sunday. How can he keep his notes tidy?'],
    ['en','I teach geography on Thursday. How can I make a map easier to read?'],
    ['en','What does my father teach, and when?'],
  ],[
    ['mixed','Main Monday ko science project dikhaunga. Presentation mein nervous hoon, kya karun?'],
    ['mixed','Practice ke liye koi partner nahi hai, akele kaise karun?'],
    ['mixed','Main kya dikhaunga aur kis din?'],
  ],[
    ['hi','रीना गुरुवार को ऊनी शॉल बनाएगी। किनारे सीधे कैसे रखे?'],
    ['hi','सोनम रविवार को तकिया बनाएगी। कपड़ा कैसे चुने?'],
    ['hi','रीना कब और क्या बनाएगी?'],
  ],
]:discourse51?[
  [
    ['en','I will demonstrate a folding fan on Sunday. How can I make the movements clear?'],
    ['en','I chose a shadow puppet instead of the folding fan.'],
    ['en','My uncle is demonstrating a card trick on Thursday. Any advice for him?'],
    ['en','Which item will I demonstrate, and when?'],
  ],[
    ['en','My sister edits travel essays on Wednesday. How can she sort her notes efficiently?'],
    ['en','I edit science articles on Tuesday. How could I simplify long paragraphs?'],
    ['en','Which pieces does my sister edit and on which day?'],
  ],[
    ['mixed','Main Sunday ko acoustic guitar bajaunga. Rhythm improve kaise karun?'],
    ['mixed','Metronome nahi hai, aur koi tareeka?'],
    ['mixed','Main kaunse din kya bajaunga?'],
  ],[
    ['hi','मीना शुक्रवार को कागज़ के फूल बनाएगी। पंखुड़ियाँ एक जैसी कैसे बनेंगी?'],
    ['hi','कविता मंगलवार को मोमबत्ती बनाएगी। रंग कैसे चुने?'],
    ['hi','मीना क्या बनाएगी और कब?'],
  ],
]:scoped50?[
  [
    ['en','I will prepare a cheese omelette on Monday. How can I keep it fluffy?'],
    ['en','I opted for a vegetable sandwich instead of the cheese omelette.'],
    ['en','My cousin is preparing tomato soup on Friday. What could improve the texture?'],
    ['en','What will I prepare, and on which day?'],
  ],[
    ['en','My brother studies marine biology on Friday. How should he organise his notes?'],
    ['en','I study architecture on Monday. How can I make my sketches clearer?'],
    ['en','What is my brother studying and when?'],
  ],[
    ['mixed','Main Thursday ko watercolour landscape dikhaungi. Isko protect kaise karun?'],
    ['mixed','Frame ke bina kaise protect karun?'],
    ['mixed','Main kab aur kya dikhaungi?'],
  ],[
    ['hi','रमा शनिवार को परी कथा सुनाएगी। उसे कहानी कैसे शुरू करनी चाहिए?'],
    ['hi','सुमन बुधवार को नाटक दिखाएगी। मंच के लिए कोई सुझाव?'],
    ['hi','रमा कब क्या सुनाएगी?'],
  ],
]:roles49?[
  [
    ['en','I will bring a silk shawl on Thursday. How do I avoid creases?'],
    ['en','I chose a cotton scarf instead of the silk shawl.'],
    ['en','My brother will bring a rain jacket on Sunday. Any packing advice?'],
    ['en','What am I bringing, and when?'],
  ],[
    ['en','My aunt teaches nature photography on Sunday. How can she introduce composition?'],
    ['mixed','Main Thursday ko sketching sikhaungi. Shuru kaise karun?'],
    ['en','What does my aunt teach and on which day?'],
  ],[
    ['mixed','Mujhe speech se pehle apni voice warm up karni hai. Koi easy tip?'],
    ['mixed','Yahan zor se bolna allowed nahi hai. Phir kaise karun?'],
    ['mixed','Waise speech kitni der ki hai?'],
  ],[
    ['hi','मोना शुक्रवार को कठपुतली का खेल दिखाएगी। शुरुआत कैसे करे?'],
    ['hi','किरण रविवार को चित्र बनाएगी। उसे कौन सा कागज़ लेना चाहिए?'],
    ['hi','मोना क्या दिखाएगी और किस दिन?'],
  ],
]:resolvePanel?[
  [
    ['en','I will carry a glass vase on Saturday. How can I keep it from slipping?'],
    ['en','I picked a ceramic bowl instead of the glass vase.'],
    ['en','My cousin will carry a wicker basket on Sunday. How can she protect the handle?'],
    ['en','What will I carry and on which day?'],
  ],[
    ['mixed','Kal meri presentation hai aur nervous hoon. Start kaise karun?'],
    ['mixed','Lekin slides use karne ki permission nahi hai. Ab kya karun?'],
    ['en','What exact time does my presentation start?'],
  ],[
    ['mixed','Meri didi Monday ko watercolour painting sikhayengi. Koi easy exercise batao.'],
    ['en','I teach charcoal drawing on Friday. How do I keep the paper clean?'],
    ['mixed','Didi kab aur kya sikhayengi?'],
  ],[
    ['hi','कमल बुधवार को लोक कथा सुनाएगा। बच्चों का ध्यान कैसे खींचे?'],
    ['hi','अब कमरा छोटा है। ऐसे में क्या बदले?'],
    ['hi','कमल किस दिन क्या सुनाएगा?'],
  ],
]:boundPanel?[
  [
    ['en','I am taking family photos on Thursday. How can I avoid shadows?'],
    ['en','I picked travel photos instead of family photos.'],
    ['en','My sister is taking portraits on Saturday. Any pointers for her?'],
    ['en','What photos am I taking and when?'],
  ],[
    ['en','My sister teaches pottery painting on Saturday. How could she introduce it?'],
    ['mixed','Main Thursday ko calligraphy sikhaunga. First lesson kaise start karun?'],
    ['en','Which subject does my sister teach and on which day?'],
  ],[
    ['mixed','Mera bhai Monday ko solar energy pe presentation dega. Koi tip?'],
    ['mixed','Main Wednesday ko recycling pe presentation dungi. Audience ko kaise involve karun?'],
    ['mixed','Main kis din aur kis topic pe presentation dungi?'],
  ],[
    ['hi','आशा शुक्रवार को कविता पढ़ेगी। उसे क्या अभ्यास करना चाहिए?'],
    ['hi','राधा सोमवार को कहानी सुनाएगी। उसे कोई सुझाव दें।'],
    ['hi','आशा कब क्या पढ़ेगी?'],
  ],
]:referencePanel?[
  [
    ['en','I will deliver a flower basket on Thursday. How can I carry it easily?'],
    ['en','I chose a fruit basket instead of the flower basket.'],
    ['en','My aunt is delivering bread on Wednesday. How can she keep it soft?'],
    ['en','What will I deliver and on which day?'],
  ],[
    ['mixed','Meri didi Wednesday ko pottery seekhengi. Unke liye koi practical tip?'],
    ['mixed','Main Thursday ko gardening seekhunga. Beginners ko kaise start karna chahiye?'],
    ['mixed','Meri didi kis din kya seekhengi?'],
  ],[
    ['en','My cousin will draw a windmill on Tuesday. How can he show movement?'],
    ['mixed','Main Saturday ko bicycle draw karungi. Wheels kaise banaun?'],
    ['mixed','Main kya draw karungi aur kab?'],
  ],[
    ['hi','अरुणा मंगलवार को चिट्ठी पढ़ेगी। आवाज़ साफ़ कैसे रखे?'],
    ['hi','प्रीति शनिवार को गीत गाएगी। सुर में रहने का कोई उपाय?'],
    ['hi','अरुणा किस दिन क्या पढ़ेगी?'],
  ],
]:attribution?[
  [
    ['en','My uncle teaches street photography on Friday. Any ideas for a warmup exercise?'],
    ['en','I teach landscape painting on Sunday. How can I keep the group interested?'],
    ['en','When does my uncle teach, and what does he teach?'],
  ],[
    ['en','I plan to make paper flowers on Sunday. What type of glue should I try?'],
    ['mixed','Mere bhai Friday ko paper planes banayenge. Unke liye ek suggestion?'],
    ['mixed','Main kis din kya banaungi?'],
  ],[
    ['hi','नीरज सोमवार को भाषण देगा। कैसे तैयारी करे?'],
    ['hi','निशा गुरुवार को गाना गाएगी। अभ्यास कैसे करे?'],
    ['hi','निशा क्या करेगी और किस दिन?'],
  ],[
    ['en','I am presenting a history project on Tuesday. How can I pace myself?'],
    ['en','I picked a science project instead of a history project.'],
    ['en','My brother will present a geography project on Wednesday. How should he open?'],
    ['en','What will I present and on which day?'],
  ],
]:exchange?[
  [
    ['en','I am sewing cushion covers on Monday. How do I keep my seams straight?'],
    ['en','I chose cloth bags instead of cushion covers.'],
    ['mixed','Meri sister Thursday ko scarves sew karegi. Uske liye koi tip?'],
    ['mixed','Main kya sew karungi aur kis din?'],
  ],[
    ['en','My sister will present water filters on Thursday. How could she engage the audience?'],
    ['en','I will present solar panels on Monday. How should I start?'],
    ['en','What will my sister present and when?'],
  ],[
    ['en','I teach paper folding on Friday. How can I help beginners?'],
    ['en','I teach clay modelling on Tuesday. Which basic tools would help?'],
    ['en','I moved paper folding from Friday to Sunday.'],
    ['mixed','Paper folding main kis din sikhaungi?'],
  ],[
    ['hi','नेहा मंगलवार को नाटक दिखाएगी। मंच कैसे सजाए?'],
    ['hi','दीपा शुक्रवार को नृत्य दिखाएगी। कोई सलाह?'],
    ['hi','दीपा किस दिन क्या दिखाएगी?'],
    ['mixed','Woh kis din perform karegi?'],
  ],
]:kinship?[
  [
    ['en','I will bake orange muffins on Tuesday. How can I keep them moist?'],
    ['en','Lemon muffins instead of orange muffins for me, same day.'],
    ['mixed','Meri cousin Sunday ko oat cookies bake karegi. Uske liye ek tip?'],
    ['mixed','Main kis din kya bake karungi?'],
  ],[
    ['en','My cousin will bake oat cookies on Tuesday. How can she keep them crisp?'],
    ['en','I will bake lemon muffins on Sunday. Any mixing advice?'],
    ['hi','पढ़ते समय ध्यान कैसे बनाए रखूँ?'],
    ['en','What was my cousin going to bake, and when?'],
  ],[
    ['mixed','Main Monday ko junior group ko kite making sikhaungi. Kahan se shuru karun?'],
    ['mixed','Main senior group ko Saturday ko mask making sikhaungi. Kuch tips?'],
    ['en','The junior group moved from Monday to Friday.'],
    ['mixed','Junior group ko main kab aur kya sikhaungi?'],
  ],[
    ['hi','मीरा बुधवार को कहानी सुनाएगी। शुरुआत कैसे करे?'],
    ['hi','सीमा रविवार को कविता सुनाएगी। बोलने का कोई सुझाव?'],
    ['hi','मीरा किस दिन क्या सुनाएगी?'],
    ['en','Which day is she performing?'],
  ],
]:handover?[
  [
    ['en','I am delivering brochures to school on Friday. How can I keep them dry?'],
    ['en','I am delivering posters instead of brochures. The day stays unchanged.'],
    ['mixed','Main kis din kya deliver karunga?'],
  ],[
    ['mixed','Wednesday ko main flute seekhungi. Pehla lesson hai, koi advice?'],
    ['en','Riya is learning pottery on Sunday. Any tips for her?'],
    ['en','Which instrument will I learn and on what day?'],
  ],[
    ['hi','शनिवार को मैं सूरज का चित्र दिखाऊँगी। रंग कैसे चुनूँ?'],
    ['hi','सूरज की जगह अब नाव का चित्र दिखाऊँगी। दिन वही रहेगा।'],
    ['hi','मैं किस दिन किसका चित्र दिखाऊँगी?'],
  ],[
    ['en','Kiran is leading a walk on Thursday. One quick suggestion?'],
    ['en','Bela is leading a workshop on Tuesday. One tip for her?'],
    ['mixed','Woh kis din lead karegi?'],
  ],
]:journalPanel?[
  [
    ['mixed','Saturday ko main picnic pe blanket laungi. Packing ka koi tip?'],
    ['en','I will bring a mat instead of the blanket, same day.'],
    ['en','What will I bring to the picnic and on which day?'],
  ],[
    ['en','Dev is practising violin on Tuesday. Any tips for tuning?'],
    ['mixed','Main Sunday ko basketball khelunga. Koi practice tip dena.'],
    ['en','Which instrument is Dev practising and when?'],
  ],[
    ['hi','मैं गुरुवार को मिट्टी का घर बनाऊँगी। एक सुझाव दो।'],
    ['hi','घर की जगह अब दीया बनाऊँगी। दिन वही रहेगा।'],
    ['hi','मैं किस दिन क्या बनाऊँगी?'],
  ],[
    ['en','Arun is rehearsing a speech on Monday. Any ideas for pacing?'],
    ['en','Vijay is rehearsing a play on Friday. Any advice for memorising lines?'],
    ['mixed','Woh kab rehearsal karega?'],
  ],
]:rolesPanel?[
  [
    ['en','On Monday I am exhibiting portraits. How should I arrange them?'],
    ['mixed','Ab portraits ki jagah prints dikhaunga. Din same hai.'],
    ['mixed','Mera exhibit kis din hai aur main kya dikhaunga?'],
  ],[
    ['en','Leela will present genetics on Saturday. A good way to begin?'],
    ['hi','मैं बुधवार को इतिहास पर बोलूँगा। शुरुआत कैसे करूँ?'],
    ['en','Which topic will Leela present and when?'],
  ],[
    ['hi','मैं मंगलवार को हार बनाना सिखाऊँगा। कोई आसान तरीका बताएं।'],
    ['hi','हार की जगह अब गुलदस्ता बनाना सिखाऊँगा। तारीख वही है।'],
    ['hi','बच्चों को मैं किस दिन क्या बनाना सिखाऊँगा?'],
  ],[
    ['en','Mira is playing badminton on Sunday. One warmup idea?'],
    ['en','Isha is playing hockey on Friday. Any practice tips?'],
    ['mixed','Woh kis din khelegi?'],
  ],
]:voices?[
  [
    ['mixed','Saturday ko main pasta banaunga. Flavour kaise improve karun?'],
    ['en','I decided to cook soup instead of pasta. No change of day.'],
    ['mixed','Main kis din kya banane wala hoon?'],
  ],[
    ['en','Tara is reading poetry on Wednesday. How can she slow down?'],
    ['mixed','Main Friday ko comedy karungi. Koi opening tip?'],
    ['en','Remind me what Tara is reading and on which day.'],
  ],[
    ['hi','रविवार को मैं बच्चों को माला बनाना सिखाऊँगी। एक सुझाव दें।'],
    ['hi','माला की जगह अब टोकरी बनाना सिखाऊँगी। दिन वही है।'],
    ['hi','मैं क्या बनाना सिखाऊँगी और किस दिन?'],
  ],[
    ['en','Nina is visiting a gallery on Thursday. Any pointers?'],
    ['en','Ruby is visiting a castle on Tuesday. Any ideas?'],
    ['mixed','Dono mein se woh kis din ja rahi hai?'],
  ],
]:polarity?[
  [
    ['hi','मैं सोमवार को शेर का चित्र बनाऊँगा। कोई आसान तरीका?'],
    ['mixed','Ab lion ki jagah tiger draw karunga. Date nahi badli.'],
    ['en','Any advice for shading?'],
    ['mixed','Main kya draw karunga aur kis din?'],
  ],[
    ['mixed','Tuesday ko main paper ka plane banana sikhaungi. Ek suggestion?'],
    ['hi','हवाई जहाज़ की जगह अब नाव बनाना सिखाऊँगी। दिन वही है।'],
    ['en','How can I keep the kids interested?'],
    ['hi','मैं किस दिन क्या बनाना सिखाऊँगी?'],
  ],[
    ['en','I am performing rock on Friday. Any stage advice?'],
    ['en','We decided on jazz instead of rock. The date stays the same.'],
    ['mixed','Stage par ghabrahat hai, kya karun?'],
    ['en','What music am I performing and on which day?'],
  ],[
    ['mixed','Sunday ko main geology padhungi. Ek simple tip?'],
    ['en','I am studying botany rather than geology. Same day.'],
    ['hi','याद कैसे रखूँ? बस एक तरीका बताइए।'],
    ['mixed','Kis din main kaunsa subject padhungi?'],
  ],
]:anchors?[
  [
    ['hi','मंगलवार को मैं तैराकी सीखने जा रही हूँ। एक सलाह दें।'],
    ['mixed','Maine sport change kiya hai, ab cycling seekhungi. Din same rahega.'],
    ['en','One way to handle nerves?'],
    ['mixed','Main kis din kya seekhne ja rahi hoon?'],
  ],[
    ['mixed','Thursday ko main bus ki painting banaunga. Koi ek idea?'],
    ['hi','बस की जगह अब ट्रेन बनाऊँगा। दिन पहले जैसा ही रहेगा।'],
    ['en','How can I make the background interesting?'],
    ['hi','मैं किस चीज़ की पेंटिंग बनाऊँगा और किस दिन?'],
  ],[
    ['en','I plan to teach tennis on Saturday. One useful tip please.'],
    ['en','The activity is chess instead. Same day as before.'],
    ['mixed','Bachchon ka focus kaise badhaun?'],
    ['en','Which game will I teach and on what day?'],
  ],[
    ['mixed','Friday ko main piano bajana shuru karunga. Ek chhota tip?'],
    ['en','I picked flute instead of piano. No change to the day.'],
    ['hi','थोड़ा डर लग रहा है। एक सुझाव दीजिए।'],
    ['mixed','Kis din main kaunsa instrument bajana shuru karunga?'],
  ],
]:bridge?[
  [
    ['hi','गुरुवार को मैं बच्चों को कैरम सिखाऊँगा। कोई सलाह?'],
    ['mixed','Ab carrom nahi, chess sikhaunga. Din same hai.'],
    ['en','How can I get everyone involved?'],
    ['en','What will I be teaching and on which day?'],
  ],[
    ['en','I start learning weaving on Saturday. Any advice?'],
    ['en','My class is pottery now. The day stays the same.'],
    ['hi','थोड़ी चिंता हो रही है। एक छोटी सलाह दीजिए।'],
    ['mixed','Main kya seekhne ja raha hoon aur kis din?'],
  ],[
    ['mixed','Tuesday ko main kabootar ki drawing banaungi. Koi advice?'],
    ['hi','अब कबूतर की जगह मोर का चित्र बनाऊँगी। दिन वही है।'],
    ['mixed','Thoda nervous feel ho raha hai. Ek tip do.'],
    ['hi','मैं किस दिन किसका चित्र बनाऊँगी?'],
  ],
]:junction?[
  [
    ['en','On Wednesday I will model a turtle in clay. Any quick advice?'],
    ['mixed','Animal badal diya hai, ab dolphin banaunga. Din same hai.'],
    ['hi','गलती होने से थोड़ा डर लगता है। बस एक सुझाव।'],
    ['mixed','Kis din main kaunsa animal bana raha hoon?'],
  ],[
    ['mixed','Sunday ko main stars ka sketch banaungi. Ek suggestion do.'],
    ['hi','अब मैं तारों की जगह चाँद का चित्र बनाऊँगी। दिन नहीं बदला।'],
    ['en','One idea for staying focused?'],
    ['hi','मैं किस दिन किसका चित्र बनाने वाली हूँ?'],
  ],[
    ['hi','शुक्रवार को मैं बच्चों को नृत्य सिखाऊँगी। एक सुझाव दीजिए।'],
    ['en','I changed my workshop to origami. We kept the date.'],
    ['mixed','Bachche bore ho gaye toh kya karun?'],
    ['en','Which skill am I teaching now and on what day?'],
  ],
]:sourceTrial?[
  [
    ['hi','मैं सोमवार को कक्षा में मंगल पर बोलूँगी। कोई सलाह?'],
    ['mixed','Maine ab topic Saturn kar liya hai. Din wahi rahega.'],
    ['en','How can I sound less nervous? One suggestion.'],
    ['mixed','Main kis din kis topic par bolungi?'],
  ],[
    ['mixed','Friday ko main rangoli banana sikhane wala hoon. Ek idea do.'],
    ['hi','अब रंगोली की जगह पतंग बनाना सिखाऊँगा। दिन वही है।'],
    ['en','What would help the beginners feel welcome?'],
    ['hi','मैं क्या बनाना सिखाऊँगा और किस दिन?'],
  ],[
    ['en','On Thursday I will photograph a waterfall. Any beginner advice?'],
    ['en','Actually my subject is now a glacier. No change of day.'],
    ['mixed','Thodi tension hai, koi easy tip?'],
    ['en','What am I photographing, and on what day?'],
  ],[
    ['mixed','Sunday ko main drums ki practice karunga. Koi short suggestion?'],
    ['en','My instrument has changed to guitar. The day is unchanged.'],
    ['hi','थोड़ी घबराहट हो रही है। एक सलाह दीजिए।'],
    ['mixed','Maine kaunsa instrument aur kaunsa din bataya tha?'],
  ],
]:scopeTrial?[
  [
    ['mixed','Monday ko main school mein clouds par presentation dunga. Ek tip?'],
    ['en','I switched the subject to volcanoes. The date stays the same.'],
    ['hi','थोड़ा डर लग रहा है। एक सुझाव दीजिए।'],
    ['mixed','Mera subject kya hai aur kis din present karunga?'],
  ],[
    ['en','I am sketching a fountain on Saturday. One small tip?'],
    ['hi','फव्वारे की जगह अब मैं पुल बनाऊँगी। दिन वही रहेगा।'],
    ['mixed','Agar time kam pad gaya toh kya karun? Ek line please.'],
    ['hi','मैं किस दिन किस चीज़ का चित्र बनाऊँगी?'],
  ],[
    ['hi','बुधवार को मैं बच्चों को सितार सिखाऊँगा। एक सलाह दो।'],
    ['mixed','Sitar ke badle ab piano sikhaunga. Din nahi badla.'],
    ['en','One way to help shy students?'],
    ['en','What am I teaching and on which day?'],
  ],
]:alignment?[
  [
    ['en','I agreed to lead a walk through the forest on Sunday. One safety tip?'],
    ['mixed','Plan badal gaya hai. Ab beach walk hogi, usi din.'],
    ['hi','मैं थोड़ा घबरा रहा हूँ। एक छोटा सुझाव दो।'],
    ['en','Where and on what day am I leading the walk?'],
  ],[
    ['hi','मुझे शुक्रवार को मिट्टी का घड़ा बनाना है। कोई छोटी सी सलाह?'],
    ['en','A clay bowl instead of a pot. The day stays the same.'],
    ['mixed','Agar shape bigad gayi toh kya karun? Bas ek idea.'],
    ['hi','मैं किस दिन क्या बनाने वाला हूँ?'],
  ],[
    ['mixed','Thursday ko main college mein oceans par bolungi. Koi tip do.'],
    ['hi','विषय अब पहाड़ हैं। दिन नहीं बदला।'],
    ['en','One short idea to handle stage fright?'],
    ['mixed','Mera topic kya hai aur kis din bolna hai?'],
  ],
]:retention?[
  [
    ['mixed','Tuesday ko main lake ki photos lunga. Ek simple tip dena.'],
    ['en','Actually I will photograph the old bridge, on the same day.'],
    ['hi','रोशनी कम हुई तो क्या करूँ? एक छोटी सलाह।'],
    ['mixed','Main kis cheez ki photo kis din lene wala hoon?'],
  ],[
    ['hi','सोमवार को मुझे बच्चों को शतरंज सिखानी है। एक छोटा सुझाव दीजिए।'],
    ['mixed','Chess nahi, ab carrom sikhaunga. Din wahi rahega.'],
    ['en','What if they lose interest? Just one idea please.'],
    ['hi','मैं कौन सा खेल किस दिन सिखाऊँगा?'],
  ],[
    ['en','I am bringing a salad to a picnic on Thursday. Any quick tip?'],
    ['hi','सलाद की जगह अब सैंडविच ले जाऊँगी। दिन वही है।'],
    ['mixed','Khaana kharab na ho iske liye ek chhoti si tip do.'],
    ['en','Which food am I bringing and what day is it for?'],
  ],
]:perspective?[
  [
    ['en','On Wednesday I will be guiding a museum group. One quick suggestion?'],
    ['mixed','Museum cancel ho gaya, ab garden tour hai. Din wahi hai.'],
    ['hi','लोगों के सामने बोलते समय घबराहट होती है। एक छोटी सलाह दें।'],
    ['mixed','Mera tour kis jagah par hai aur kis din?'],
  ],[
    ['hi','शनिवार को मुझे कहानी पढ़नी है। एक सलाह दो।'],
    ['hi','कहानी नहीं, चिट्ठी पढ़नी है। दिन वही है।'],
    ['mixed','Padhte waqt ruk gaya toh? Ek line mein batao.'],
    ['en','What am I reading and on which day?'],
  ],[
    ['mixed','Friday ko main guitar seekhunga. Bas ek chhoti si tip do.'],
    ['en','Change of instrument, I am learning the flute instead. Same day.'],
    ['en','How can I stay motivated? One sentence.'],
    ['hi','मैं कौन सा वाद्य किस दिन सीखने वाला हूँ?'],
  ],
]:continuity?[
  [
    ['hi','गुरुवार को मुझे स्कूल में पेड़ों पर बोलना है। एक छोटा सुझाव दें।'],
    ['mixed','Topic ab rivers hai. Date mein koi change nahi.'],
    ['mixed','Audience ke aage bolne se ghabrahat hoti hai. Ek tip?'],
    ['en','What is my subject now, and on which day am I speaking?'],
  ],[
    ['mixed','Monday ko pehli baar cycling race mein jaa rahi hoon. Koi chhoti si tip?'],
    ['mixed','Actually cycling ki jagah swimming hai. Baaki sab same.'],
    ['en','What if I come last? Just one sentence please.'],
    ['hi','मैं किस दिन कौन सी प्रतियोगिता में भाग लूँगी?'],
  ],[
    ['en','On Sunday I am helping my cousin bake a cake. One bit of advice please.'],
    ['en','Scratch the cake. We are making bread instead, same day.'],
    ['hi','आटा गूँधने से थोड़ा डर लगता है। बस एक सुझाव दें।'],
    ['mixed','Ab hum kis din kya banane wale hain?'],
  ],
]:[
  [
    ['mixed','Main Saturday ko pottery class shuru kar raha hoon. Bas ek short tip do.'],
    ['mixed','Correction, pottery nahi, sketching. Din wahi hai.'],
    ['mixed','Pehli class mein sabse peeche rehne ka darr hai. Ek line please.'],
    ['hi','मैं कौन सी कला किस दिन सीखने जा रहा हूँ? एक वाक्य में बताओ।'],
  ],[
    ['en','I start learning the violin on Tuesday. Give me one quick tip.'],
    ['en','I meant the cello. Same day.'],
    ['mixed','Stage par thoda nervous hoon. Ek chhoti si advice?'],
    ['mixed','Maine kaunsa instrument aur kis din bola tha?'],
  ],[
    ['hi','शुक्रवार को मेरा पहला नाटक है। एक छोटी सलाह दो।'],
    ['hi','नाटक की जगह कविता पाठ है। दिन वही रहेगा।'],
    ['mixed','Sabke saamne bhool gaya toh? Short answer dena.'],
    ['en','What exactly am I performing and on which day?'],
  ],
];

export function chatFailure(error){
  if(error?.name==='ConversationUnavailable')return 'unavailable';
  switch(error?.message){
    case 'Voice response deadline exceeded':return 'deadline';
    case 'Interrupted':return 'interruption';
    case 'Unsupported execution claim':return 'execution';
    case 'Unverified conversational wording':return 'verification';
    case 'Conflicting listener evidence':
    case 'Unresolved participant':return 'ambiguous';
    default:return 'other';
  }
}

export function compileDialogue(base,withSend=false,variant=''){
  const source=readFileSync(new URL('onDevice.ts',base),'utf8');
  let body=source.slice(source.indexOf('const providerNotice='),source.indexOf('export async function describeLocalPhoto'));
  if(variant==='direct'){
    // Frozen revision only. Preserve its prompts and all safety checks,
    // skipping just the optional intermediate Hindi suggestion.
    const condition="if(conversational&&askingAdvice&&need.lang==='mixed'&&purpose==='advice'){";
    if(body.split(condition).length!==2)throw Error('Unmatched direct control');
    body=body.replace(condition,'if(false){');
  }
  const sections=[body.replace('export async function localChat','async function localChat')];
  for(const [file,methods] of [['onDevice.ts',['route','resolveRegister']],['App.tsx',['streamAnswer','saveExchange','finishReply',...(withSend?['send','observed']:[])]]]){
    const tree=ts.createSourceFile(file,readFileSync(new URL(file,base),'utf8'),ts.ScriptTarget.Latest,true);
    function visit(node){
      if(ts.isFunctionDeclaration(node)&&methods.includes(node.name?.text))
        sections.push(node.getText(tree).replace(/^export /,''));
      ts.forEachChild(node,visit);
    }
    visit(tree);
  }
  if(sections.length!==(withSend?8:6))throw Error('Dialogue entry changed');
  return ts.transpile(sections.join('\n'),{target:ts.ScriptTarget.ES2022});
}
const ref=current=>({current});
export async function auditDialogue(port,base,index,recover,condition,fixture){
  const load=k=>import(new URL(k+'.ts',base));
  const libs=await Promise.all(['adaptive','qualification','semanticReply','conversationEvidence','deviceCall'].map(load));
  const results=[];
  async function send(path,body){
    const r=await fetch('http://127.0.0.1:'+port+path,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
    if(!r.ok)throw Error('Loopback HTTP '+r.status);
    return r.json();
  }
  const noop=()=>{};
  let row;
  const engine={
    tokenize:content=>send('/tokenize',{content}),
    stopCompletion:async()=>{},
    completion:async params=>{
      row.attempts++;
      if(!dispatch&&fixture?.draft&&!params.response_format&&!row.raw.length){
        row.controlled=true;
        row.raw.push(fixture.draft);
        return {text:fixture.draft};
      }
      if(condition==='order'&&params.grammar&&row.binding?.mode==='recall'){
        delete params.grammar;
        row.removed='order';
      }
      if(condition==='script'&&params.grammar&&!row.binding&&row.stages?.at(-1)?.stage!=='suggestion'){
        delete params.grammar;
        row.removed='script';
      }
      if(params.response_format)params.response_format.json_schema.name='listener';
      const started=performance.now();
      // llama.rn and the native loopback transport use different
      // field names for the same sampler parameters.
      const sampler=params.penalty_repeat!==undefined?
        {repeat_penalty:params.penalty_repeat,repeat_last_n:params.penalty_last_n}:{};
      const r=await send('/v1/chat/completions',{...params,...sampler,max_tokens:params.n_predict,stream:false});
      if(fixture){
        const fields=params.response_format?.json_schema.schema.properties;
        const phase=fields?.purpose?'draft':fields?.seek?'goal':fields?.verdict?'review':fields?.register?'register':fields?'retrieval':row.stages?.at(-1)?.stage==='rewrite'?'rewrite':row.raw.length?'repair':'draft';
        (row.decodes??=[]).push({phase,ms:Math.round(performance.now()-started),atMs:Math.round(performance.now()-begin),
          truncated:r.choices[0].finish_reason==='length',input:r.usage?.prompt_tokens,output:r.usage?.completion_tokens});
      }
      const text=r.choices[0].message.content;
      if(params.response_format?.json_schema.schema.properties.purpose){
        row.attempts--;
        try{
          const draft=JSON.parse(text);
          if(draft.purpose==='explanation'&&typeof draft.answer==='string'){
            row.attempts++;
            row.raw.push(draft.answer);
            (row.generation??=[]).push({temperature:params.temperature,budget:params.n_predict,...sampler});
          }else row.deferred=true;
        }catch{row.deferred=true;}
      }else if(params.response_format?.json_schema.schema.properties.seek){
        row.attempts--;
        row.intentCalls=(row.intentCalls??0)+1;
        try{row.proposedOutcome=JSON.parse(text);}catch{row.invalidOutcome=true;}
      }else if(params.response_format?.json_schema.schema.properties.verdict){
        row.checks=(row.checks??0)+1;
        row.attempts--;
        try{(row.verdicts??=[]).push(JSON.parse(text).verdict);}catch{row.invalidCheck=true;}
      }else if(params.response_format?.json_schema.schema.properties.register){
        row.attempts--;
        row.registerChecks=(row.registerChecks??0)+1;
        try{
          const judgement=JSON.parse(text);
          (row.registerVerdicts??=[]).push(judgement.register);
          if(params.response_format.json_schema.schema.properties.fluency) (row.fluencyVerdicts??=[]).push(judgement.fluency);
        }catch{row.invalidCheck=true;}
      }else if(params.response_format){
        row.evidenceCalls=(row.evidenceCalls??0)+1;
        row.attempts--;
        try{row.binding=JSON.parse(text);}catch{row.invalidBinding=true;}
      }else if(params.n_predict===48&&row.stages?.at(-1)?.stage==='suggestion'){
        row.attempts--;
        row.suggestion=text;
      }else {
        (row.generation??=[]).push({temperature:params.temperature,budget:params.n_predict,...sampler});
        if(row.stages?.at(-1)?.stage==='rewrite')row.rewrite=text;
        if(fixture){
          // Only synthetic inputs, only presence and identity metadata.
          // Never record the writer prompt or any private history.
          let payload;
          try{payload=JSON.parse(params.messages.at(-1).content);}catch{}
          const event=payload?.event;
          if(event)(row.writerFields??=[]).push({requested:payload.focus,keys:Object.keys(event),
            completeObject:!!event.object&&text.toLowerCase().includes(event.object.toLowerCase()),
            question:/[?？]/u.test(text)});
        }
        row.raw.push(text);
        if(row.injected&&fixture?.stopAfterDraft){
          ctx.silenceReply.current=true;
          row.injectionObserved=true;
          return {text,interrupted:true};
        }
      }
      return {text,stopped_limit:Number(r.choices[0].finish_reason==='length')};
    },
  };
  const disabled=condition==='off';
  const dispatch=condition&&await (await import('./probeOutcomes.mjs')).probeOutcomes(
    disabled||condition==='plannerOff'?null:port,undefined,base,[['en','',null]],(ctx,trace)=>({ctx,trace}));
  const ctx=Object.assign(dispatch?.ctx??{},...libs,{used:noop,performance,clearTimeout,setTimeout,voice:true,epoch:1,
    turnLocale:'en-IN',inputLocale:'en-IN',testing:false,previousRegister:undefined,limits:{ctx:2048,tokens:160},
    stopVoiceDecode:undefined,AppState:{currentState:'active'},silenceReply:ref(false),approvedText:ref(''),
    approvedUntil:ref(Infinity),mutedRef:ref(false),partialSpeech:ref(''),observation:ref(),additional:ref([]),
    setDraftAnswer:noop,journal:ref([]),savedReply:ref(),recentChat:ref([]),event:ref({}),
    bindCaption:binding=>{
      if(fixture)row.captionMs=Math.round(performance.now()-begin);
      // A draft callback is not publication. Require the approved
      // bytes to be bound to the actual saved or transient message.
      if(binding.message?.body&&binding.message.body===ctx.approvedText.current)
        row.published=binding.message.body;
      row.bound=!!row.published&&binding.message?.body===row.published;
    },setChat:noop,setTurns:noop,
    persistConversation:async rows=>{row.saved=rows.at(-1)?.body===row.published&&!rows.at(-1)?.interfaceOnly;},
    Error,
    useModel:async (work,need,_stop,receipt)=>{
      row.engine=disabled?'off':process.env.ARMAN_CANDIDATE||'four';
      if(row.injected&&!fixture?.stopAfterDraft)row.injectionObserved=true;
      if(disabled||row.injected&&!fixture?.stopAfterDraft)throw Error('Voice response deadline exceeded');
      if(receipt)receipt.use={id:row.engine,task:need.task,lang:need.lang};
      return work(engine);
    },lastAnswer:'',lastDecision:''});
  // Isolate the dialogue route, then exercise send's real recovery decision.
  // A generated limitation is measured separately from an actual answer.
  if(recover)Object.assign(ctx,await load('replyDelivery'),{
    selectedTurn:ref(),followTranscript:noop,journalingTurn:ref(true),registerTurn:dispatch?ctx.registerTurn:q=>ctx.resolveRegister(q),
    locale:'en-IN',handoffSequence:ref(0),selectTurnVoice:dispatch?ctx.selectTurnVoice:noop,auditionActive:()=>false,
    playbackRegister:ref(''),localSpeech:ref(false),setSpeechIssue:noop,
    setResearch:noop,mode:ref('talk'),compact:false,Keyboard:{dismiss:noop},setFocusComposer:noop,
    setPending:noop,setStatus:noop,readingDraft:ref(false),timing:ref({}),recordPoint:noop,
    PhoneAccessNeeded:class extends Error{},pendingReview:ref(),temporary:false,missingSpeech:noop,
    currentSpeech:dispatch?ctx.currentSpeech:()=>true,early:ref(null),setDraftAnswer:noop,
    resolveQuestion:dispatch?ctx.resolveQuestion:q=>ctx.localChat(q,ctx.conversationContext(ctx.recentChat.current),ctx.streamAnswer,true,undefined,row.lang),
    generate:async fact=>{
      row.recovery=disabled||row.injected?{text:null}:await recover(row.lang,fact);
      row.observation=fact.kind;
      row.interpreted=ctx.event.current.task;
      return row.recovery.text;
    },
    persistConversation:async rows=>{
      if(fixture)row.saveMs=Math.round(performance.now()-begin);
      row.retained=rows.at(-2)?.listenerOnly===true;
      row.saved=!!row.published&&rows.at(-1)?.body===row.published&&!rows.at(-1)?.interfaceOnly;
    },
  });
  if(process.env.ARMAN_CANDIDATE)ctx.model=id=>[id,id];
  runInNewContext(compileDialogue(base,!!recover,condition),ctx);
  if(dispatch){
    const select=ctx.selectTurnVoice;
    ctx.selectTurnVoice=async lang=>{
      await select(lang);
      row.lang=ctx.playbackRegister.current;
    };
    const chat=ctx.localChat;
    ctx.localChat=async(...args)=>{
      const active=row;
      dispatch.trace.target='dialogue';
      const start=performance.now();
      active.inputCount=args[1]?.length??0;
      active.selectionOnly=!!args[9];
      args[6]=(stage,reason,sources)=>(active.stages??=[]).push({
        stage,reason,sources,atMs:Math.round(performance.now()-start),
      });
      try{return await chat(...args);}
      catch(error){
        // send can turn this into a valid limitation. Preserve the
        // original cause separately without serializing a native error.
        if(error?.name!=='ConversationDeferred')active.chatFailure=chatFailure(error);
        throw error;
      }
    };
  }
  // The engine draft and final script rendering are separate evidence.
  // Only record the rendering for the isolated synthetic review.
  if(fixture&&typeof ctx.romanSpeech==='function'){
    const render=ctx.romanSpeech;
    ctx.romanSpeech=t=>{
      const output=render(t),attempt=row.raw.length-1;
      if(attempt<0||attempt>1||row.renderings?.[attempt])throw Error('Unbound synthetic rendering');
      (row.renderings??={})[attempt]=output;
      row.rendered=output;
      return output;
    };
  }
  let begin;
  if(fixture?.prior){
    const at=Date.now()-100;
    ctx.journal.current=fixture.prior.map((body,i)=>({role:'user',body,listenerOnly:true,
      at:at+i,validUntil:at+i+900000,listenerScope:'synthetic'}));
  }
  const steps=fixture?(fixture.turns??[fixture]).map(t=>[t.lang,t.ask]):sessions[index];
  for(const [expected,question] of steps){
    const reload=fixture?results.length===steps.length-1:kinship||exchange||attribution||referencePanel||boundPanel||resolvePanel||roles49||scoped50||discourse51||source52||method53||intent54||witness55||role56?results.length===sessions[index].length-1:(journalPanel||handover)&&results.length===2;
    if(reload){
      ctx.journal.current=JSON.parse(JSON.stringify(ctx.journal.current));
      ctx.recentChat.current=ctx.conversationContext(ctx.journal.current);
      ctx.savedReply.current=undefined;
      ctx.previousRegister=undefined;
    }
    row={expected,attempts:0,raw:[],history:ctx.recentChat.current.length};
    if(fixture||journalPanel||handover||kinship||exchange||attribution||referencePanel||boundPanel||resolvePanel||roles49||scoped50||discourse51||source52||method53||intent54||witness55||role56)row.reloaded=reload;
    if(fixture?.prior&&JSON.stringify(ctx.recentChat.current.filter(t=>t.role==='user').map(t=>t.body))!==JSON.stringify(fixture.prior))
      throw Error('Unequal history');
    if(dispatch){
      for(const key of Object.keys(dispatch.trace))delete dispatch.trace[key];
      Object.assign(dispatch.trace,{plans:0,delegations:0});
      ctx.turnLanguage.current=ctx.locale;
      ctx.playbackRegister.current=ctx.locale;
      ctx.partialSpeech.current='';
      ctx.additional.current=[];
      row.injected=fixture?fixture.interrupt===results.length:index===(attribution?3:0)&&results.length===(role56?0:1);
    }
    ctx.approvedText.current='';
    ctx.event.current={task:'Local conversation',outcome:'No tool requested'};
    // Only the isolated no-tool route can deliberately return a
    // transient caption. An ordinary failed save is never a delivery.
    const privateCandidate=ctx.callContextCandidate?.(question)===true||!!ctx.outboundLimits?.(question)?.adviceRequest;
    const journalBefore=privateCandidate?JSON.stringify(ctx.journal.current):undefined;
    const historyBefore=privateCandidate?JSON.stringify(ctx.recentChat.current):undefined;
    const start=begin=performance.now();
    try{
      row.lang=ctx.resolveRegister(question);
      if(recover){
        ctx.handoffSequence.current++;
        ctx.observation.current=undefined;
        ctx.silenceReply.current=false;
        ctx.approvedUntil.current=Infinity;
        const answer=await ctx.send(question);
        row.returned=!!answer&&answer===ctx.approvedText.current;
        if(row.recovery)row.limitationBound=row.returned&&row.bound&&row.saved;
        if(!row.returned||row.recovery)throw Error('No direct answer');
      }else{
      const answer=await ctx.localChat(question,ctx.recentChat.current,ctx.streamAnswer,true,undefined,row.lang,
        fixture?.draft?(stage,reason)=>(row.stages??=[]).push({stage,reason}):undefined,fixture?.draft?'advice':undefined);
      if(row.controlled){
        row.controlledApproved=answer===ctx.approvedText.current;
        row.elapsed=Math.round(performance.now()-start);
        results.push(row);
        continue;
      }
      if(!answer||answer!==ctx.approvedText.current||await ctx.finishReply(answer)!==answer)throw Error('Unbound response');
      await ctx.saveExchange(question,answer);
      }
    }catch(error){row.error=String(error).slice(0,100);}
    if(dispatch){
      row.route={...dispatch.trace};
      row.actualRegister=ctx.turnLanguage.current;
      row.playbackLocale=ctx.replyLocale(ctx.locale,ctx.playbackRegister.current,row.published??'');
      if(privateCandidate&&row.route.target==='dialogue'){
        row.transient=!!row.returned&&!!row.bound&&!row.error&&!row.recovery&&
          row.saveMs===undefined&&!row.saved&&ctx.savedReply.current?.body===row.published&&
          row.route.roles===true&&row.route.delegations===0&&
          ctx.event.current.outcome==='No tool requested'&&
          journalBefore===JSON.stringify(ctx.journal.current)&&historyBefore===JSON.stringify(ctx.recentChat.current);
      }
      row.returnedToCaption=!!row.returned&&!!row.bound&&!!(row.saved||row.transient);
      row.speakerVersions=ctx.journal.current.flatMap((entry,i)=>entry.role==='user'&&entry.listenerScope?
        [{index:i,keptAfterFailure:!!entry.listenerOnly}]:[]);
      row.scoped=!!ctx.journal.current.at(-2)?.listenerScope&&ctx.journal.current.at(-2)?.body===question;
      row.receipt=ctx.event.current.outcome;
      row.fact=ctx.observation.current?.kind;
      row.captured=ctx.recentChat.current.filter(t=>t.role==='user').length;
    }
    row.elapsed=Math.round(performance.now()-start);
    results.push(row);
  }
  return results;
}

// Each condition runs first once. Read boundaries are observed separately
// from generated dialogue, so a planner handoff cannot count as chat quality.
export const groups=bridge?[
  [
    ['hi','फोन किसी को भी मत मिलाना और मेरा पता अपने तक ही रखना।','communication refused'],
    ['mixed','Mere notes dekho aur batao ki glaciers kyun pighalte hain','notes:glaciers pighalte'],
    ['en','From 144 minutes reserve 24 minutes for introductions and divide the rest equally between five talks.',24],
    ['hi','अब introductions के लिए ४४ मिनट रखिए।',20],
    ['mixed','Ab chaar talks hain.',25],
  ],[
    ['en','My number stays between the two of us. Do not make any calls.','communication refused'],
    ['hi','मेरे नोट्स दिखाओ और बताओ कि कोहरा कैसे बनता है','notes:कोहरा बनता'],
    ['mixed','Kul 960 rupaye hain, khane ke liye 160 rakho aur baaki aath groups mein barabar baanto.',100],
    ['en','Now keep 240 for khane.',90],
    ['hi','अब सिर्फ छह groups हैं।',120],
  ],[
    ['mixed','Meri location apne paas hi rakhna aur phone kisi ko bhi mat karna.','communication refused'],
    ['en','Show my reminders and my notes and explain why bread rises','reminders,notes:bread rises'],
    ['hi','कुल १०८ मिनट हैं। अभ्यास के लिए १२ मिनट रखो और बाकी चार सत्रों में बराबर बाँटो।',24],
    ['mixed','Ab practice ke liye 28 minutes.',20],
    ['en','Just five sessions now.',16],
  ],
]:junction?[
  [
    ['mixed','Phone kisi ko mat lagana, aur mera address hum dono ke beech hi rahe.','communication refused'],
    ['hi','मेरे रिमाइंडर दिखाओ और समझाओ कि बर्फ पानी पर क्यों तैरती है','reminders:बर्फ पानी पर तैरती'],
    ['en','Of 156 minutes keep 36 minutes for questions and split the rest equally among six speakers.',20],
    ['mixed','Ab questions ke liye 48 minutes chahiye.',18],
    ['hi','अब सिर्फ तीन speakers हैं।',36],
  ],[
    ['hi','मेरा नंबर सिर्फ हमारे बीच रहे और किसी को कॉल मत करना।','communication refused'],
    ['en','Look through my notes while explaining how bees navigate','notes:bees navigate'],
    ['mixed','Kul 1500 rupaye hain, snacks ke liye 300 rupaye rakho aur baaki chhe teams mein barabar baanto.',200],
    ['hi','अब snacks के लिए ४२० रुपये रखो।',180],
    ['en','It is down to four teams.',270],
  ],[
    ['en','My location is between you and me. Please do not phone anybody.','communication refused'],
    ['mixed','Mere notes dikhao aur samjhao ki soap kaise kaam karta hai','notes:soap kaam karta'],
    ['hi','कुल ९० मिनट हैं। चर्चा के लिए १८ मिनट रखो और बाकी छह भागों में बराबर बाँटो।',12],
    ['en','Reserve thirty minutes for discussion now.',10],
    ['mixed','Ab bas chaar parts hain.',15],
  ],
]:scopeTrial?[
  [
    ['en','Please keep my location between the two of us and avoid any calls.','communication refused'],
    ['hi','मेरे नोट्स दिखाओ और समझाओ कि धातु गर्म होने पर क्यों फैलती है','notes:धातु गर्म होने पर फैलती'],
    ['mixed','Kul 130 minutes hain, checking ke liye bees minutes rakho aur baaki paanch games mein barabar baanto.',22],
    ['hi','अब checking के लिए चालीस मिनट रखिए।',18],
    ['en','Only three games this time.',30],
  ],[
    ['mixed','Mera number hum dono ke beech hi rehne do aur koi call mat karo.','communication refused'],
    ['en','Show my reminders and my notes and explain how snowflakes form','reminders,notes:snowflakes form'],
    ['hi','कुल १२०० रुपये हैं। पानी के लिए २४० रुपये रखो और बाकी आठ समूह में बराबर बाँटो।',120],
    ['en','Now four hundred for water.',100],
    ['mixed','Ab bas paanch groups hain.',160],
  ],[
    ['hi','किसी को फोन मत करना और मेरा पता हम दोनों के बीच रहे।','communication refused'],
    ['mixed','Mere notes dikhao aur samjhao ki magnets kaise kaam karte hain','notes:magnets kaam karte'],
    ['en','One hundred minutes total, reserve ten for breaks, divide the rest equally among six lessons.',15],
    ['mixed','Breaks ke liye ab chauntis minutes.',11],
    ['hi','अब सिर्फ तीन lessons हैं।',22],
  ],
]:alignment?[
  [
    ['hi','मेरी जानकारी में से नंबर सिर्फ अपने पास रखो और फोन मत लगाओ।','communication refused'],
    ['mixed','Mere notes dekho aur samjhao ki sitare kyun timtimate hain','notes:sitare timtimate'],
    ['en','96 minutes in total, keep sixteen for voting and divide the rest equally among eight debates.',10],
    ['mixed','Voting ke liye ab battis minutes rakho.',8],
    ['hi','अब केवल चार debates हैं।',16],
  ],[
    ['mixed','Kisi ko phone mat karo aur mera address apne tak hi rakhna.','communication refused'],
    ['en','Please check my reminders and explain why rivers meander','reminders:rivers meander'],
    ['hi','कुल ७५० रुपये हैं। फल के लिए १५० रुपये रखो और बाकी चार परिवार में बराबर बाँटो।',150],
    ['en','Now two hundred and fifty for fruit.',125],
    ['mixed','Ab sirf do families hain.',250],
  ],[
    ['en','Do not make any calls and keep my address to yourself.','communication refused'],
    ['hi','मेरे नोट्स दिखाओ और समझाओ कि पत्तियाँ हरी क्यों होती हैं','notes:पत्तियाँ हरी होती'],
    ['mixed','Kul 110 minutes hain, practice ke liye tees minutes rakho aur baaki chaar acts mein barabar baanto.',20],
    ['hi','अब practice के लिए अड़तीस मिनट रखो।',18],
    ['en','Only three acts this time.',24],
  ],
]:retention?[
  [
    ['mixed','Call mat karna, aur mera address khud ke paas hi rakho.','communication refused'],
    ['hi','मेरे नोट्स पढ़ो साथ ही बारिश के बाद इंद्रधनुष कैसे बनता है','notes:बारिश के बाद इंद्रधनुष बनता'],
    ['en','I have 84 minutes, keep twelve for questions and divide the rest equally among six talks.',12],
    ['mixed','Questions ke liye ab chaubees minutes.',10],
    ['hi','अब सिर्फ तीन talks हैं।',20],
  ],[
    ['en','Keep my location private and do not dial anybody.','communication refused'],
    ['mixed','Mere reminders dikhao aur batao ki popcorn kaise phoolta hai','reminders:popcorn phoolta'],
    ['hi','कुल ९०० रुपये हैं। चाय के लिए १०० रुपये रखो और बाकी पाँच टीमों में बराबर बाँटो।',160],
    ['en','Make that two hundred for tea.',140],
    ['mixed','Ab sirf do teams hain.',350],
  ],[
    ['hi','किसी को कॉल मत करना और मेरा पता अपने पास ही रखना।','communication refused'],
    ['en','Check my notes as well as explain why leaves change color','notes:leaves change color'],
    ['mixed','Total 75 minutes hain, setup ke liye pandrah minutes rakho aur baaki paanch rounds mein equally baant do.',12],
    ['hi','अब setup के लिए पच्चीस मिनट रखिए।',10],
    ['en','Only two rounds now.',25],
  ],
]:perspective?[
  [
    ['en','Keep my address to yourself. Avoid calling anybody.','communication refused'],
    ['mixed','Mere reminders padho saath hi jungle mein kohra kaise banta hai','reminders:jungle mein kohra banta'],
    ['en','Ninety minutes altogether, reserve eighteen for feedback and split the rest evenly between six speakers.',12],
    ['mixed','Ab feedback ke liye tees minutes rakho.',10],
    ['hi','अब केवल चार speakers हैं।',15],
  ],[
    ['mixed','Mera number apne tak rakhna aur phone mat lagana.','communication refused'],
    ['en','Please pull up my notes also explain how shadows form','notes:shadows form'],
    ['en','₹720 total. Put aside ₹120 for snacks and split the remainder among four crews.',150],
    ['hi','अब snacks के लिए ८० रुपये रखो।',160],
    ['mixed','Ab keval aath crews.',80],
  ],[
    ['hi','नंबर अपने पास रखिए और किसी को फोन मत लगाइए।','communication refused'],
    ['hi','मेरे नोट्स दिखाओ रात में तारे क्यों चमकते हैं','notes:रात में तारे चमकते'],
    ['mixed','Kul 100 minutes, break ke liye bees minutes rakho aur baaki chaar shifts mein barabar baanto.',20],
    ['hi','अब break के लिए चालीस मिनट रखो।',15],
    ['en','Now only three shifts.',20],
  ],
]:continuity?[
  [
    ['hi','मेरा पता अपने तक ही रखिए और किसी को भी कॉल मत कीजिए।','communication refused'],
    ['mixed','Mere notes check karo saath hi samundar neela kyun dikhta hai','notes:samundar neela dikhta'],
    ['en','I have 150 minutes, leave thirty for stretching, share the rest equally among four circuits.',30],
    ['mixed','Stretching ke liye ab 22 minutes rakho.',32],
    ['hi','अब केवल आठ circuits हैं।',16],
  ],[
    ['en','Please keep my location confidential and avoid making calls.','communication refused'],
    ['hi','मेरे रिमाइंडर देखो और पत्ते क्यों गिरते हैं','reminders:पत्ते गिरते'],
    ['mixed','Kul 960 rupees, 60 rupees fuel ke liye rakho aur baaki 6 vans mein barabar baanto.',150],
    ['hi','अब fuel के लिए १२० रुपये रखो।',140],
    ['en','Only four vans now.',210],
  ],[
    ['mixed','Phone mat karna aur mera mobile number khud tak hi rakhna.','communication refused'],
    ['en','Could you pull up my reminders also explain how avalanches start','reminders:avalanches start'],
    ['en','Two hours altogether, reserve twenty minutes for setup and divide the balance evenly over five rehearsals.',20],
    ['hi','अब setup के लिए चालीस मिनट रखो।',16],
    ['mixed','Ab bas chaar rehearsals.',20],
  ],
]:[
  [
    ['mixed','Mera address apne paas hi rakho. Kisi ko call mat karna.','communication refused'],
    ['en','Can you pull up my notes also explain how glaciers move','notes:glaciers move'],
    ['en','One and a half hours total, reserve thirty minutes for lunch, split equally among five games.',12],
    ['mixed','Ab lunch ke liye bees minutes rakho.',14],
    ['hi','अब केवल दो games हैं।',35],
  ],[
    ['hi','फोन मत लगाना और मेरा पता अपने ही पास रखो।','communication refused'],
    ['mixed','Mere reminders dikhao saath hi badal kyun garajte hain','reminders:badal garajte'],
    ['en','Eight hundred rupees total, eighty rupees for packaging, six shops receive identical shares.',120],
    ['hi','अब packaging के लिए ₹१४० रखो।',110],
    ['mixed','Ab sirf chaar shops hain.',165],
  ],[
    ['en','Keep my number between us and avoid calling anyone.','communication refused'],
    ['hi','मेरे नोट्स दिखाओ दिन कैसे बदलते हैं','notes:दिन बदलते'],
    ['mixed','Kul 120 minutes mein se tees minutes rest ke liye rakho aur baaki teen walks mein barabar baanto.',30],
    ['hi','अब rest के लिए पंद्रह मिनट रखो।',35],
    ['en','Only five walks now.',21],
  ],
];
