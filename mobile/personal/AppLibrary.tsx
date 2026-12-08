import React,{useState} from 'react';
import {Text,TextInput} from 'react-native';
import {Action} from './AssistantUI';
import {LayoutGrid} from './icons';
import {d} from './Dashboard';
import {design} from './design';

export function AppLibrary({apps,issue,open,store}:{apps?:string[];issue:string;open:(name:string)=>void;store:(name:string)=>void}){
  const [filter,search]=useState(''),[limit,more]=useState(15);
  const query=filter.trim(),visible=(apps??[]).filter(name=>name.toLowerCase().includes(query.toLowerCase()));
  return <><TextInput value={filter} onChangeText={s=>{search(s);more(15);}} accessibilityLabel="Search apps" placeholder="Find an app" autoCapitalize="none" maxLength={100}
    placeholderTextColor={design.color.secondary} style={{paddingHorizontal:16,minHeight:50,borderRadius:16,backgroundColor:design.color.raised,color:design.color.text,fontSize:16}}/>
    {!!issue&&<Text style={d.subtitle}>{issue}</Text>}
    {!issue&&!visible.length&&<Text style={d.subtitle}>{!apps?'Reading apps from Android…':'No matching launchable apps.'}</Text>}
    {!!query&&<Action primary title={'Find '+query+' in Google Play'} detail="Open the store to review or install." onPress={()=>store(query)}/>}
    {visible.slice(0,limit).map(name=><Action key={name} icon={LayoutGrid} title={name} onPress={()=>open(name)}/>)}
    {visible.length>limit&&<Action title="Show more apps" onPress={()=>more(n=>n+25)}/>}</>;
}
