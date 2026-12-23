import React,{useEffect,useRef,useState} from 'react';
import {NativeModules,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action} from './AssistantUI';
import {CalendarDays} from './icons';
import {d} from './Dashboard';
import {design} from './design';
import {changedDetails,cityName,dayOfTravel,reviewIssue,tripLimit,travelClass,searchQuery,searchUrl,type Trip,type SearchDraft} from './searchReview';

import {money,fareSummary,statusMessage,type Journey,type TripAction} from './tripCheckout';

export function FarePanel({value,busy,act}:{value:Journey|null;busy:boolean;act:(action:TripAction,approval?:Journey)=>void}){
  return <View style={{gap:8}}>
    <Text accessibilityRole="header" style={d.section}>Sandbox checkout</Text>
    <Text style={d.muted}>Test only · No real payment or booking</Text>
    {value&&<Text style={d.label}>{value.merchant}</Text>}
    {value?.phase==='attempt'?<>
      <Text style={d.subtitle} accessibilityLiveRegion="polite">{statusMessage(value.result)}</Text>
      <Text style={d.muted}>{fareSummary(value.fare)}</Text>
      <Action title="Check booking status" disabled={busy} onPress={()=>act('status')}/>
    </>:<>
      {value?.phase==='options'&&value.fares.map((f,i)=><Action key={f.id} disabled={busy}
        title={'Choose option '+(i+1)} detail={fareSummary(f)+' · '+f.stops+' stops · '+f.luggage+' · Checked '+new Date(f.checked).toLocaleTimeString()}
        onPress={()=>act((['first','second','third'] as const)[i])}/>)}
      {value&&value.phase!=='options'&&<>
        {!!value.change&&<Text accessibilityLiveRegion="polite" style={d.label}>{value.change}</Text>}
        <Text style={d.subtitle}>{fareSummary(value.fare)}</Text>
        <Text style={d.muted}>{value.fare.stops} stops · {value.fare.luggage}</Text>
        <Text style={d.muted}>{value.fare.passengerLabel} · {value.fare.paymentLabel}</Text>
        <Text style={d.muted}>Base {money(value.fare.base)} · Fees {money(value.fare.fees)} · Savings {money(value.fare.savings)}</Text>
        <Text style={d.muted}>{value.fare.discount}</Text>
        <Text style={d.muted}>Checked {new Date(value.fare.checked).toLocaleTimeString()} · Expires {new Date(value.fare.expires).toLocaleTimeString()}</Text>
        {value.phase==='review'?<Action primary title={'Approve sandbox checkout for '+money(value.fare.total)}
          disabled={busy} onPress={()=>act('confirm',value)}/>:
          <Action title="Review fare" disabled={busy} onPress={()=>act('review')}/>}
        <Action title="Decline checkout" disabled={busy} onPress={()=>act('decline')}/>
      </>}
      <Action title="Compare fares" disabled={busy} onPress={()=>act('list')}/>
    </>}
  </View>;
}

export function SearchReview({value,fares,previous,openTrip,pause,busy,save,city,remember,onEditor}:{
  value:SearchDraft;fares?:React.ReactNode;previous:string;openTrip:(trip:Trip)=>Promise<string>;pause:()=>void;
  busy:boolean;save:(draft:SearchDraft|null)=>Promise<void>;city:string;remember:(v:string)=>Promise<void>;onEditor:(editing:boolean)=>void}){
  const [edit,change]=useState(value);
  const [editing,showEditor]=useState(!!reviewIssue(value));
  useEffect(()=>{
    onEditor(editing);
    return ()=>onEditor(false);
  },[editing,onEditor]);
  const [status,report]=useState('');
  const lock=useRef(false);
  const [working,setWorking]=useState(false);
  const last=useRef(value);
  useEffect(()=>{
    const updated=changedDetails(last.current,value);
    last.current=value;
    change(value.kind==='web'||(value.budget!=='invalid'&&value.travelClass!=='invalid')?value:
      {...value,budget:value.budget==='invalid'?'':value.budget,travelClass:value.travelClass==='invalid'?'':value.travelClass});
    showEditor(!!reviewIssue(value));report(updated.length?'Updated · '+updated.join(', '):'');
  },[value]);
  const disabled=busy||working;
  async function act(kind:'review'|'cancel'|'open'|'remember'){
    if(disabled||lock.current)return;
    lock.current=true;setWorking(true);report('');
    try{
      if(kind==='cancel'){await save(null);return;}
      if(kind==='remember'&&value.kind!=='web'){
        await remember(value.from);
        report('Departure city saved. You can change it in Memory and context.');
        return;
      }
      if(kind==='review'){
        const next=edit.kind==='web'?edit:{...edit,day:dayOfTravel(edit.day),
          budget:edit.budget?tripLimit(edit.budget)||edit.budget:undefined,
          travelClass:edit.travelClass?travelClass(edit.kind,edit.travelClass)||edit.travelClass:undefined};
        const error=reviewIssue(next);
        if(error){report(error);return;}
        if(next===value)showEditor(false);
        else await save(next);
        return;
      }
      if(editing||edit!==value)return;
      const issue=reviewIssue(value);
      if(issue){showEditor(true);report(issue);return;}
      if(value.kind!=='web'){report(await openTrip(value));return;}
      await NativeModules.ArmanApps.openWebsite(searchUrl(value));
      report('Search handed to Android. Arman has not verified any results or made a booking.');
    }catch{report(kind==='open'?'Android could not open the search. Review it or try again.':'This phone could not save the change. Try again.');}
    finally{lock.current=false;setWorking(false);}
  }
  function input(label:string,text:string,update:(s:string)=>void,hint:string,limit=80){
    return <View style={{gap:4}}><Text style={d.muted}>{label}</Text>
      <TextInput value={text} accessibilityLabel={label} style={s.field} placeholder={hint}
        editable={!disabled} maxLength={limit} onChangeText={v=>{report('');update(v);}}
        multiline={limit>80} placeholderTextColor={design.color.secondary}/></View>;
  }
  return <View style={s.card}>
    <Text accessibilityRole="header" style={d.section}>{edit.kind==='web'?'Web search':edit.kind==='rail'?'Plan a train trip':'Plan a flight'}</Text>
    {editing&&!!reviewIssue(value)&&<Text style={d.subtitle}>{reviewIssue(value)}</Text>}
    {editing?edit.kind==='web'?input('Search query',edit.query,query=>change({...edit,query}),'What would you like to check?',320):<>
      <Action title={edit.kind==='rail'?'Switch to flights':'Switch to trains'} disabled={disabled}
        onPress={()=>change({...edit,kind:edit.kind==='rail'?'flight':'rail',travelClass:undefined})}/>
      {input('From',edit.from,from=>change({...edit,from}),'Departure city')}
      {input('To',edit.to,to=>change({...edit,to}),'Destination city')}
      <Action icon={CalendarDays} title="Swap cities" disabled={disabled} onPress={()=>change({...edit,from:edit.to,to:edit.from})}/>
      {input('Travel date',edit.day,day=>change({...edit,day}),'YYYY-MM-DD or Friday')}
      {input('Preferred time',edit.time,time=>change({...edit,time}),'Any time')}
      {input(edit.kind==='rail'?'Rail class':'Cabin',edit.travelClass??'',travelClass=>change({...edit,travelClass}),
        edit.kind==='rail'?'Any class, Sleeper or 3A':'Any cabin, Economy or Business',32)}
      {input('Total budget in rupees',edit.budget??'',budget=>change({...edit,budget}),'No limit',16)}
      <View style={d.between}>
        <Action title="Fewer" disabled={disabled||edit.travellers===1} onPress={()=>change({...edit,travellers:edit.travellers-1})}/>
        <Text style={d.label}>{edit.travellers} {edit.travellers===1?'traveller':'travellers'}</Text>
        <Action title="More" disabled={disabled||edit.travellers===9} onPress={()=>change({...edit,travellers:edit.travellers+1})}/>
      </View>
    </>:<Text selectable style={s.query}>{searchQuery(value)}</Text>}
    {!editing&&fares}
    {!editing&&value.kind!=='web'&&!fares&&<Text style={d.subtitle} accessibilityLiveRegion="polite">
      {value.kind==='rail'?'No live rail connection. Seats, waitlist, cancellation terms and total fare are unverified.':
        'No live flight connection. Seats, baggage, refund rules and total fare are unverified.'}
    </Text>}
    <Text style={d.muted}>{editing?'Only the reviewed search will be used.':'Opening Google sends the displayed search to Google. Verify results there.'}
      {edit.kind!=='web'?' Check live fares, payment and ticket status with the provider.':''}</Text>
    {!!(status||(!editing&&previous))&&<Text accessibilityLiveRegion="polite" style={d.subtitle}>{status||previous}</Text>}
    <Action primary title={editing?'Review search':'Open Google search'} onPress={()=>void act(editing?'review':'open')} disabled={disabled}/>
    {!editing&&<Action title="Edit search" disabled={disabled} onPress={()=>{report('');showEditor(true);}}/>}
    {!editing&&value.kind!=='web'&&!!cityName(value.from)&&(city===cityName(value.from)?
      <Text style={d.muted}>Saved departure city · {city}</Text>:
      <Action title={'Remember '+cityName(value.from)+' as my departure city'} detail={city?'Replace '+city+' for future trips on this phone.':'Use it for future trips on this phone.'}
        disabled={disabled} onPress={()=>void act('remember')}/>)}
    {!editing&&value.kind!=='web'&&<Action title="Pause trip" disabled={disabled} onPress={pause}/>}
    <Action title="Cancel search" detail="Dismiss this request. Previous messages stay in history." disabled={disabled} onPress={()=>void act('cancel')}/>
  </View>;
}
const s=StyleSheet.create({
  card:{gap:10,backgroundColor:design.color.surface,borderRadius:22,padding:16,width:'100%'},
  field:{fontFamily:design.type.family,color:design.color.text,fontSize:17,minHeight:50,padding:12,backgroundColor:'white',borderRadius:15,borderWidth:1,borderColor:design.color.line},
  query:{fontFamily:design.type.family,fontSize:19,color:design.color.text,lineHeight:26},
});
