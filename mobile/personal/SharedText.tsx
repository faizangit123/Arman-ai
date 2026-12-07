import React,{useState} from 'react';
import {Text,TextInput} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import {d} from './Dashboard';
import {design} from './design';

export function SharedText({text,close,submit}:{text:string;close:()=>void;submit:(text:string,summarize:boolean)=>void}){
  const [draft,setDraft]=useState(text);
  const [editing,setEditing]=useState(false);
  return <Sheet title="Shared text" close={close}>
    {editing?<TextInput accessibilityLabel="Edit shared text" multiline autoFocus value={draft} onChangeText={setDraft} maxLength={4000}
      style={{backgroundColor:design.color.raised,color:design.color.text,minHeight:112,padding:14,borderRadius:14,textAlignVertical:'top'}}/>:<Text selectable style={d.label}>{draft}</Text>}
    <Text style={d.muted}>Checked on your phone. Summaries use the first 1,600 characters.</Text>
    <Action title={editing?'Finish editing':'Edit shared text'} onPress={()=>setEditing(!editing)}/>
    <Action title="Summarize on this phone" disabled={!draft.trim()} onPress={()=>submit(draft.trim(),true)}/>
    <Action title="Check for a scam" disabled={!draft.trim()} onPress={()=>submit(draft.trim(),false)}/>
    <Action title="Clear shared text" onPress={close}/>
  </Sheet>;
}
