import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import type {LucideIcon} from './icons';
import {design} from './design';

export type DestinationRow={disabled?:boolean;title:string;detail:string;icon:LucideIcon;open:()=>void;group:'Your day'|'Actions'|'Settings'};
export function AssistantMenu({rows,close,initial='Your day'}:{rows:DestinationRow[];close:()=>void;initial?:DestinationRow['group']}){
  const [group,select]=useState(initial),[query,search]=useState('');
  const term=query.trim().toLocaleLowerCase();
  const shown=rows.filter(r=>term?(r.title+' '+r.detail).toLocaleLowerCase().includes(term):r.group===group);
  return <Sheet fullHeight title="Menu" close={close}>
    <TextInput accessibilityLabel="Search Arman menu" placeholder="Find a tool or setting" placeholderTextColor={design.color.secondary}
      value={query} onChangeText={search} returnKeyType="search" style={s.field}/>
    <View style={s.tabs}>{(['Your day','Actions','Settings'] as const).map(key=><Pressable key={key} accessibilityRole="tab"
      accessibilityState={{selected:!term&&group===key}} onPress={()=>{select(key);search('');}} style={[s.tab,!term&&group===key&&s.current]}>
      <Text style={s.label}>{key}</Text></Pressable>)}</View>
    {shown.map(row=><Action key={row.title} disabled={row.disabled} title={row.title} detail={row.detail} icon={row.icon} onPress={row.open}/>)}
    {!shown.length&&<Text style={s.label}>No matching tools or settings.</Text>}
  </Sheet>;
}
const s=StyleSheet.create({field:{backgroundColor:'#0C313A',borderWidth:1,borderColor:'#246372',borderRadius:17,minHeight:50,paddingHorizontal:16,fontSize:16,color:design.color.text},
  tabs:{flexDirection:'row',backgroundColor:'#051F26',borderRadius:18,padding:3,marginVertical:6},tab:{flex:1,minHeight:46,borderRadius:15,justifyContent:'center',alignItems:'center'},
  current:{backgroundColor:'#075865'},label:{fontSize:15,color:design.color.text,fontWeight:'600'}});
