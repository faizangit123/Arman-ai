// Isolated Expo test entry. Never import this from App or a runtime module.
import React from 'react';
import {registerRootComponent} from 'expo';
import * as SecureStore from 'expo-secure-store';
import {TravelApp} from '../App';
import {TripDesk,type Sandbox,type Fare} from '../tripCheckout';
import type {Trip} from '../searchReview';

const key='verification.checkout.v1';
const receipt='verification.receipt.v1';
function offer(trip:Trip,id:string,total:number):Fare{
  const checked=Date.now();
  return {id,service:'Fixture rail '+id,depart:trip.day+' 18:45',arrive:trip.day+' 22:45',
    cabin:trip.travelClass||'Sleeper',stops:2,luggage:'1 bag',terms:'Non-refundable',
    passengerLabel:trip.travellers+' test travellers',paymentLabel:'Simulated payment',
    base:total-10000,fees:10000,savings:0,discount:'Coupon rejected. Members only.',
    total,currency:'INR',checked,expires:checked+600000};
}
const fixture:Sandbox={
  merchant:'Offline test operator',
  async list(t){
    if(t.kind!=='rail'||t.from!=='Delhi'||t.to!=='Jaipur'||t.travellers!==2||t.time)return [];
    return [offer(t,'R1',480000),offer(t,'R2',420000)];
  },
  async refresh(t,id){return offer(t,id,id==='R2'?450000:480000);},
  async checkout(_,fare,attempt){
    if(await SecureStore.getItemAsync(receipt))throw Error('Duplicate checkout');
    await SecureStore.setItemAsync(receipt,JSON.stringify({attempt,offer:fare.id,total:fare.total,
      currency:'INR',state:'confirmed',reference:'TEST-ONLY-27'}));
    throw Error('Simulated lost acknowledgement');
  },
  async status(attempt){
    const result=JSON.parse(await SecureStore.getItemAsync(receipt)??'null');
    if(!result||result.attempt!==attempt)throw Error('No matching attempt');
    return result;
  }
};
const desk=new TripDesk(fixture,{
  read:()=>SecureStore.getItemAsync(key),
  write:value=>value===null?SecureStore.deleteItemAsync(key):SecureStore.setItemAsync(key,value)
});
registerRootComponent(()=> <TravelApp desk={desk}/>);
