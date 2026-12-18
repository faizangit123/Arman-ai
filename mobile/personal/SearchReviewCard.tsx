import React,{useEffect,useRef,useState} from 'react';
import {Linking,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action} from './AssistantUI';
import {CalendarDays} from './icons';
import {d} from './Dashboard';
import {design} from './design';
import {changedDetails,cityName,dayOfTravel,reviewIssue,searchQuery,searchUrl,type SearchDraft} from './searchReview';

export function SearchReview({value,busy,save,city,remember,onEditor}:{value:SearchDraft;busy:boolean;save:(draft:SearchDraft|null)=>Promise<void>;city:string;remember:(v:string)=>Promise<void>;onEditor:(editing:boolean)=>void}){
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
    change(value);showEditor(!!reviewIssue(value));report(updated.length?'Updated · '+updated.join(', '):'');
  },[value]);
  const disabled=busy||working;
  async function act(kind:'review'|'cancel'|'open'|'remember'){
    if(disabled||lock.current)return;
    lock.current=true;setWorking(true);report('');
    try{
      if(kind==='cancel'){await save(null);return;}
      if(kind==='remember'&&value.kind==='flight'){
        await remember(value.from);
        report('Departure city saved. You can change it in Memory and context.');
        return;
      }
      if(kind==='review'){
        const next=edit.kind==='flight'?{...edit,day:dayOfTravel(edit.day)}:edit;
        const error=reviewIssue(next);
        if(error){report(error);return;}
        if(next===value)showEditor(false);
        else await save(next);
        return;
      }
      if(editing||edit!==value)return;
      const issue=reviewIssue(value);
      if(issue){showEditor(true);report(issue);return;}
      await Linking.openURL(searchUrl(value));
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
    <Text accessibilityRole="header" style={d.section}>{edit.kind==='flight'?'Plan a trip':'Web search'}</Text>
    {editing&&!!reviewIssue(value)&&<Text style={d.subtitle}>{reviewIssue(value)}</Text>}
    {editing?edit.kind==='web'?input('Search query',edit.query,query=>change({...edit,query}),'What would you like to check?',320):<>
      {input('From',edit.from,from=>change({...edit,from}),'Departure city')}
      {input('To',edit.to,to=>change({...edit,to}),'Destination city')}
      <Action icon={CalendarDays} title="Swap cities" disabled={disabled} onPress={()=>change({...edit,from:edit.to,to:edit.from})}/>
      {input('Travel date',edit.day,day=>change({...edit,day}),'YYYY-MM-DD or Friday')}
      {input('Preferred time',edit.time,time=>change({...edit,time}),'Any time')}
      <View style={d.between}>
        <Action title="Fewer" disabled={disabled||edit.travellers===1} onPress={()=>change({...edit,travellers:edit.travellers-1})}/>
        <Text style={d.label}>{edit.travellers} {edit.travellers===1?'traveller':'travellers'}</Text>
        <Action title="More" disabled={disabled||edit.travellers===9} onPress={()=>change({...edit,travellers:edit.travellers+1})}/>
      </View>
    </>:<Text selectable style={s.query}>{searchQuery(value)}</Text>}
    <Text style={d.muted}>{editing?'Only the reviewed search will be used.':'Opening Google sends the displayed search to Google. Verify results there.'}
      {edit.kind==='flight'?' Fares, discounts and booking are handled outside Arman.':''}</Text>
    {!!status&&<Text accessibilityLiveRegion="polite" style={d.subtitle}>{status}</Text>}
    <Action primary title={editing?'Review search':'Open Google search'} onPress={()=>void act(editing?'review':'open')} disabled={disabled}/>
    {!editing&&<Action title="Edit search" disabled={disabled} onPress={()=>{report('');showEditor(true);}}/>}
    {!editing&&value.kind==='flight'&&!!cityName(value.from)&&(city===cityName(value.from)?
      <Text style={d.muted}>Saved departure city · {city}</Text>:
      <Action title={'Remember '+cityName(value.from)+' as my departure city'} detail={city?'Replace '+city+' for future trips on this phone.':'Use it for future trips on this phone.'}
        disabled={disabled} onPress={()=>void act('remember')}/>)}
    <Action title="Cancel search" detail="Dismiss this request. Previous messages stay in history." disabled={disabled} onPress={()=>void act('cancel')}/>
  </View>;
}
const s=StyleSheet.create({
  card:{gap:10,backgroundColor:design.color.surface,borderRadius:22,padding:16,width:'100%'},
  field:{fontFamily:design.type.family,color:design.color.text,fontSize:17,minHeight:50,padding:12,backgroundColor:'white',borderRadius:15,borderWidth:1,borderColor:design.color.line},
  query:{fontFamily:design.type.family,fontSize:19,color:design.color.text,lineHeight:26},
});
