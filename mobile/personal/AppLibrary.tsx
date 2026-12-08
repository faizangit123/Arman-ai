import React,{useState} from 'react';
import {Text,TextInput} from 'react-native';
import {Action} from './AssistantUI';
import {LayoutGrid} from './icons';
import {d} from './Dashboard';
import {design} from './design';

export type AppEntry={name:string;component:string;appId:string};
export function AppLibrary({apps,issue,open,store}:{apps?:AppEntry[];issue:string;open:(component:string)=>void;store:(name:string)=>void}){
  const [filter,search]=useState(''),[limit,more]=useState(15);
  const query=filter.trim(),visible=(apps??[]).filter(app=>(app.name+' '+app.appId).toLowerCase().includes(query.toLowerCase()));
  return <><TextInput value={filter} onChangeText={s=>{search(s);more(15);}} accessibilityLabel="Search apps" placeholder="Find an app" autoCapitalize="none" maxLength={100}
    placeholderTextColor={design.color.secondary} style={{paddingHorizontal:16,minHeight:50,borderRadius:16,backgroundColor:design.color.raised,color:design.color.text,fontSize:16}}/>
    {!!issue&&<Text style={d.subtitle}>{issue}</Text>}
    {!issue&&!visible.length&&<Text style={d.subtitle}>{!apps?'Reading apps from Android…':'No matching launchable apps.'}</Text>}
    {!!query&&<Action primary title={'Find '+query+' in Google Play'} detail="Open the store to review or install." onPress={()=>store(query)}/>}
    {visible.slice(0,limit).map(app=><Action key={app.component} icon={LayoutGrid} title={'Open '+app.name} detail={app.appId} onPress={()=>open(app.component)}/>)}
    {visible.length>limit&&<Action title="Show more apps" onPress={()=>more(n=>n+25)}/>}</>;
}
