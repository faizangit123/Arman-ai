// A place choice is scoped to a single destination. Store only the provider ID
// and safe display labels. Resolve coordinates again on every actual read.
export type PlaceChoice={id:number;name:string;region:string;country:string;code:string};
export class AmbiguousWeatherCity extends Error {
  choices:PlaceChoice[];
  constructor(choices:PlaceChoice[]){super('ambiguous');this.choices=choices;}
}
const label=(s:unknown)=>typeof s==='string'&&/^[\p{L}\p{M} .’'()-]{1,64}$/u.test(s)?s.trim():'';
export function validPlace(p:PlaceChoice,city:string){
  return !!p&&Number.isSafeInteger(p.id)&&p.id>0&&label(p.name).toLowerCase()===city.toLowerCase()&&
    typeof p.code==='string'&&/^[A-Z]{2}$/.test(p.code)&&!!label(p.country)&&label(p.country)===p.country&&
    label(p.region)===p.region;
}
export function placeLabel(p:PlaceChoice){
  return [p.region,p.country].filter(Boolean).join(', ');
}
export function choosePlace(choices:PlaceChoice[],answer:string){
  const text=answer.trim().replace(/^(?:the one in |use |in |number |option )/i,'').replace(/[.!?।]$/,'').toLowerCase();
  const names=['first','second','third','fourth','fifth'];
  const hindi=['पहली','दूसरी','तीसरी','चौथी','पाँचवीं'];
  const roman=['pehli','dusri','teesri','chauthi','paanchvi'];
  const match=choices.filter((p,i)=>[String(i+1),names[i],hindi[i],roman[i],p.country,p.region,placeLabel(p),p.code]
    .some(s=>!!s&&s.toLowerCase()===text));
  return match.length===1?match[0]:undefined;
}

// Several distinct cities may share a country and state. Never select the
// first match on population alone or reuse an index after provider reordering.
export function disambiguateCity(json:string,city:string,choice?:PlaceChoice){
  const rows=JSON.parse(json).results;
  if(!Array.isArray(rows))throw Error('No city');
  const exact=rows.filter(row=>typeof row?.name==='string'&&row.name.toLowerCase()===city.toLowerCase()&&
    /^PPL/.test(row.feature_code)&&Number.isFinite(row.latitude)&&Number.isFinite(row.longitude)&&
    Math.abs(row.latitude)<=90&&Math.abs(row.longitude)<=180&&typeof row.timezone==='string');
  if(!exact.length)throw Error('No city');
  if(exact.length===1&&!choice)return json;
  if(exact.some(row=>row.admin1!=null&&!label(row.admin1)))throw Error('Unverified city');
  const options:PlaceChoice[]=exact.slice(0,5).map(row=>({id:row.id,name:label(row.name),country:label(row.country),
    region:label(row.admin1),code:row.country_code}));
  if(!options.every(entry=>validPlace(entry,city)))throw Error('Unverified city');
  const index=choice&&validPlace(choice,city)?options.findIndex(p=>p.id===choice.id&&p.code===choice.code&&
    p.region===choice.region):-1;
  if(index<0)throw new AmbiguousWeatherCity(options);
  return JSON.stringify({results:[exact[index]]});
}
