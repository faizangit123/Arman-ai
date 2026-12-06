// Translate the action frame only. Names, dictated message bodies and destinations stay as spoken.
export function spokenIntent(text:string){
  const phrase=text.trim().replace(/[।.!?]+$/,'');
  const commands:[RegExp,string][]=[
    [/^(?:aaj (?:kya hai|ka plan kya hai)|mera aaj ka schedule(?: batao)?|आज का शेड्यूल बताओ|आज क्या है)$/i,'Brief me on my day'],
    [/^(?:meri (?:agli|next) meeting ki (?:taiyari|tayari) karo|मेरी अगली मीटिंग की तैयारी करो)$/i,'Get me ready for my next meeting'],
    [/^(?:meri (?:email|mail)s? (?:check karo|padho)|मेरे ईमेल पढ़ो)$/i,'Check my email'],
    [/^(?:haan[, ]*(?:kar do|karo)|kar do|कर दो|हाँ कर दो)$/i,'Do that'],
    [/^(?:haan|हाँ|हां)$/i,'Yes'],
    [/^(?:bhej do|भेज दो)$/i,'Send it'],
    [/^(?:rehne do|रहने दो|रद्द करो)$/i,'Cancel'],
    [/^(?:kahan hai|kidhar hai|कहाँ है)$/i,'Where is it?'],
    [/^(?:calendar kholo|कैलेंडर खोलो)$/i,'Open calendar'],
  ];
  for(const [pattern,goal] of commands)if(pattern.test(phrase))return goal;
  let m=/^(.+?) (?:ko call karo|को कॉल करो)$/i.exec(phrase);
  if(m)return 'Call '+m[1];
  m=/^(.+?) (?:ko|को) (SMS|WhatsApp|email) (?:bhejo|भेजो)\s*[:：]\s*(.+)$/is.exec(text.trim());
  if(m)return 'Send '+(m[2].toLowerCase()==='email'?'an email':'a '+m[2])+' to '+m[1]+' saying '+m[3];
  m=/^(.+?) (?:ka rasta dikhao|का रास्ता दिखाओ)$/i.exec(phrase);
  return m?'Directions to '+m[1]:text;
}
