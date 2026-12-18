import React,{useState} from 'react';
import {View,Text,TextInput,StyleSheet} from 'react-native';
import {Sheet,Action} from './AssistantUI';
import {AudioLines,ShieldCheck,NotebookPen} from './icons';
import {d} from './Dashboard';
import {design} from './design';
import {checkScam} from './scam';

export function MessageCheck({initial,close,speak,spoken}:{initial:string;close:()=>void;speak:(text:string)=>void;spoken:boolean}){
  const [draft,edit]=useState(initial),[result,show]=useState<string[]>([]);
  function check(){
    const output=checkScam(draft);show(output.split('\n\n'));
    if(spoken)speak(output);
  }
  return <Sheet fullHeight title="Check a message" close={close}>
    {result.length?<><Text style={d.muted}>Message you checked</Text><Text selectable numberOfLines={4} style={s.preview}>{draft}</Text>
      <View style={s.report}><ShieldCheck size={23} color={result.length>1?design.color.warning:design.color.accent}/>
        <Text accessibilityRole="header" style={d.section}>{result[0]}</Text>
        {result.slice(1,-1).map(line=><Text selectable key={line} style={s.reason}>{line}</Text>)}</View>
      {result.length>1&&<Text style={d.subtitle}>{result[result.length-1]}</Text>}
      <Action icon={AudioLines} title="Read explanation" onPress={()=>speak(result.join('\n\n'))}/>
      <Action icon={NotebookPen} title="Edit message" onPress={()=>show([])}/>
      <Action title="Clear message" onPress={()=>{edit('');show([]);}}/></>:
      <><Text style={d.subtitle}>Paste the message to check its wording on this phone.</Text>
        <TextInput multiline accessibilityLabel="Message to check" placeholder="Paste a message" placeholderTextColor={design.color.secondary} maxLength={4000}
          style={s.editor} value={draft} onChangeText={edit}/>
        <Action primary icon={ShieldCheck} title="Check for warning signs" disabled={!draft.trim()} onPress={check}/></>}
  </Sheet>;
}
const s=StyleSheet.create({editor:{minHeight:155,textAlignVertical:'top',padding:16,borderRadius:18,color:design.color.text,backgroundColor:design.color.raised,fontSize:17,lineHeight:24},
  preview:{padding:16,color:design.color.secondary,backgroundColor:design.color.raised,borderRadius:18,fontSize:16,lineHeight:23},
  report:{padding:18,gap:12,backgroundColor:design.color.surface,borderRadius:18,borderLeftWidth:3,borderLeftColor:design.color.warning},
  reason:{color:design.color.text,fontSize:16,lineHeight:24}});
