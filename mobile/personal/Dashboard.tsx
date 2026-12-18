import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {Activity, Bell, CalendarDays, Camera, ChevronRight, FileText, Home, LayoutGrid, MessageCircle, Mic, NotebookPen, ShieldCheck, type LucideIcon} from './icons';
import {design} from './design';
import {Action} from './AssistantUI';


const c=design.color;
export type Tab='Home'|'Chat'|'Activity'|'Tools';
export type Tool='Meeting briefs'|'Reminders'|'Saved notes'|'Selected files'|'Scam checker'|'Photo input'|'Personal memory';
const groups:{title:string;tools:[Tool,LucideIcon,string][]}[]=[
  {title:'Capture',tools:[['Selected files',FileText,'Read a plain-text file'],['Photo input',Camera,'Ask about a photo'],['Scam checker',ShieldCheck,'Check a message']]},
  {title:'Organize',tools:[['Meeting briefs',CalendarDays,'Prepare from your calendar'],['Reminders',Bell,'Schedule or cancel'],['Saved notes',NotebookPen,'Read and edit notes'],['Personal memory',NotebookPen,'Preferences and relationships']]},
];
export function Navigation({tab,select}:{tab:Tab;select:(t:Tab)=>void}){
  const tabs:[Tab,LucideIcon][]=[['Home',Home],['Chat',MessageCircle],['Activity',Activity],['Tools',LayoutGrid]];
  return <View style={d.nav}>{tabs.map(([name,Icon])=><Pressable accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{selected:tab===name}} key={name} onPress={()=>select(name)} style={d.navItem}>
    <View style={[d.navIcon,tab===name && {backgroundColor:c.tint}]}><Icon size={19} color={tab===name?c.accent:c.secondary}/></View><Text style={[d.navLabel,tab===name && {color:c.accent}]}>{name}</Text></Pressable>)}</View>;
}
export function Toolkit({open,contacts,apps}:{open:(t:Tool)=>void;contacts:()=>void;apps:()=>void}){
  return <View style={d.page}><Text accessibilityRole="header" style={d.title}>Phone tools</Text>
    {groups.map(group=><React.Fragment key={group.title}><Text accessibilityRole="header" style={d.section}>{group.title}</Text>
      {group.tools.map(([title,icon,hint])=><Action key={title} icon={icon} title={title} detail={hint} onPress={()=>open(title)}/>)}</React.Fragment>)}
    <Text accessibilityRole="header" style={d.section}>Act</Text><View style={{gap:8}}><Action icon={MessageCircle} title="Contacts and messaging" detail="Choose a saved number or email address" onPress={contacts}/>
      <Action icon={LayoutGrid} title="Installed apps" detail="Find an app on this phone or in Google Play" onPress={apps}/></View></View>;
}
const font={fontFamily:design.type.family};
export const d=StyleSheet.create({
  page:{gap:10,paddingHorizontal:18,paddingTop:8,paddingBottom:18,width:'100%',maxWidth:720,alignSelf:'center'},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:9},
  between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  eyebrow:{...font,fontSize:13,letterSpacing:1.2,color:c.accent,fontWeight:'700'},
  title:{...font,color:c.text,fontSize:30,lineHeight:38,letterSpacing:-.7,fontWeight:'700'},
  subtitle:{...font,fontSize:16,color:c.secondary,lineHeight:23},
  section:{...font,fontSize:19,fontWeight:'700',color:c.text,marginTop:6},
  link:{...font,color:c.accent,fontSize:16,paddingVertical:8},
  meeting:{backgroundColor:c.surface,borderWidth:1,borderColor:c.line,padding:14,minHeight:60,borderRadius:18,flexDirection:'row',alignItems:'center',gap:12},
  label:{...font,fontWeight:'700',fontSize:16,color:c.text,flexShrink:1},
  muted:{...font,color:c.secondary,fontSize:14,lineHeight:20},
  nav:{flexDirection:'row',borderTopWidth:1,borderColor:c.line,paddingVertical:5,backgroundColor:c.surface},
  navItem:{flex:1,alignItems:'center',justifyContent:'center',minHeight:52,gap:2},
  navIcon:{borderRadius:15,width:48,height:28,alignItems:'center',justifyContent:'center'},
  navLabel:{...font,fontSize:13,textAlign:'center',color:c.secondary},
});
