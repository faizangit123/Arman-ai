import {disambiguateCity,type PlaceChoice} from './placeChoice.ts';
import type {Rain} from './mission.ts';
import {cityName} from './searchReview.ts';
import {privateTripClause} from './tripLanguage.ts';
export type WeatherRead=(kind:'geocode'|'forecast',query:string)=>Promise<{json:string;checked:number}>;
export async function forecastRain(city:string,day:string,signal:AbortSignal,read:WeatherRead,choice?:PlaceChoice):Promise<Rain>{
  if(!cityName(city)||privateTripClause(city)||city.length>54||!/^\d{4}-\d\d-\d\d$/.test(day)||signal.aborted)throw Error('Invalid city or day');
  const geocode=await read('geocode',city);
  if(signal.aborted)throw Error('Interrupted');
  const names=JSON.parse(disambiguateCity(geocode.json,city,choice)).results;
  if(!Array.isArray(names))throw Error('No city');
  const matches=names.filter(r=>typeof r?.name==='string'&&r.name.toLowerCase()===city.toLowerCase()&&
    /^PPL/.test(r.feature_code)&&Number.isFinite(r.latitude)&&Math.abs(r.latitude)<=90&&
    Number.isFinite(r.longitude)&&Math.abs(r.longitude)<=180&&typeof r.timezone==='string');
  if(!matches.length)throw Error('No city');
  const top=matches[0];
  if(matches.slice(1).some(r=>r.country_code!==top.country_code||r.admin1!==top.admin1))
    throw Error('ambiguous');
  const coordinates=top.latitude.toFixed(3)+','+top.longitude.toFixed(3);
  const data=await read('forecast',coordinates);
  if(signal.aborted)throw Error('Interrupted');
  const report=JSON.parse(data.json),index=report.daily?.time?.indexOf(day);
  if(!Array.isArray(report.daily?.time)||index<0||report.timezone!==top.timezone||
    !Number.isFinite(report.latitude)||!Number.isFinite(report.longitude)||
    Math.abs(report.latitude-top.latitude)>.6||Math.abs(report.longitude-top.longitude)>.6)
    throw Error('Location or date mismatch');
  const amounts=['rain_sum','showers_sum'].map(k=>report.daily[k]?.[index]);
  if(amounts.some((v,i)=>!Number.isFinite(v)||v<0||report.daily_units?.[['rain_sum','showers_sum'][i]]!=='mm'))
    throw Error('Unverified precipitation');
  return {city,day,zone:report.timezone,checked:data.checked,mm:Math.round((amounts[0]+amounts[1])*100)/100,
    url:'https://api.open-meteo.com/v1/forecast?latitude='+top.latitude.toFixed(3)+'&longitude='+top.longitude.toFixed(3)+
      '&daily=rain_sum,showers_sum&timezone=auto&forecast_days=3'};
}
