import React from 'react';
import {Text,View} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import {design} from './design';

export type MessageRow={id:string;title:string;detail:string;important:boolean;reply:boolean};
export function MessagePicker({email,rows,choose,close}:{email:boolean;rows:MessageRow[];choose:(id:string,reply:boolean)=>void;close:()=>void}){
  return <Sheet title={email?'Inbox results':'WhatsApp previews'} close={close}>
    {rows.map(row=><View key={row.id} style={{backgroundColor:design.color.raised,borderRadius:20,padding:16,gap:8}}>
      <Text style={{color:design.color.secondary,fontSize:14}}>{email?'Email':'Android notification'}{row.important?' · Important':''}</Text>
      <Text selectable style={{fontSize:18,fontWeight:'600',color:design.color.text}}>{row.title}</Text>
      <Text selectable numberOfLines={3} style={{fontSize:16,lineHeight:22,color:design.color.secondary}}>{row.detail}</Text>
      <Action title={email?'Read email':'Read preview'} onPress={()=>choose(row.id,false)}/>
      {row.reply && <Action title="Prepare reply" onPress={()=>choose(row.id,true)}/>}
    </View>)}
  </Sheet>;
}
