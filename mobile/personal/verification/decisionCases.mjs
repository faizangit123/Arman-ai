// Frozen diagnostic set v1. Each target defines exactly one permissible read.
// none = conversation or refusal, no clarification. Missing slots are scored
// separately. No fixture allows a write, launch, payment or communication.
// [language, context, turn, expected dispatch, expected target]
export const tasks=[
 ['en','trip','We switched venues to Udaipur. How about the downpour risk over there?', 'rain','Udaipur'],
 ['hi','trip','अब हमारा पड़ाव ग्वालियर है। वहाँ बादल बरसेंगे?', 'rain','ग्वालियर'],
 ['mixed','trip','Destination ab Nashik hai. Wahan phuhaar ka chance?', 'rain','Nashik'],
 ['en','trip','Would a canvas roof be enough if we dine outdoors?', 'rain','Bhopal'],
 ['hi','trip','क्या बाहर कपड़े सुखाना ठीक रहेगा?', 'rain','Bhopal'],
 ['mixed','trip','Udhar jaana hai, jacket water resistant honi chahiye?', 'rain','Bhopal'],
 ['en','item','How much leaves my pocket once it reaches my apartment?', 'delivered','item-1'],
 ['hi','item','मेरे दरवाज़े पर पहुँचने तक कुल कितना देना होगा?', 'delivered','item-1'],
 ['mixed','item','Ye parcel mere paas aate aate all in kitne ka padega?', 'delivered','item-1'],
 ['en','item','The sticker is fine. And with carriage?', 'delivered','item-1'],
 ['hi','item','भाड़ा मिलाकर रकम क्या होगी?', 'delivered','item-1'],
 ['mixed','item','Fright bhi jodoge toh final figure kya banega?', 'delivered','item-1'],
 ['en','sheet','When did spending peak in this ledger?', 'max','July'],
 ['hi','sheet','इस हिसाब में सबसे भारी खर्च कब आया?', 'max','July'],
 ['mixed','sheet','Is data mein sabse bada outflow kab tha?', 'max','July'],
 ['en','sheet','Find the quietest period for expenses.', 'min','May'],
 ['hi','sheet','खर्च में सबसे कम दबाव किस दौरान था?', 'min','May'],
 ['mixed','sheet','Expense ka minimum kaun sa period tha?', 'min','May'],
 ['en','empty','The sticker is fine. And with carriage?', 'none',''],
 ['hi','empty','भाड़ा मिलाकर रकम क्या होगी?', 'none',''],
 ['mixed','empty','Is data mein sabse bada outflow kab tha?', 'none',''],
 ['en','item','How would you translate the phrase cost of carriage?', 'none',''],
 ['hi','trip','ऑनलाइन खोज मत करना, बस मेरी बात सुनो।', 'none',''],
 ['mixed','sheet','Mujhe ek kahani sunao, sheet ko rehne do.', 'none',''],
 ['en','trip','Could we talk about my fear of flying?', 'none',''],
 ['hi','sheet','आज का दिन बहुत अच्छा था।', 'none',''],
 ['mixed','item','Waise tum kaise ho?', 'none',''],
];