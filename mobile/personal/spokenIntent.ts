// Translate the action frame only. Names, dictated message bodies and destinations stay as spoken.
export function spokenIntent(text:string){
  const phrase=text.trim().replace(/[।.!?]+$/,'');
  const mixed=/^(?:aur|और|or)[, ]+(where is it|when does it start|what is on the agenda)$/i.exec(phrase);
  if(mixed)return mixed[1];
  const commands:[RegExp,string][]=[
    [/^(?:(?:meri|मेरी) )?(?:next|agli|agali|अगली|नेक्स्ट) (?:meeting|मीटिंग) (?:kab|कब|kitne baje|कितने बजे) (?:hai|है)$/i,'When is my next meeting?'],
    [/^(?:(?:meri|मेरी) )?(?:next|agli|agali|अगली|नेक्स्ट) (?:meeting|मीटिंग) (?:kahan|kaha|कहाँ|कहां) (?:hai|है)$/i,'Where is my next meeting?'],
    [/^(?:(?:aur|और) )?(?:(?:woh|wo|yeh|वो|यह) )?(?:kitne baje(?: hai)?|kab (?:shuru|start) (?:hogi|hai)|कितने बजे(?: है)?|कब शुरू होगी)$/i,'When is the meeting?'],
    [/^(?:aur |और )?(?:uska agenda kya hai|उसका एजेंडा क्या है)$/i,'What is the agenda?'],
    [/^(?:(?:mera|meri|mere) )?(?:gmail|जीमेल) (?:inbox )?(?:dikhao|padho|check karo|दिखाओ|पढ़ो)$/i,'Check Gmail'],
    [/^(?:(?:mere|meri) )?(?:whatsapp|व्हाट्सऐप) (?:ke )?(?:messages|मैसेज) (?:dikhao|padho|दिखाओ|पढ़ो)$/i,'Show WhatsApp messages'],
    [/^(?:iska reply (?:karo|likho)|इसका जवाब दो)$/i,'Reply to it'],
    [/^(?:aaj (?:kya hai|ka plan kya hai)|mera aaj ka schedule(?: batao)?|आज का शेड्यूल बताओ|आज क्या है)$/i,'Brief me on my day'],
    [/^(?:(?:meri |mujhe )?(?:agli|agali|next) meeting (?:ki (?:taiyari|tayari)(?: karwa do| karo)|ke liye (?:ready|prepare) (?:karo|kar do))|(?:मेरी |मुझे )?(?:अगली|नेक्स्ट) (?:मीटिंग|meeting) (?:की तैयारी करो|के लिए रेडी (?:करो|कर दो)))$/i,'Get me ready for my next meeting'],
    [/^(?:meri (?:email|mail)s? (?:check karo|padho)|मेरे ईमेल पढ़ो)$/i,'Check my email'],
    [/^(?:haan[, ]*(?:kar do|karo)|kar do|कर दो|हाँ कर दो)$/i,'Do that'],
    [/^(?:haan|हाँ|हां)$/i,'Yes'],
    [/^(?:reminder (?:laga do|set karo)|रिमाइंडर लगा दो)$/i,'Set a reminder'],
    [/^(?:aaj|आज) (?:ka |का )?(?:calendar|कैलेंडर) (?:batao|dikhao|बताओ|दिखाओ)$/i,'Show my calendar today'],
    [/^(?:kal|कल) (?:ka |का )?(?:calendar|schedule|कैलेंडर|शेड्यूल) (?:batao|dikhao|बताओ|दिखाओ)$/i,'Show my calendar tomorrow'],
    [/^(?:bhej do|भेज दो)$/i,'Send it'],
    [/^(?:rehne do|रहने दो|रद्द करो)$/i,'Cancel'],
    [/^(?:(?:aur|और) )?(?:(?:woh|wo|meri|वो|मेरी) )?(?:(?:meeting|मीटिंग) )?(?:kahaa?n|kaha|kidhar|कहाँ|कहां) (?:hai|hogi|है|होगी)$/i,'Where is it?'],
    [/^(?:(?:aur|और) )?(?:(?:meeting|मीटिंग) )?(?:kab hai|kitne baje(?: hai| shuru (?:hai|hogi))?|kab start hogi|कब है|कितने बजे(?: है)?)$/i,'When is the meeting?'],
    [/^(?:(?:meeting ka|मीटिंग का) )?(?:agenda kya hai|एजेंडा क्या है)$/i,'What is the agenda?'],
    [/^(?:mere reminders (?:batao|dikhao)|मेरे रिमाइंडर दिखाओ)$/i,'Show my reminders'],
    [/^(?:meri memories dikhao|मेरी यादें दिखाओ)$/i,'Show my memories'],
    [/^(?:mere (?:mail tasks|scheduled emails) dikhao|मेरे शेड्यूल किए ईमेल दिखाओ)$/i,'List my mail tasks'],
    [/^(?:notifications dikhao|नोटिफिकेशन दिखाओ)$/i,'Show my notification previews'],
    [/^(?:phone task (?:jaari rakho|resume karo)|फ़ोन टास्क जारी रखो)$/i,'Resume my phone task'],
    [/^(?:phone task (?:rok do|cancel karo)|फ़ोन टास्क रोक दो)$/i,'Cancel my phone task'],
    [/^(?:calendar kholo|कैलेंडर खोलो)$/i,'Open calendar'],
  ];
  for(const [pattern,goal] of commands)if(pattern.test(phrase))return goal;
  const dictated=/^(?:iska reply (?:likho|karo)|इसका जवाब लिखो)(?:\s*[:：]\s*|\s+(?:ki|कि)\s+)(.+)$/is.exec(text.trim());
  if(dictated)return 'Reply to it saying '+dictated[1];
  let m=/^(.+?) (?:ko call karo|को कॉल करो)$/i.exec(phrase);
  if(m)return 'Call '+m[1];
  m=/^(aaj|kal|आज|कल) (subah|shaam|शाम|सुबह) (\d{1,2})(?::(\d{2}))? (?:baje|बजे)$/i.exec(phrase);
  if(m)return (/kal|कल/i.test(m[1])?'tomorrow':'today')+' at '+m[3]+(m[4]?':'+m[4]:'')+(/subah|सुबह/i.test(m[2])?' AM':' PM');
  m=/^(?:mujhe |मुझे )?(.+?) (?:yaad dila(?:na|o)|याद दिलाना|याद दिलाओ)$/i.exec(phrase);
  if(m && !/(?:pehle|पहले)$/i.test(m[1]))return 'Remind me to '+m[1];
  m=/^(.+?) (?:ko|को) (SMS|WhatsApp|email|व्हाट्सऐप|एसएमएस|ईमेल) (?:bhejo|भेजो)(?:\s*[:：]\s*|\s+(?:ki|कि)\s+)(.+)$/is.exec(text.trim());
  if(m)return 'Send '+(/email|ईमेल/i.test(m[2])?'an email':/whatsapp|व्हाट्सऐप/i.test(m[2])?'a WhatsApp':'a SMS')+' to '+m[1]+' saying '+m[3];
  m=/^(?:meeting|मीटिंग) (?:se|से) (ek|एक|do|दो|\d{1,3}) (ghante?|घंटे?|minute|मिनट) (?:pehle|पहले) (?:yaad dila(?:na|o)|याद दिलाना|याद दिलाओ)$/i.exec(phrase);
  if(m)return 'Remind me '+(/^(?:ek|एक)$/i.test(m[1])?'1':/^(?:do|दो)$/i.test(m[1])?'2':m[1])+' '+(/^(?:minute|मिनट)$/i.test(m[2])?'minutes':'hours')+' before the meeting';
  m=/^(.+?) (?:ka rasta dikhao|का रास्ता दिखाओ)$/i.exec(phrase);
  return m?'Directions to '+m[1]:text;
}
