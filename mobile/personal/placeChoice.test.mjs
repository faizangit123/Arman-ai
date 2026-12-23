import {test} from 'node:test';
import assert from 'node:assert/strict';
import {choosePlace,disambiguateCity,AmbiguousWeatherCity} from './placeChoice.ts';

const base={name:'Riverton',latitude:10,longitude:10,timezone:'UTC',country:'India',country_code:'IN',feature_code:'PPL'};
const a={...base,id:332,admin1:'Bihar'},b={...base,id:78,admin1:'Assam'};
const geo=(...results)=>JSON.stringify({results});
test('place selection needs a unique match and keeps the same ID after reordering',()=>{
  let choices;
  assert.throws(()=>disambiguateCity(geo(a,b),'Riverton'),error=>{
    choices=error.choices;
    return error instanceof AmbiguousWeatherCity;
  });
  assert.equal(choosePlace(choices,'India'),undefined);
  const selected=choosePlace(choices,'दूसरी');
  assert.equal(selected.id,b.id);
  assert.equal(choosePlace(choices,'the one in Assam'),selected);
  assert.equal(JSON.parse(disambiguateCity(geo(b,a),'Riverton',selected)).results[0].id,b.id);
  assert.throws(()=>disambiguateCity(geo(a),'Riverton',selected),/ambiguous/);
  assert.throws(()=>disambiguateCity(geo({...b,admin1:'Other'}),'Riverton',selected),/ambiguous/);
  assert.throws(()=>disambiguateCity(geo(a,{...b,admin1:'https://spoof.me'}),'Riverton'),/Unverified/);
});
