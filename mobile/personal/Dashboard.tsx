import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {Activity, Bell, CalendarDays, Camera, ChevronRight, FileText, Home, LayoutGrid, MessageCircle, Mic, NotebookPen, ShieldCheck, type LucideIcon} from './icons';
import {design} from './design';
import {Action} from './AssistantUI';


export type Tab='Home'|'Chat'|'Activity'|'Tools';
export type Tool='Meeting briefs'|'Reminders'|'Saved notes'|'Selected files'|'Scam checker'|'Photo input'|'Personal memory';
const groups:{title:string;tools:[Tool,LucideIcon,string][]}[]=[
  {title:'Capture',tools:[['Selected files',FileText,'Read a plain-text file'],['Photo input',Camera,'Ask about a photo'],['Scam checker',ShieldCheck,'Check a message']]},
  {title:'Organize',tools:[['Meeting briefs',CalendarDays,'Prepare from your calendar'],['Reminders',Bell,'Schedule or cancel'],['Saved notes',NotebookPen,'Read and edit notes'],['Personal memory',NotebookPen,'Preferences and relationships']]},
];
export function Navigation({tab,select}:{tab:Tab;select:(t:Tab)=>void}){
  const tabs:[Tab,LucideIcon][]=[['Home',Home],['Chat',MessageCircle],['Activity',Activity],['Tools',LayoutGrid]];
  return <View style={d.nav}>{tabs.map(([name,Icon])=><Pressable accessibilityRole="tab" accessibilityState={{selected:tab===name}} key={name} onPress={()=>select(name)} style={d.navItem}>
    <View style={[d.navIcon,tab===name && {backgroundColor:'#2c273f'}]}><Icon size={19} color={tab===name?'#d4c8ff':'#9899a7'}/></View><Text style={[d.navLabel,tab===name && {color:'#d1c7ff'}]}>{name}</Text></Pressable>)}</View>;
}
export function Tile({icon:Icon,title,hint,press}:{icon:LucideIcon;title:string;hint?:string;press:()=>void}){
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={press} style={({pressed})=>[d.tile,pressed && {opacity:.72}]}><Icon color="#c2b4ff" size={20}/><Text style={d.label}>{title}</Text>{hint && <Text style={d.muted}>{hint}</Text>}</Pressable>;
}
export function Toolkit({open,contacts,apps}:{open:(t:Tool)=>void;contacts:()=>void;apps:()=>void}){
  return <View style={d.page}><Text accessibilityRole="header" style={d.title}>Phone tools</Text>
    {groups.map(group=><React.Fragment key={group.title}><Text accessibilityRole="header" style={d.section}>{group.title}</Text>
      {group.tools.map(([title,icon,hint])=><Action key={title} icon={icon} title={title} detail={hint} onPress={()=>open(title)}/>)}</React.Fragment>)}
    <Text accessibilityRole="header" style={d.section}>Act</Text><View style={{gap:8}}><Action icon={MessageCircle} title="Contacts and messaging" detail="Choose a saved number or email address" onPress={contacts}/>
      <Action icon={LayoutGrid} title="Installed apps" detail="Find an app on this phone or in Google Play" onPress={apps}/></View></View>;
}
export const d=StyleSheet.create({
  page:{gap:10,paddingHorizontal:20,paddingTop:8,paddingBottom:18},row:{flexDirection:'row',alignItems:'center',gap:9},brand:{fontSize:24,fontWeight:'600',letterSpacing:-1,color:'#f3f2f8'},ai:{fontSize:11,color:'#aba8b9',letterSpacing:.4},
  between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},eyebrow:{fontSize:10,letterSpacing:1.6,color:'#b4accf',fontWeight:'600'},
  title:{color:design.color.text,fontSize:design.type.title,lineHeight:40,letterSpacing:-1.3,fontWeight:'600'},subtitle:{fontSize:design.type.body,color:design.color.secondary,lineHeight:22},
  pill:{backgroundColor:'#1f2028',borderRadius:20,paddingHorizontal:9,paddingVertical:5,flexDirection:'row',alignItems:'center',gap:6},dot:{width:6,height:6,borderRadius:3},small:{color:'#cacbd3',fontSize:11},
  greeting:{fontSize:34,lineHeight:40,letterSpacing:-1.4,fontWeight:'700',color:'#fff8fb',marginTop:4},welcome:{color:'#c8cbcc',lineHeight:21,fontSize:15,marginTop:5},voicePanel:{overflow:'hidden',alignItems:'center',padding:18,borderRadius:28,borderWidth:1,borderColor:'#7554ac',gap:6},typeButton:{backgroundColor:'#292738',borderRadius:18,minWidth:50,minHeight:48,alignItems:'center',justifyContent:'center'},dayCard:{backgroundColor:'#382361',borderColor:'#65488b'},
  primary:{alignSelf:'stretch',borderRadius:18,backgroundColor:'#fff2eb',minHeight:46,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},primaryText:{color:'#171420',fontWeight:'600',fontSize:15},
  section:{fontSize:design.type.section,fontWeight:'600',color:design.color.text},link:{color:design.color.lavender,fontSize:design.type.small,paddingVertical:design.space.compact},meeting:{backgroundColor:design.color.raised,borderWidth:1,borderColor:design.color.line,padding:design.space.control,borderRadius:design.radius.control,flexDirection:'row',alignItems:'center',gap:10},
  badge:{width:38,height:38,borderRadius:11,backgroundColor:'#302a42',alignItems:'center',justifyContent:'center'},grid:{flexDirection:'row',flexWrap:'wrap',gap:8},tile:{width:'48.5%',flexGrow:1,minHeight:76,borderRadius:16,borderWidth:1,borderColor:'#2b2d37',backgroundColor:design.color.surface,padding:12,gap:4},
  label:{fontWeight:'600',fontSize:15,color:'#f0f0f5'},muted:{color:design.color.secondary,fontSize:14,lineHeight:20},nav:{flexDirection:'row',borderTopWidth:1,borderColor:'#292a34',paddingVertical:4,backgroundColor:design.color.background},
  navItem:{flex:1,alignItems:'center',justifyContent:'center',minHeight:49,gap:2},navIcon:{borderRadius:14,width:44,height:25,alignItems:'center',justifyContent:'center'},navLabel:{fontSize:10,color:'#a7a7b4'},
});
