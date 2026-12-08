import React,{useEffect,useState} from 'react';
import {AppState,Linking,PermissionsAndroid,Text,TextInput,View} from 'react-native';
import type {ExistingContact as Contact} from 'expo-contacts';
import {Action,Sheet} from './AssistantUI';
import {d} from './Dashboard';
import {MessageCircle,ArrowLeft} from './icons';
import {phoneNumber,emailAddress,type Destination,type Handoff} from './communication';
import {design} from './design';

type Medium='call'|'sms'|'email'|'whatsapp';
export function ContactBook({close,review}:{close:()=>void;review:(request:Handoff,to:Destination)=>void}){
  const [access,setAccess]=useState(false),[refresh,setRefresh]=useState(0),[query,search]=useState('');
  const [issue,setIssue]=useState(''),[pending,setPending]=useState(false),[people,setPeople]=useState<Contact[]>([]);
  const [selected,select]=useState<Contact|null>(null),[medium,choose]=useState<Medium>('call');
  const [address,setAddress]=useState(''),[body,write]=useState(''),[limit,setLimit]=useState(24);
  useEffect(()=>{
    let live=true;
    const check=()=>void PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS).then(granted=>{
      if(live){setAccess(granted);if(!granted){setPeople([]);select(null);}}
    }).catch(()=>{if(live)setIssue('Android could not check contact access.');});
    check();const sub=AppState.addEventListener('change',state=>{if(state==='active')check();});
    return ()=>{live=false;sub.remove();};
  },[refresh]);
  useEffect(()=>{
    if(!access)return;
    let live=true;setPending(true);setIssue('');setPeople([]);
    const timer=setTimeout(()=>void (async()=>{
      const c=await import('expo-contacts');
      const result=await c.getContactsAsync({name:query.trim()||undefined,pageSize:limit+1,
        sort:c.SortTypes.FirstName,fields:[c.Fields.Name,c.Fields.PhoneNumbers,c.Fields.Emails]});
      if(live)setPeople(result.data);
    })().catch(()=>{if(live)setIssue('Could not read these contacts. Check access or try again.');})
      .finally(()=>{if(live)setPending(false);}),160);
    return ()=>{live=false;clearTimeout(timer);};
  },[access,query,limit,refresh]);
  const numbers=[...new Set((selected?.phoneNumbers??[]).map(n=>phoneNumber(n.number??'')).filter((v):v is string=>!!v))];
  const emails=[...new Set((selected?.emails??[]).map(e=>emailAddress(e.email??'')).filter((v):v is string=>!!v))];
  const destinations=medium==='email'?emails:numbers;
  const target=destinations.includes(address)?address:destinations.length===1?destinations[0]:'';
  const field={minHeight:50,padding:14,color:design.color.text,backgroundColor:design.color.raised,borderRadius:15,fontSize:16};
  return <Sheet fullHeight title={selected?selected.name||'Contact':'Contacts'} close={()=>selected?select(null):close()}>
    {!!issue&&<Text style={d.subtitle} accessibilityLiveRegion="polite">{issue}</Text>}
    {!access?<><Text style={d.subtitle}>Choose a person from your phone to review a call or message.</Text>
      <Action primary title="Allow contact access" onPress={()=>void PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS).then(async result=>{
        if(result===PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN)await Linking.openSettings();
        else if(result!=='granted')setIssue('Contact access is off. You can still type a phone number in chat.');
        setRefresh(n=>n+1);
      }).catch(()=>setIssue('Could not open contact access.'))}/></>:selected?<><Text style={d.section}>Reach out</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{(['call','sms','whatsapp','email'] as const).map(m=><Action key={m}
        title={({call:'Call',sms:'SMS',whatsapp:'WhatsApp',email:'Email'})[m]} primary={medium===m} onPress={()=>{choose(m);setAddress('');}}/>)}</View>
      {destinations.length===0?<Text style={d.subtitle}>No usable {medium==='email'?'email address':'phone number'} saved for this contact.</Text>:
        destinations.map(value=><Action key={value} title={value} detail={value===target?'Selected destination':undefined} onPress={()=>setAddress(value)}/>)}
      {medium!=='call'&&<TextInput multiline accessibilityLabel="Message to contact" value={body} onChangeText={write} placeholder="Write your message" placeholderTextColor={design.color.secondary} maxLength={4000} style={[field,{minHeight:96,textAlignVertical:'top'}]}/>}
      <Action primary title={medium==='call'?'Review call':'Review message'} disabled={!target||(medium!=='call'&&!body.trim())}
        onPress={()=>review({kind:medium,recipient:selected.name||target,body:medium==='call'?'':body.trim()},{name:selected.name||target,address:target})}/>
      <Action icon={ArrowLeft} title="Choose another contact" onPress={()=>select(null)}/></>:
      <><TextInput accessibilityLabel="Find a contact" value={query} onChangeText={q=>{search(q);setLimit(24);}} placeholder="Search contacts" placeholderTextColor={design.color.secondary} style={field}/>
        {!people.length&&<Text style={d.subtitle}>{pending?'Reading contacts…':issue?'':'No matching contacts.'}</Text>}
        {people.slice(0,limit).map(person=><Action key={person.id} icon={MessageCircle} title={person.name||'Unnamed contact'} detail={person.phoneNumbers?.[0]?.number || person.emails?.[0]?.email}
          onPress={()=>{select(person);choose(person.phoneNumbers?.length?'call':'email');write('');setAddress('');}}/>)}
        {people.length>limit&&<Action title="Show more contacts" onPress={()=>setLimit(n=>n+24)}/>}</>}
  </Sheet>;
}
