import React,{useEffect,useState} from 'react';
import {Alert,Pressable,Text,TextInput,View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {roles} from './relationships';
import {listFacts,type StoredFact} from './factStore';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {design} from './design';
import {cityName} from './searchReview';

type CityProps={city:string;remember:(value:string)=>Promise<void>};
function DepartureCity({city,remember}:CityProps){
  const [editing,edit]=useState(false),[value,write]=useState(city),[saving,save]=useState(false),[issue,report]=useState('');
  async function change(next:string){
    if(saving)return;
    save(true);report('');
    try{await remember(next);edit(false);write(next);report(next?'Departure city saved.':'Departure city forgotten.');}
    catch{report('Could not update this preference on the phone. Try again.');}
    finally{save(false);}
  }
  return <View style={{backgroundColor:design.color.surface,borderRadius:20,padding:16,gap:8}}>
    <Text style={d.label}>Departure city</Text>
    <Text style={d.subtitle}>{city||'No default city'}</Text>
    <Text style={d.muted}>For new flight searches on this phone. Changing this leaves existing drafts and chat history intact.</Text>
    {editing?<><TextInput value={value} accessibilityLabel="Departure city" onChangeText={write} editable={!saving}
      style={{borderRadius:15,minHeight:48,padding:12,backgroundColor:design.color.raised,color:design.color.text,fontSize:17}} maxLength={80}/>
      <Action primary title="Save departure city" disabled={saving||!cityName(value)} onPress={()=>void change(cityName(value))}/>
      <Action title="Cancel" disabled={saving} onPress={()=>edit(false)}/></>:
      <><Action title={city?'Change departure city':'Set departure city'} disabled={saving} onPress={()=>{report('');write(city);edit(true);}}/>
      {!!city&&<Action title="Forget departure city" disabled={saving} onPress={()=>Alert.alert('Forget departure city?',city,[{text:'Keep',style:'cancel'},{text:'Forget',onPress:()=>void change('')}])}/>}</>}
    {!!issue&&<Text accessibilityLiveRegion="polite" style={d.subtitle}>{issue}</Text>}
  </View>;
}
export type MemoryAction={kind:'forgetLink';role:string;id:string}|{kind:'edit';item:StoredFact;text:string}|{kind:'remove';item:StoredFact};
export function MemoryLibrary({act,city,remember}:CityProps&{act:(action:MemoryAction)=>void}){
  const [items,setItems]=useState<StoredFact[]>([]),[query,search]=useState('');
  const [error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [editing,edit]=useState<number|null>(null),[draft,setDraft]=useState('');
  const [section,select]=useState('All'),[people,setPeople]=useState<{role:string;name:string;id:string}[]>([]);
  const [linkIssue,setLinkIssue]=useState(''),[readingPeople,setReadingPeople]=useState(false);
  useEffect(()=>{
    if(section!=='People')return;
    let active=true;setReadingPeople(true);setLinkIssue('');
    void (async()=>{
      const Contacts=await import('expo-contacts');
      const granted=(await Contacts.getPermissionsAsync()).granted;
      const links=await Promise.all(roles.map(async role=>{
        const id=await SecureStore.getItemAsync('contact.role.'+role.replace(/ /g,'.'));
        if(!id)return null;
        const contact=granted?await Contacts.getContactByIdAsync(id,[Contacts.Fields.Name]).catch(()=>null):null;
        return {role,id,name:contact?.name??(granted?'Contact unavailable':'Contact access is off')};
      }));
      if(active)setPeople(links.filter((p):p is {role:string;name:string;id:string}=>p!==null));
    })().catch(()=>{if(active)setLinkIssue('Could not read contact relationships.');}).finally(()=>{if(active)setReadingPeople(false);});
    return ()=>{active=false;};
  },[section]);
  useEffect(()=>{
    let mounted=true;setLoading(true);
    void listFacts(query).then(rows=>{if(mounted){setItems(rows);setError('');}}).catch(()=>{if(mounted)setError('Could not read your saved memories.');}).finally(()=>{if(mounted)setLoading(false);});
    return ()=>{mounted=false;};
  },[query]);
  const field={minHeight:48,fontSize:16,borderRadius:16,padding:12,color:design.color.text,backgroundColor:design.color.raised};
  const matching=items.filter(item=>section==='All'||(section==='Preferences'?item.kind==='preference':section==='Places'?item.kind==='place':item.kind==='commitment'));
  const peopleShown=people.filter(item=>(item.name+' '+item.role).toLowerCase().includes(query.trim().toLowerCase()));
  return <View style={{gap:12}}>
    <TextInput accessibilityLabel="Search memories" placeholder="Search your memories" placeholderTextColor={design.color.secondary} style={field} value={query} onChangeText={search}/>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{['All','Preferences','People','Commitments','Places'].map(label=><Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:section===label}} onPress={()=>{select(label);edit(null);}} style={{minHeight:48,justifyContent:'center',borderRadius:18,paddingHorizontal:13,backgroundColor:label===section?design.color.raised:design.color.background}}><Text style={d.label}>{label}</Text></Pressable>)}</View>
    {section==='People'?<>
      {!!(linkIssue||readingPeople||!peopleShown.length)&&<Text style={d.subtitle}>{linkIssue || (readingPeople?'Reading relationships…':query?'No matching relationships.':'No contact relationships saved. Say “Remember that my manager is” followed by their contact name.')}</Text>}
      {peopleShown.map(person=><View key={person.role} style={d.page}><Text style={d.muted}>{person.role}</Text><Text style={d.label}>{person.name}</Text>
        <Action title={'Forget '+person.role+' relationship'} onPress={()=>Alert.alert('Forget this relationship?',person.role+' · '+person.name,[{text:'Keep',style:'cancel'},{text:'Forget',onPress:()=>act({kind:'forgetLink',role:person.role,id:person.id})}])}/></View>)}
    </>:<>
    {['All','Places','Preferences'].includes(section)&&('departure city '+city).toLowerCase().includes(query.trim().toLowerCase())&&
      <DepartureCity city={city} remember={remember}/>}
    {error || loading || !matching.length?<Text style={d.subtitle}>{error || (loading?'Reading memories…':query?'No other matching memories.':'No other saved entries in this category.')}</Text>:null}
    {matching.map(item=><View key={item.id} style={{backgroundColor:design.color.raised,borderRadius:20,padding:16,gap:8}}>
      <Text style={d.muted}>{item.kind} · {new Date(item.created).toLocaleDateString()}</Text>
      <Text selectable style={d.subtitle}>{item.source}</Text>
      {!!item.due && <Text style={d.muted}>Due {new Date(item.due).toLocaleString()}</Text>}
      {editing===item.id?<><TextInput accessibilityLabel="Revised memory" multiline style={field} maxLength={480} value={draft} onChangeText={setDraft}/>
        <Action title="Review change" disabled={!draft.trim()} onPress={()=>act({kind:'edit',item,text:draft.trim()})}/><Action title="Keep original" onPress={()=>edit(null)}/></>:
        <><Action title="Edit memory" onPress={()=>{edit(item.id);setDraft(item.source);}}/><Action title="Forget memory" onPress={()=>act({kind:'remove',item})}/></>}
    </View>)}</>}
  </View>;
}
