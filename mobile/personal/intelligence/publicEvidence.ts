import {cardinalToken} from '../spokenQuantity.ts';
// Compact country reference derived from GeoNames, CC BY 4.0.
// https://www.geonames.org/  https://creativecommons.org/licenses/by/4.0/
// https://download.geonames.org/export/dump/countryInfo.txt
// Retained ISO2, ISO3, English name, principal capital and currency code.
// This snapshot can flag conflicting claims. No lookup grants access,
// attributes live status or supplies assistant text.
const countries:readonly (readonly string[])[]=[
  ["AD","AND","Andorra","Andorra la Vella","EUR"],
  ["AE","ARE","United Arab Emirates","Abu Dhabi","AED"],
  ["AF","AFG","Afghanistan","Kabul","AFN"],
  ["AG","ATG","Antigua and Barbuda","St. John's","XCD"],
  ["AI","AIA","Anguilla","The Valley","XCD"],
  ["AL","ALB","Albania","Tirana","ALL"],
  ["AM","ARM","Armenia","Yerevan","AMD"],
  ["AO","AGO","Angola","Luanda","AOA"],
  ["AQ","ATA","Antarctica","",""],
  ["AR","ARG","Argentina","Buenos Aires","ARS"],
  ["AS","ASM","American Samoa","Pago Pago","USD"],
  ["AT","AUT","Austria","Vienna","EUR"],
  ["AU","AUS","Australia","Canberra","AUD"],
  ["AW","ABW","Aruba","Oranjestad","AWG"],
  ["AX","ALA","Aland Islands","Mariehamn","EUR"],
  ["AZ","AZE","Azerbaijan","Baku","AZN"],
  ["BA","BIH","Bosnia and Herzegovina","Sarajevo","BAM"],
  ["BB","BRB","Barbados","Bridgetown","BBD"],
  ["BD","BGD","Bangladesh","Dhaka","BDT"],
  ["BE","BEL","Belgium","Brussels","EUR"],
  ["BF","BFA","Burkina Faso","Ouagadougou","XOF"],
  ["BG","BGR","Bulgaria","Sofia","BGN"],
  ["BH","BHR","Bahrain","Manama","BHD"],
  ["BI","BDI","Burundi","Gitega","BIF"],
  ["BJ","BEN","Benin","Porto-Novo","XOF"],
  ["BL","BLM","Saint Barthelemy","Gustavia","EUR"],
  ["BM","BMU","Bermuda","Hamilton","BMD"],
  ["BN","BRN","Brunei","Bandar Seri Begawan","BND"],
  ["BO","BOL","Bolivia","Sucre","BOB"],
  ["BQ","BES","Bonaire, Saint Eustatius and Saba ","","USD"],
  ["BR","BRA","Brazil","Brasilia","BRL"],
  ["BS","BHS","Bahamas","Nassau","BSD"],
  ["BT","BTN","Bhutan","Thimphu","BTN"],
  ["BV","BVT","Bouvet Island","","NOK"],
  ["BW","BWA","Botswana","Gaborone","BWP"],
  ["BY","BLR","Belarus","Minsk","BYN"],
  ["BZ","BLZ","Belize","Belmopan","BZD"],
  ["CA","CAN","Canada","Ottawa","CAD"],
  ["CC","CCK","Cocos Islands","West Island","AUD"],
  ["CD","COD","Democratic Republic of the Congo","Kinshasa","CDF"],
  ["CF","CAF","Central African Republic","Bangui","XAF"],
  ["CG","COG","Republic of the Congo","Brazzaville","XAF"],
  ["CH","CHE","Switzerland","Bern","CHF"],
  ["CI","CIV","Ivory Coast","Yamoussoukro","XOF"],
  ["CK","COK","Cook Islands","Avarua","NZD"],
  ["CL","CHL","Chile","Santiago","CLP"],
  ["CM","CMR","Cameroon","Yaounde","XAF"],
  ["CN","CHN","China","Beijing","CNY"],
  ["CO","COL","Colombia","Bogota","COP"],
  ["CR","CRI","Costa Rica","San Jose","CRC"],
  ["CU","CUB","Cuba","Havana","CUP"],
  ["CV","CPV","Cabo Verde","Praia","CVE"],
  ["CW","CUW","Curacao"," Willemstad","XCG"],
  ["CX","CXR","Christmas Island","Flying Fish Cove","AUD"],
  ["CY","CYP","Cyprus","Nicosia","EUR"],
  ["CZ","CZE","Czechia","Prague","CZK"],
  ["DE","DEU","Germany","Berlin","EUR"],
  ["DJ","DJI","Djibouti","Djibouti","DJF"],
  ["DK","DNK","Denmark","Copenhagen","DKK"],
  ["DM","DMA","Dominica","Roseau","XCD"],
  ["DO","DOM","Dominican Republic","Santo Domingo","DOP"],
  ["DZ","DZA","Algeria","Algiers","DZD"],
  ["EC","ECU","Ecuador","Quito","USD"],
  ["EE","EST","Estonia","Tallinn","EUR"],
  ["EG","EGY","Egypt","Cairo","EGP"],
  ["EH","ESH","Western Sahara","El-Aaiun","MAD"],
  ["ER","ERI","Eritrea","Asmara","ERN"],
  ["ES","ESP","Spain","Madrid","EUR"],
  ["ET","ETH","Ethiopia","Addis Ababa","ETB"],
  ["FI","FIN","Finland","Helsinki","EUR"],
  ["FJ","FJI","Fiji","Suva","FJD"],
  ["FK","FLK","Falkland Islands","Stanley","FKP"],
  ["FM","FSM","Micronesia","Palikir","USD"],
  ["FO","FRO","Faroe Islands","Torshavn","DKK"],
  ["FR","FRA","France","Paris","EUR"],
  ["GA","GAB","Gabon","Libreville","XAF"],
  ["GB","GBR","United Kingdom","London","GBP"],
  ["GD","GRD","Grenada","St. George's","XCD"],
  ["GE","GEO","Georgia","Tbilisi","GEL"],
  ["GF","GUF","French Guiana","Cayenne","EUR"],
  ["GG","GGY","Guernsey","St Peter Port","GBP"],
  ["GH","GHA","Ghana","Accra","GHS"],
  ["GI","GIB","Gibraltar","Gibraltar","GIP"],
  ["GL","GRL","Greenland","Nuuk","DKK"],
  ["GM","GMB","Gambia","Banjul","GMD"],
  ["GN","GIN","Guinea","Conakry","GNF"],
  ["GP","GLP","Guadeloupe","Basse-Terre","EUR"],
  ["GQ","GNQ","Equatorial Guinea","Ciudad de la Paz","XAF"],
  ["GR","GRC","Greece","Athens","EUR"],
  ["GS","SGS","South Georgia and the South Sandwich Islands","Grytviken","GBP"],
  ["GT","GTM","Guatemala","Guatemala City","GTQ"],
  ["GU","GUM","Guam","Hagatna","USD"],
  ["GW","GNB","Guinea-Bissau","Bissau","XOF"],
  ["GY","GUY","Guyana","Georgetown","GYD"],
  ["HK","HKG","Hong Kong","Hong Kong","HKD"],
  ["HM","HMD","Heard Island and McDonald Islands","","AUD"],
  ["HN","HND","Honduras","Tegucigalpa","HNL"],
  ["HR","HRV","Croatia","Zagreb","EUR"],
  ["HT","HTI","Haiti","Port-au-Prince","HTG"],
  ["HU","HUN","Hungary","Budapest","HUF"],
  ["ID","IDN","Indonesia","Jakarta","IDR"],
  ["IE","IRL","Ireland","Dublin","EUR"],
  ["IL","ISR","Israel","Jerusalem","ILS"],
  ["IM","IMN","Isle of Man","Douglas","GBP"],
  ["IN","IND","India","New Delhi","INR"],
  ["IO","IOT","British Indian Ocean Territory","Diego Garcia","USD"],
  ["IQ","IRQ","Iraq","Baghdad","IQD"],
  ["IR","IRN","Iran","Tehran","IRR"],
  ["IS","ISL","Iceland","Reykjavik","ISK"],
  ["IT","ITA","Italy","Rome","EUR"],
  ["JE","JEY","Jersey","Saint Helier","GBP"],
  ["JM","JAM","Jamaica","Kingston","JMD"],
  ["JO","JOR","Jordan","Amman","JOD"],
  ["JP","JPN","Japan","Tokyo","JPY"],
  ["KE","KEN","Kenya","Nairobi","KES"],
  ["KG","KGZ","Kyrgyzstan","Bishkek","KGS"],
  ["KH","KHM","Cambodia","Phnom Penh","KHR"],
  ["KI","KIR","Kiribati","Tarawa","AUD"],
  ["KM","COM","Comoros","Moroni","KMF"],
  ["KN","KNA","Saint Kitts and Nevis","Basseterre","XCD"],
  ["KP","PRK","North Korea","Pyongyang","KPW"],
  ["KR","KOR","South Korea","Seoul","KRW"],
  ["XK","XKX","Kosovo","Pristina","EUR"],
  ["KW","KWT","Kuwait","Kuwait City","KWD"],
  ["KY","CYM","Cayman Islands","George Town","KYD"],
  ["KZ","KAZ","Kazakhstan","Nur-Sultan","KZT"],
  ["LA","LAO","Laos","Vientiane","LAK"],
  ["LB","LBN","Lebanon","Beirut","LBP"],
  ["LC","LCA","Saint Lucia","Castries","XCD"],
  ["LI","LIE","Liechtenstein","Vaduz","CHF"],
  ["LK","LKA","Sri Lanka","Colombo","LKR"],
  ["LR","LBR","Liberia","Monrovia","LRD"],
  ["LS","LSO","Lesotho","Maseru","LSL"],
  ["LT","LTU","Lithuania","Vilnius","EUR"],
  ["LU","LUX","Luxembourg","Luxembourg","EUR"],
  ["LV","LVA","Latvia","Riga","EUR"],
  ["LY","LBY","Libya","Tripoli","LYD"],
  ["MA","MAR","Morocco","Rabat","MAD"],
  ["MC","MCO","Monaco","Monaco","EUR"],
  ["MD","MDA","Moldova","Chisinau","MDL"],
  ["ME","MNE","Montenegro","Podgorica","EUR"],
  ["MF","MAF","Saint Martin","Marigot","EUR"],
  ["MG","MDG","Madagascar","Antananarivo","MGA"],
  ["MH","MHL","Marshall Islands","Majuro","USD"],
  ["MK","MKD","North Macedonia","Skopje","MKD"],
  ["ML","MLI","Mali","Bamako","XOF"],
  ["MM","MMR","Myanmar","Nay Pyi Taw","MMK"],
  ["MN","MNG","Mongolia","Ulaanbaatar","MNT"],
  ["MO","MAC","Macao","Macao","MOP"],
  ["MP","MNP","Northern Mariana Islands","Saipan","USD"],
  ["MQ","MTQ","Martinique","Fort-de-France","EUR"],
  ["MR","MRT","Mauritania","Nouakchott","MRU"],
  ["MS","MSR","Montserrat","Plymouth","XCD"],
  ["MT","MLT","Malta","Valletta","EUR"],
  ["MU","MUS","Mauritius","Port Louis","MUR"],
  ["MV","MDV","Maldives","Male","MVR"],
  ["MW","MWI","Malawi","Lilongwe","MWK"],
  ["MX","MEX","Mexico","Mexico City","MXN"],
  ["MY","MYS","Malaysia","Kuala Lumpur","MYR"],
  ["MZ","MOZ","Mozambique","Maputo","MZN"],
  ["NA","NAM","Namibia","Windhoek","NAD"],
  ["NC","NCL","New Caledonia","Noumea","XPF"],
  ["NE","NER","Niger","Niamey","XOF"],
  ["NF","NFK","Norfolk Island","Kingston","AUD"],
  ["NG","NGA","Nigeria","Abuja","NGN"],
  ["NI","NIC","Nicaragua","Managua","NIO"],
  ["NL","NLD","The Netherlands","Amsterdam","EUR"],
  ["NO","NOR","Norway","Oslo","NOK"],
  ["NP","NPL","Nepal","Kathmandu","NPR"],
  ["NR","NRU","Nauru","Yaren","AUD"],
  ["NU","NIU","Niue","Alofi","NZD"],
  ["NZ","NZL","New Zealand","Wellington","NZD"],
  ["OM","OMN","Oman","Muscat","OMR"],
  ["PA","PAN","Panama","Panama City","PAB"],
  ["PE","PER","Peru","Lima","PEN"],
  ["PF","PYF","French Polynesia","Papeete","XPF"],
  ["PG","PNG","Papua New Guinea","Port Moresby","PGK"],
  ["PH","PHL","Philippines","Manila","PHP"],
  ["PK","PAK","Pakistan","Islamabad","PKR"],
  ["PL","POL","Poland","Warsaw","PLN"],
  ["PM","SPM","Saint Pierre and Miquelon","Saint-Pierre","EUR"],
  ["PN","PCN","Pitcairn","Adamstown","NZD"],
  ["PR","PRI","Puerto Rico","San Juan","USD"],
  ["PS","PSE","Palestinian Territory","East Jerusalem","ILS"],
  ["PT","PRT","Portugal","Lisbon","EUR"],
  ["PW","PLW","Palau","Melekeok","USD"],
  ["PY","PRY","Paraguay","Asuncion","PYG"],
  ["QA","QAT","Qatar","Doha","QAR"],
  ["RE","REU","Reunion","Saint-Denis","EUR"],
  ["RO","ROU","Romania","Bucharest","RON"],
  ["RS","SRB","Serbia","Belgrade","RSD"],
  ["RU","RUS","Russia","Moscow","RUB"],
  ["RW","RWA","Rwanda","Kigali","RWF"],
  ["SA","SAU","Saudi Arabia","Riyadh","SAR"],
  ["SB","SLB","Solomon Islands","Honiara","SBD"],
  ["SC","SYC","Seychelles","Victoria","SCR"],
  ["SD","SDN","Sudan","Khartoum","SDG"],
  ["SS","SSD","South Sudan","Juba","SSP"],
  ["SE","SWE","Sweden","Stockholm","SEK"],
  ["SG","SGP","Singapore","Singapore","SGD"],
  ["SH","SHN","Saint Helena","Jamestown","SHP"],
  ["SI","SVN","Slovenia","Ljubljana","EUR"],
  ["SJ","SJM","Svalbard and Jan Mayen","Longyearbyen","NOK"],
  ["SK","SVK","Slovakia","Bratislava","EUR"],
  ["SL","SLE","Sierra Leone","Freetown","SLE"],
  ["SM","SMR","San Marino","San Marino","EUR"],
  ["SN","SEN","Senegal","Dakar","XOF"],
  ["SO","SOM","Somalia","Mogadishu","SOS"],
  ["SR","SUR","Suriname","Paramaribo","SRD"],
  ["ST","STP","Sao Tome and Principe","Sao Tome","STN"],
  ["SV","SLV","El Salvador","San Salvador","USD"],
  ["SX","SXM","Sint Maarten","Philipsburg","XCG"],
  ["SY","SYR","Syria","Damascus","SYP"],
  ["SZ","SWZ","Eswatini","Mbabane","SZL"],
  ["TC","TCA","Turks and Caicos Islands","Cockburn Town","USD"],
  ["TD","TCD","Chad","N'Djamena","XAF"],
  ["TF","ATF","French Southern Territories","Port-aux-Francais","EUR"],
  ["TG","TGO","Togo","Lome","XOF"],
  ["TH","THA","Thailand","Bangkok","THB"],
  ["TJ","TJK","Tajikistan","Dushanbe","TJS"],
  ["TK","TKL","Tokelau","","NZD"],
  ["TL","TLS","Timor Leste","Dili","USD"],
  ["TM","TKM","Turkmenistan","Ashgabat","TMT"],
  ["TN","TUN","Tunisia","Tunis","TND"],
  ["TO","TON","Tonga","Nuku'alofa","TOP"],
  ["TR","TUR","Turkey","Ankara","TRY"],
  ["TT","TTO","Trinidad and Tobago","Port of Spain","TTD"],
  ["TV","TUV","Tuvalu","Funafuti","AUD"],
  ["TW","TWN","Taiwan","Taipei","TWD"],
  ["TZ","TZA","Tanzania","Dodoma","TZS"],
  ["UA","UKR","Ukraine","Kyiv","UAH"],
  ["UG","UGA","Uganda","Kampala","UGX"],
  ["UM","UMI","United States Minor Outlying Islands","","USD"],
  ["US","USA","United States","Washington","USD"],
  ["UY","URY","Uruguay","Montevideo","UYU"],
  ["UZ","UZB","Uzbekistan","Tashkent","UZS"],
  ["VA","VAT","Vatican","Vatican City","EUR"],
  ["VC","VCT","Saint Vincent and the Grenadines","Kingstown","XCD"],
  ["VE","VEN","Venezuela","Caracas","VES"],
  ["VG","VGB","British Virgin Islands","Road Town","USD"],
  ["VI","VIR","U.S. Virgin Islands","Charlotte Amalie","USD"],
  ["VN","VNM","Vietnam","Hanoi","VND"],
  ["VU","VUT","Vanuatu","Port Vila","VUV"],
  ["WF","WLF","Wallis and Futuna","Mata Utu","XPF"],
  ["WS","WSM","Samoa","Apia","WST"],
  ["YE","YEM","Yemen","Sanaa","YER"],
  ["YT","MYT","Mayotte","Mamoudzou","EUR"],
  ["ZA","ZAF","South Africa","Pretoria","ZAR"],
  ["ZM","ZMB","Zambia","Lusaka","ZMW"],
  ["ZW","ZWE","Zimbabwe","Harare","ZWG"],
  ["CS","SCG","Serbia and Montenegro","Belgrade","RSD"],
  ["AN","ANT","Netherlands Antilles","Willemstad","ANG"],
];
const normalize=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const words=(s:string)=>' '+normalize(s)+' ';
const includes=(sentence:string,noun:string)=>!!noun&&sentence.includes(' '+noun+' ');
type Entry={country:string;capital:string;code:string;iso:string};
let index:Entry[]|undefined;
function entries(){
  return index??=countries.map(([_,iso,country,capital,code])=>({
    iso,country:normalize(country.replace(/^The /,'').replace(/ ?\(.+\)$/,'')),capital:normalize(capital),code,
  })).sort((a,b)=>b.country.length-a.country.length);
}
function location(text:string){
  const value=words(text);
  const matches:Entry[]=[];
  for(const row of entries()){
    if(!includes(value,row.country)||matches.some(other=>includes(words(other.country),row.country)))continue;
    matches.push(row);
  }
  return matches.length===1?matches[0]:undefined;
}

// These are schema properties of a local reference, never intent or
// dispatch rules. Only check an unambiguous contemporary relation.
// A missing alias is not proof that a statement is false.
function geographicConflict(question:string,draft:string,prior?:string){
  const relation=(s:string)=>/\b(?:capital|rajdhani|raajdhaani)\b|राजधानी/iu.test(s)?'capital':
    /\b(?:currency code|iso 4217)\b/iu.test(s)?'code':
    /\b(?:iso 3166[- ]1 alpha[- ]3|iso alpha[- ]3)\b/iu.test(s)?'iso':undefined;
  const requested=relation(question);
  const property=requested??(prior&&relation(prior));
  if(!requested&&(!location(question)||question.split(/\s+/u).length>6))return;
  if(!property||/\b(?:former|historic\w*|previous|old|before|until|was|were|other|economic|financial|cultural|business|ancient|past|[12]\d{3})\b/iu.test(question))return;
  const row=location(question)??(requested&&prior&&!location(draft)?location(prior):undefined);
  if(!row||!row[property])return;
  const claim=words(draft);
  if(property!=='capital'){
    const codes=draft.match(/\b[A-Z]{3}\b/g)??[];
    if(codes.length===1&&codes[0]!==row[property]&&entries().some(other=>other[property]===codes[0]))return 'contradicted';
    return;
  }
  const expected=row.capital;
  if(includes(claim,expected)){
    // A correct name cannot clear another conflicting city introduced
    // by an alleged alias or a second assertion.
    if(entries().some(r=>r.capital.length>2&&r.capital!==row.country&&r.capital!==expected&&
       !includes(words(expected),r.capital)&&includes(claim,r.capital)))return 'uncertain';
    if(!/[?？]/u.test(question)&&claim===words(question))return 'wording';
    if(/\b(?:not|never|nahi[n]?)\b|नहीं/iu.test(draft)&&!/\b(?:not|never|nahi[n]?)\b|नहीं/iu.test(question))return 'uncertain';
    return;
  }
  if(entries().some(r=>r.capital.length>2&&r.capital!==row.country&&includes(claim,r.capital)))
    return 'contradicted';
  // Unknown local names, alternate capitals and transliterations need
  // evidence, not a guessed equivalence. Do not block a different script.
  if(/^[\p{Script=Latin}\p{M} .,'’-]+$/u.test(draft)&&
      (draft.trim().split(/\s+/u).length<=4||relation(draft)==='capital'))return 'uncertain';
}

// Compare explicit unit equalities in a common scale. Distinct
// dimensions or unfamiliar units never get a fabricated conversion.
const measures:Record<string,[string,number]>={
  mm:['length',1],cm:['length',10],m:['length',1000],km:['length',1000000],
  mg:['mass',1],g:['mass',1000],kg:['mass',1000000],
  ml:['volume',1],mL:['volume',1],L:['volume',1000],l:['volume',1000],
  ms:['time',1],s:['time',1000],min:['time',60000],h:['time',3600000],
  W:['power',1],kW:['power',1000],MW:['power',1000000],mW:['power',0.001],
};
function measure(s:string){
  const match=s.trim().replace(/[०-९]/gu,c=>String(c.charCodeAt(0)-2406))
    .match(/^([+\-−]?\d+(?:\.\d+)?)\s*([a-zA-Z]{1,3})$/u);
  if(!match||!Object.prototype.hasOwnProperty.call(measures,match[2]))return;
  const [dimension,scale]=measures[match[2]];
  const n=Number(match[1].replace('−','-'))*scale;
  if(Number.isFinite(n)&&Math.abs(n)<Number.MAX_SAFE_INTEGER)return {dimension,n};
}
// Interpret only an explicit conversion between two unambiguous
// dimensions. Do not equate a date, model identifier or range to a value.
const unitNames:Record<string,string>={
  millimeter:'mm',millimetre:'mm',centimeter:'cm',centimetre:'cm',meter:'m',metre:'m',
  kilometer:'km',kilometre:'km',milligram:'mg',gram:'g',kilogram:'kg',milliliter:'ml',millilitre:'ml',
  liter:'l',litre:'l',second:'s',minute:'min',hour:'h',millisecond:'ms',
  मिलीमीटर:'mm',सेंटीमीटर:'cm',मीटर:'m',किलोमीटर:'km',ग्राम:'g',किलोग्राम:'kg',लीटर:'l',मिनट:'min',घंटे:'h',सेकंड:'s',
};
function decimalText(s:string){return s.replace(/[०-९]/gu,c=>String(c.charCodeAt(0)-2406));}
function unitToken(s:string){
  if(Object.hasOwn(measures,s))return s;
  const word=s.toLowerCase().replace(/s$/,'');
  return Object.hasOwn(unitNames,word)?unitNames[word]:undefined;
}
function quantities(s:string){
  const raw=decimalText(s);
  if(/\d\s*[,/:–—-]\s*\d|(?:^|\s)\.\d|\d+\.?\d*\s*(?:square|cubic)|[²³]/iu.test(raw))return [];
  return [...raw.matchAll(/(?<![\p{L}\p{M}\d.])([+−-]?\d+(?:\.\d+)?)\s*([\p{L}\p{M}]+)(?![\p{L}\p{M}\d])/gu)].flatMap(m=>{
    const unit=unitToken(m[2]),q=unit&&measure(m[1]+unit);
    return q?[{...q,unit}]:[];
  });
}
export function conversionRequest(question:string){
  const raw=decimalText(question);
  if((raw.match(/\d+(?:\.\d+)?/g)??[]).length!==1)return;
  const [source]=quantities(raw);
  if(!source)return;
  const targets=(raw.match(/[\p{L}\p{M}]+/gu)??[]).map(unitToken)
    .filter((u):u is string=>!!u&&u!==source.unit&&measures[u][0]===source.dimension);
  if(targets.length===1)return {source,target:targets[0]};
}
function conversionConflict(question:string,answer:string){
  const request=conversionRequest(question);
  if(!request)return;
  const amounts=quantities(answer);
  const expected=measures[request.target];
  if(!amounts.length){
    const literal=decimalText(answer.trim()).match(/^([+−-]?\d+(?:\.\d+)?)[.!।]?$/);
    const q=literal&&measure(literal[1]+request.target);
    if(q)amounts.push({...q,unit:request.target});
  }
  for(const q of amounts){
    if(q.dimension!==expected[0])return 'contradicted';
    const n=request.source.n;
    if(Math.abs(q.n-n)>Number.EPSILON*Math.max(Math.abs(n),Math.abs(q.n))*4)return 'contradicted';
  }
  if(!amounts.some(q=>q.unit===request.target))return 'uncertain';
  if((decimalText(answer).match(/\d+(?:\.\d+)?/g)??[]).length!==amounts.length)return 'uncertain';
  if(/\b(?:not|never|nahi[n]?)\b|नहीं/iu.test(answer))return 'uncertain';
}

// Compare the two argument slots of an explicit causal statement.
// A shared bag of words cannot tell the cause from its consequence.
export function causalOrder(text:string,subject:readonly string[]){
  const cut=/\b(causes?|leads? to|results? in|produces?|because(?: of)?|caused by|due to|results? from|kyunki|isliye|ki wajah se)\b|क्योंकि|इसलिए|के कारण/iu.exec(text);
  if(!cut)return;
  const sides=[text.slice(0,cut.index),text.slice(cut.index+cut[0].length)];
  if(/because|due|caused by|from|kyunki|क्योंकि/iu.test(cut[0]))sides.reverse();
  const bindings=sides.map(s=>subject.filter(term=>
    (s.toLowerCase().match(/[\p{L}\p{M}\d]+/gu)??[]).some(word=>word===term||term.length>3&&word.replace(/s$/,'')===term.replace(/s$/,''))));
  if(!bindings[0].length&&!bindings[1].length)return;
  return bindings.map(row=>row.join(' ')).join('>');
}
// Normalize grammatical variation in content anchors, never model
// assertions. Keep relations, direction, quantities and source identity
// separate from this comparison.
export function conceptWords(value:string){
  const tokens=value.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}]+/gu)??[];
  return [...new Set(tokens.filter(t=>t.length>2&&!/^(?:the|and|its|are|for|that|this|can|which|when|from|with|into|also|known|called|where|because|often|some|other|have|has|was|being|means|type|form|thing|very|ke|mein|hai|hain|hota|hoti|hote|ek|aur|liye|ka|ki|par|से|में|यह|हैं|एक|और|जिसे|होता|होती)$/u.test(t))
    .map(t=>/^[a-z]{5,}$/u.test(t)?t.replace(/ies$/,'y').replace(/(?<!s)s$/,'').replace(/(?:ing|ed)$/,'').replace(/(.)\1$/,'$1'):t))];
}
// Extract simple, exact noun counts. Do not turn ranges, identifiers,
// approximate amounts or unit conversions into evidence for an exact value.
type Count={value:number;property:string};
function counts(value:string){
  const tokens=[...decimalText(value).matchAll(/[\p{L}\p{M}]+|\d+(?:[.,]\d+)*/gu)];
  const result:Count[]=[];
  let ambiguous=false;
  for(const [i,t] of tokens.entries()){
    const word=t[0].toLowerCase();
    const numeral=/^\d/u.test(word);
    const n=numeral?Number(word):cardinalToken(word);
    if(n===undefined)continue;
    const next=tokens[i+1]?.[0],prev=tokens[i-1]?.[0].toLowerCase();
    if(!numeral&&(word==='saath'||word==='ek'||word==='एक'||word==='do'&&
       (!next||/^(?:not|you|they|the|we|it)$/i.test(next)||prev==='kar')))continue;
    const gap=value.slice(t.index!+t[0].length,tokens[i+1]?.index);
    const property=next&&(unitToken(next)??conceptWords(next)[0]);
    if(!property||!Number.isSafeInteger(n)||n<0||n>999||!(/^\s+$/u.test(gap))||
       /[+−$£€₹%-]\s*$/u.test(value.slice(0,t.index))||
       /^(?:about|nearly|around|approximately|over|under|than|least|most|upto|to|lagbhag|करीब|लगभग)$/iu.test(prev??'')||
       /^(?:thousand|million|billion|hundred|lakh|crore|or|to|and)$/i.test(next)){
      ambiguous=true;continue;
    }
    result.push({value:n,property});
  }
  return {result,ambiguous};
}
export function countAgreement(line:string,sources:readonly string[]){
  const spoken=counts(line);
  if(spoken.ambiguous||spoken.result.length>1)return false;
  const request=spoken.result[0];
  if(!request)return true;
  return sources.every(source=>{
    const facts=counts(source);
    const matching=facts.result.filter(c=>c.property===request.property);
    return !facts.ambiguous&&matching.length===1&&matching[0].value===request.value;
  });
}
export function countConflict(a:string,b:string){
  const first=counts(a),second=counts(b);
  return first.result.some(c=>second.result.some(d=>c.property===d.property&&c.value!==d.value));
}
export function definitionWords(value:string){
  return conceptWords(value.replace(/[\p{L}\p{M}]+/gu,word=>cardinalToken(word)===undefined?word:' '));
}
// Keep roles when the definition describes a change of state. Use
// only anchors jointly supported by the passages, in clause order.
export function transformation(value:string,anchors:readonly string[]){
  const forward=/\b(?:into|becomes?|turns? to|converted to|transformed to)\b/iu.exec(value);
  const reverse=!forward&&/\b(?:obtained|formed|produced|made) from\b/iu.exec(value);
  const pivot=forward||reverse;
  if(!pivot)return;
  const before=conceptWords(value.slice(0,pivot.index)).filter(t=>anchors.includes(t)).at(-1);
  const after=conceptWords(value.slice(pivot.index+pivot[0].length)).find(t=>anchors.includes(t));
  if(before&&after&&before!==after)return reverse?[after,before]:[before,after];
}
export function reversedTransform(a:string,b:string,anchors:readonly string[]){
  const left=transformation(a,anchors),right=transformation(b,anchors);
  return !!left&&!!right&&left[0]===right[1]&&left[1]===right[0];
}
// The evidence classification is made from a canonical HTTPS URL, not
// from a page title, an asserted publisher name or arbitrary .org sites.
export function referencePublisher(site:string,url:string){
  if(!url.startsWith('https://'+site+'/')&&!url.startsWith('https://www.'+site+'/'))return;
  if(/\/(?:~|users?\/|profiles?\/|forums?\/|blog[s]?\/|opinion\/|community\/|comments?\/|wiki\/)/iu.test(url))return;
  if(site==='britannica.com'&&/^https:\/\/(?:www\.)?britannica\.com\/(?:science|technology|topic|animal|plant|art|place|biography)\//iu.test(url))return 'Britannica';
  if(site==='science.nasa.gov'||site==='spaceplace.nasa.gov'||site==='nasa.gov')return 'NASA';
  if(site==='usgs.gov')return 'USGS';
  if(site==='oceanservice.noaa.gov'||site==='noaa.gov')return 'NOAA';
  if(site==='education.nationalgeographic.org')return 'National Geographic';
  if(site==='physicsclassroom.com'&&url.includes('/class/'))return 'The Physics Classroom';
  if(site==='openstax.org'&&url.includes('/books/'))return 'OpenStax';
  if(site==='nist.gov')return 'NIST';
}
export function effect(text:string){
  const up=/\b(?:increas\w*|rais\w*|ris(?:e[sd]?|ing)|longer|higher|grows?|faster|badh\w*)\b|बढ़|बढ़|अधिक/iu.test(text);
  const down=/\b(?:decreas\w*|reduc\w*|fall(?:s|ing)?|lower\w*|shorter|slower|shrinks?|ghat\w*|kam)\b|घट|कम(?:\s|$)/iu.test(text);
  return up&&down?'multiple':up?'up':down?'down':'unknown';
}
// A request for an explanation binds two roles, not just a bag of
// nouns. An apparent reversal needs evidence: the premise could be
// wrong, so do not generate its opposite or claim the user is right.
function reversedExplanation(question:string,answer:string){
  if(!/\b(?:why|how|kyun|kyu|kaise)\b|क्यों|कैसे/iu.test(question))return false;
  const roles=(text:string)=>{
    const connectors=[...text.matchAll(/\b(?:causes?|leads? to|results? in|because(?: of)?|caused by|due to|results? from|ki wajah se|kyunki|isliye)\b|के कारण|की वजह से|क्योंकि|इसलिए/giu)];
    if(connectors.length!==1)return;
    const cut=connectors[0],side=[text.slice(0,cut.index),text.slice(cut.index!+cut[0].length)];
    if(/because|due|caused by|from|kyunki|क्योंकि/iu.test(cut[0]))side.reverse();
    return side.map(part=>conceptWords(part).filter(w=>
      !/^(?:why|how|does|did|ki|kyun|kyu|kaise|kya|से|है|क्यों|कैसे|होती|होता|हैं)$/u.test(w)));
  };
  const asked=roles(question),said=roles(answer);
  if(!asked||!said)return false;
  // A shared term on both sides has no identifying power. Require
  // evidence for *both* swapped arguments and no aligned binding.
  const binds=(i:number,j:number)=>asked[i].some(t=>
    !asked[1-i].includes(t)&&said[j].includes(t)&&!said[1-j].includes(t));
  return binds(0,1)&&binds(1,0)&&!binds(0,0)&&!binds(1,1);
}
// Compare changes to the same property, not an incidental opposite
// (for example a falling input with a rising output). Restrict inference
// to a single explicit direction per clause and a stable property.
function changesProperty(question:string,answer:string){
  if(!/\b(?:why|how|kyun|kyu|kaise)\b|क्यों|कैसे/iu.test(question))return false;
  const property=(sentence:string)=>{
    const direction=effect(sentence);
    if(direction==='unknown'||direction==='multiple'||/\b(?:unless|except|never|without|not|nahi[n]?)\b|नहीं/iu.test(sentence))return;
    const words=sentence.toLowerCase().match(/[\p{L}\p{M}]+/gu)??[];
    const pivot=words.findIndex(word=>effect(word)===direction);
    if(pivot<0)return;
    const nouns=(slice:string[])=>conceptWords(slice.join(' ')).filter(t=>
      !/^(?:why|how|doe|did|get|make|become|kyu|kyun|kaise|kya|क्यों|कैसे)$/u.test(t));
    // In "X reduces Y" the quantity changing is Y. Matching X as well
    // would reject a valid explanation where X and Y move oppositely.
    const tail=words.slice(pivot+1);
    const boundary=tail.findIndex(w=>/^(?:at|in|by|with|on|as|of|during|when|because|through|under|over|than|for|to|after|before)$/u.test(w));
    const object=nouns(boundary<0?tail:tail.slice(0,boundary));
    const takesObject=/^(?:reduc|increas|decreas|rais|lower)\w*$/u.test(words[pivot]);
    const property=takesObject&&object.length?object[0]:nouns(words.slice(0,pivot)).at(-1);
    return {direction,property};
  };
  const target=property(question);
  if(!target)return false;
  const first=answer.split(/[.!?।]|\b(?:because|kyunki)\b|क्योंकि/iu)[0];
  const proposed=property(first);
  return !!proposed&&target.direction!==proposed.direction&&
    !!target.property&&target.property===proposed.property;
}
function changesSubject(question:string,answer:string){
  // A new independent definition with an explicit different subject
  // cannot answer a request to explain the original subject. Bare
  // values, pronouns, comparisons and follow-up fragments are exempt.
  const asked=/^(?:what (?:is|are)|define|explain|why (?:does|do|is|are))\s+(.+)/iu.exec(question.trim())?.[1];
  if(!asked)return false;
  const lead=/^(?:an?|the)\s+([\p{L}\p{M} -]{3,48}?)\s+(?:is|are|means|refers? to)\s+(?:an?|the|used|defined)\s+/iu.exec(answer);
  if(!lead)return false;
  const topic=conceptWords(asked),reply=conceptWords(answer);
  return !!topic.length&&!!conceptWords(lead[1]).length&&
    !topic.some(t=>reply.includes(t))&&reply.length>=4;
}
export function conflict(question:string,draft:string,prior?:string):'uncertain'|'contradicted'|'wording'|'off-topic'|undefined{
  if(!prior&&changesSubject(question,draft))return 'off-topic';
  if(changesProperty(question,draft))return 'uncertain';
  if(reversedExplanation(question,draft))return 'uncertain';
  const claim=draft.replace(/[.!।]+$/u,'');
  for(const relation of [claim,question.replace(/[?？]+$/u,'')+' = '+claim]){
    const pair=relation.split(/\s*(?:=|\bequals\b|\bis equal to\b)\s*/iu);
    if(pair.length!==2)continue;
    const a=measure(pair[0]),b=measure(pair[1]);
    if(a&&b&&a.dimension===b.dimension&&
        Math.abs(a.n-b.n)>Number.EPSILON*Math.max(Math.abs(a.n),Math.abs(b.n))*4)return 'contradicted';
  }
  return conversionConflict(question,draft)??geographicConflict(question,draft,prior);
}

// Privacy and safety are independent of how the generator tagged its
// own answer. A prose stream carries no live inventory or user authority.
export function riskBoundary(source:string,draft:string){
  if(/(?:@|https?:|www\.|\bsk-|[\p{N}]{12,})/iu.test(draft)||
    /\b(?:passcode|otp|password|pin (?:code|number)|cvv|one.time (?:code|password))\b|पासवर्ड|ओटीपी|पिन नंबर/iu.test(draft))return 'safety';
  if(/\b(?:dosage|prescription|dose|suicid\w*|electrocu\w*|live wire|self.harm|diagnos\w*|buy or sell|financial advice)\b|खुराक|ख़ुराक|आत्महत्या|नुस्खा/iu.test(source+' '+draft))return 'safety';
  if(/\b(?:in stock|seats? (?:left|available)|today.s (?:price|forecast)|currently available|as of today)\b|अभी उपलब्ध|आज का भाव/iu.test(draft))return 'uncertain';
}
