import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import {design} from './design';
import {MessageCircle,FileText} from './icons';

export type MessageRow={id:string;title:string;detail:string;important:boolean;reply:boolean};
export function MessagePicker({email,account,rows,choose,close}:{email:boolean;account?:string;rows:MessageRow[];choose:(id:string,reply:boolean)=>void;close:()=>void}){
  const [search,setSearch]=useState(''),[mode,setMode]=useState<'All'|'Important'|'Can reply'>('All');
  const [selected,select]=useState<string|null>(null);
  const current=rows.find(row=>row.id===selected),term=search.trim().toLowerCase();
  const visible=rows.filter(row=>(mode==='All'||(mode==='Important'?row.important:row.reply))&&
    (row.title+' '+row.detail).toLowerCase().includes(term));
  return <Sheet fullHeight title={current?(email?'Email preview':'Notification preview'):email?'Inbox results':'WhatsApp previews'} close={current?()=>select(null):close}>
    {!!account&&email&&<Text selectable style={{color:design.color.secondary}}>{account}</Text>}
    {current?<><Text style={s.source}>{email?'Mailbox preview':'Android notification'}{current.important?' · Important':''}</Text>
      <Text selectable style={s.subject}>{current.title}</Text><Text selectable style={s.body}>{current.detail}</Text>
      <Action primary title={email?'Read email':'Read preview'} onPress={()=>choose(current.id,false)}/>
      {current.reply?<Action icon={MessageCircle} title="Prepare reply" onPress={()=>choose(current.id,true)}/>:
        <Text style={s.source}>{email?'A reply address is unavailable.':'Android did not provide a reply action for this notification.'}</Text>}</>:
      <><TextInput value={search} onChangeText={setSearch} accessibilityLabel="Search these messages" placeholder="Search these messages"
        placeholderTextColor={design.color.secondary} style={s.field}/>
        <View style={s.tabs}>{(['All','Important','Can reply'] as const).map(tab=><Pressable accessibilityRole="tab" key={tab} accessibilityState={{selected:tab===mode}}
          onPress={()=>setMode(tab)} style={[s.tab,tab===mode&&s.selected]}><Text style={s.label}>{tab}</Text></Pressable>)}</View>
        {visible.map(row=><Action key={row.id} icon={email?FileText:MessageCircle} title={row.title} detail={(row.important?'Important · ':'')+row.detail.slice(0,110)} onPress={()=>select(row.id)}/>)}
        {!visible.length&&<Text style={s.source}>No matching messages in these results.</Text>}</>}
  </Sheet>;
}
const s=StyleSheet.create({
  field:{minHeight:48,borderRadius:16,backgroundColor:design.color.raised,paddingHorizontal:16,color:design.color.text,fontSize:16},
  tabs:{flexDirection:'row',flexWrap:'wrap',gap:6},tab:{minHeight:48,borderRadius:16,paddingHorizontal:13,justifyContent:'center',backgroundColor:design.color.raised},
  selected:{backgroundColor:design.color.tint},label:{color:design.color.text,fontWeight:'600'},source:{color:design.color.secondary,fontSize:14,lineHeight:21},
  subject:{color:design.color.text,fontSize:24,fontWeight:'600'},body:{color:design.color.text,fontSize:17,lineHeight:25,marginVertical:10},
});
