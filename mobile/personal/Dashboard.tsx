import React,{useEffect,useRef} from 'react';
import {AccessibilityInfo,Animated,Easing,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {Activity, Bell, CalendarDays, Camera, ChevronRight, FileText, Home, LayoutGrid, MessageCircle, Mic, NotebookPen, ShieldCheck, type LucideIcon} from 'lucide-react-native';
import {VoiceArt} from './VoiceArt';
import {design} from './design';
import {LinearGradient} from 'expo-linear-gradient';

export type Tab='Home'|'Chat'|'Activity'|'Tools';
export type Tool='Meeting briefs'|'Reminders'|'Saved notes'|'Selected files'|'Scam checker'|'Photo input';
const links: [Tool,LucideIcon][]=[['Meeting briefs',CalendarDays],['Reminders',Bell],['Saved notes',NotebookPen],['Selected files',FileText],['Scam checker',ShieldCheck],['Photo input',Camera]];
export function Brand(){return <View style={d.row}><Image source={require('./assets/arman.png')} style={{width:34,height:34,borderRadius:11}}/><Text style={d.brand}>arman <Text style={d.ai}>AI</Text></Text></View>;}
export function Navigation({tab,select}:{tab:Tab;select:(t:Tab)=>void}){
  const tabs:[Tab,LucideIcon][]=[['Home',Home],['Chat',MessageCircle],['Activity',Activity],['Tools',LayoutGrid]];
  return <View style={d.nav}>{tabs.map(([name,Icon])=><Pressable accessibilityRole="tab" accessibilityState={{selected:tab===name}} key={name} onPress={()=>select(name)} style={d.navItem}>
    <View style={[d.navIcon,tab===name && {backgroundColor:'#2c273f'}]}><Icon size={19} color={tab===name?'#d4c8ff':'#9899a7'}/></View><Text style={[d.navLabel,tab===name && {color:'#d1c7ff'}]}>{name}</Text></Pressable>)}</View>;
}
export function Tile({icon:Icon,title,hint,press}:{icon:LucideIcon;title:string;hint?:string;press:()=>void}){
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={press} style={({pressed})=>[d.tile,pressed && {opacity:.72}]}><Icon color="#c2b4ff" size={20}/><Text style={d.label}>{title}</Text>{hint && <Text style={d.muted}>{hint}</Text>}</Pressable>;
}
let presented=false;
export function Dashboard({size,ready,busy,count,open,voice,day,latest,name,welcome,customize,write,speaking,continuation}:{continuation?:{title:string;detail:string;open:()=>void};name:string;welcome:string;customize?:()=>void;size:number;ready:boolean;busy:boolean;count:number;open:(t:Tool)=>void;voice:()=>void;write:()=>void;speaking:boolean;day:()=>void;latest:()=>void}){
  const today=new Date();
  const hour=today.getHours();
  const entrance=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(presented)return;presented=true;let alive=true;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduce=>{
      if(!alive || reduce)return;
      entrance.setValue(0);Animated.timing(entrance,{toValue:1,duration:620,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false}).start();
    });
    return ()=>{alive=false;entrance.stopAnimation();};
  },[entrance]);
  const phase=speaking?'Speaking':busy?'Working':'Idle';
  return <View style={d.page}>
    <LinearGradient colors={['#162827','#171b24','#282137']} start={{x:0,y:0}} end={{x:1,y:1}} style={d.voicePanel}>
      <View style={[d.between,{alignSelf:'stretch'}]}><Text style={d.eyebrow}>{today.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}).toLocaleUpperCase()}</Text><View style={d.pill}><View style={[d.dot,{backgroundColor:ready?'#88d8bc':'#b1a7c4'}]}/><Text style={d.small}>{speaking?'Speaking':busy?'Thinking':ready?'Ready':'Starting'}</Text></View></View>
      <Animated.View style={{alignSelf:'stretch',opacity:entrance.interpolate({inputRange:[0,1],outputRange:[.25,1]}),transform:[{translateY:entrance.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}}>
        <Text accessibilityRole="header" style={d.greeting}>Good {hour<12?'morning':hour<18?'afternoon':'evening'}{name?', '+name:''}.</Text>
        {!!welcome && <Text style={d.welcome}>{welcome}</Text>}
        <VoiceArt size={size} phase={phase}/>
      </Animated.View>
      <View style={[d.row,{alignSelf:'stretch',marginTop:10}]}>
        <Pressable accessibilityRole="button" disabled={!ready || busy} onPress={voice} style={({pressed})=>[d.primary,{flex:1,opacity:!ready || busy ? .55 : pressed ? .8 : 1}]}><Mic color="#1b1728" size={18}/><Text style={d.primaryText}>Speak to Arman</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Type a message" onPress={write} style={d.typeButton}><MessageCircle color="#ddd4ff" size={20}/></Pressable>
      </View>
    </LinearGradient>
    {continuation && <Pressable accessibilityRole="button" disabled={busy} onPress={continuation.open} style={[d.meeting,{backgroundColor:'#20292b',marginTop:6}]}>
      <View style={{flex:1,gap:4}}><Text style={d.eyebrow}>PICK UP WHERE YOU LEFT OFF</Text><Text style={d.label}>{continuation.title}</Text><Text numberOfLines={2} style={d.muted}>{continuation.detail}</Text></View><ChevronRight size={20} color="#a4dec8"/>
    </Pressable>}
    {customize && <Text accessibilityRole="button" onPress={customize} style={d.link}>Personalize my greeting</Text>}
    <View style={d.between}><Text accessibilityRole="header" style={d.section}>Your day</Text><Text accessibilityRole="button" onPress={latest} style={d.link}>View brief</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Brief me on my day" disabled={!ready || busy} onPress={day} style={({pressed})=>[d.meeting,d.dayCard,pressed && {opacity:.76}]}><View style={[d.badge,{backgroundColor:'#253938'}]}><Activity color="#a4dec8" size={20}/></View><View style={{flex:1}}><Text style={d.label}>Brief me on my day</Text><Text style={d.muted}>Meeting prep and scheduled reminders</Text></View><ChevronRight color="#a4dec8" size={17}/></Pressable>
    <Pressable accessibilityRole="button" onPress={()=>open('Meeting briefs')} style={d.meeting}><View style={d.badge}><CalendarDays color="#c2b4ff" size={20}/></View><View style={{flex:1}}><Text style={d.label}>Next meeting</Text><Text style={d.muted}>Prepare a brief from your calendar</Text></View><ChevronRight color="#aaa5b6" size={17}/></Pressable>
    <View style={d.grid}><Tile icon={Bell} title="Reminders" hint={count+' upcoming'} press={()=>open('Reminders')}/><Tile icon={NotebookPen} title="My notes" hint="Saved on device" press={()=>open('Saved notes')}/></View>
  </View>;
}
export function Toolkit({open}:{open:(t:Tool)=>void}){
  return <View style={d.page}><Text accessibilityRole="header" style={d.title}>Phone tools</Text><View style={d.grid}>{links.map(([title,icon])=><Tile key={title} icon={icon} title={title} press={()=>open(title)}/>)}</View></View>;
}
export const d=StyleSheet.create({
  page:{gap:10,paddingHorizontal:20,paddingTop:8,paddingBottom:18},row:{flexDirection:'row',alignItems:'center',gap:9},brand:{fontSize:24,fontWeight:'600',letterSpacing:-1,color:'#f3f2f8'},ai:{fontSize:11,color:'#aba8b9',letterSpacing:.4},
  between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},eyebrow:{fontSize:10,letterSpacing:1.6,color:'#b4accf',fontWeight:'600'},
  title:{color:design.color.text,fontSize:design.type.title,lineHeight:40,letterSpacing:-1.3,fontWeight:'600'},subtitle:{fontSize:design.type.body,color:design.color.secondary,lineHeight:22},
  pill:{backgroundColor:'#1f2028',borderRadius:20,paddingHorizontal:9,paddingVertical:5,flexDirection:'row',alignItems:'center',gap:6},dot:{width:6,height:6,borderRadius:3},small:{color:'#cacbd3',fontSize:11},
  greeting:{fontFamily:'serif',fontSize:39,lineHeight:46,letterSpacing:-1.5,color:'#faf3e5',marginTop:18},welcome:{color:'#c8cbcc',lineHeight:21,fontSize:15,marginTop:5},voicePanel:{alignItems:'center',padding:18,borderRadius:28,borderWidth:1,borderColor:'#353244',gap:6},typeButton:{backgroundColor:'#292738',borderRadius:18,minWidth:50,minHeight:48,alignItems:'center',justifyContent:'center'},dayCard:{backgroundColor:'#182222',borderColor:'#31413d'},
  primary:{alignSelf:'stretch',borderRadius:18,backgroundColor:'#cdc2ff',minHeight:46,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},primaryText:{color:'#171420',fontWeight:'600',fontSize:15},
  section:{fontSize:design.type.section,fontWeight:'600',color:design.color.text},link:{color:design.color.lavender,fontSize:design.type.small,paddingVertical:design.space.compact},meeting:{backgroundColor:design.color.raised,borderWidth:1,borderColor:design.color.line,padding:design.space.control,borderRadius:design.radius.control,flexDirection:'row',alignItems:'center',gap:10},
  badge:{width:38,height:38,borderRadius:11,backgroundColor:'#302a42',alignItems:'center',justifyContent:'center'},grid:{flexDirection:'row',flexWrap:'wrap',gap:8},tile:{width:'48.5%',flexGrow:1,minHeight:76,borderRadius:16,borderWidth:1,borderColor:'#2b2d37',backgroundColor:'#15171e',padding:12,gap:4},
  label:{fontWeight:'600',fontSize:15,color:'#f0f0f5'},muted:{color:'#a2a3b1',fontSize:12,lineHeight:17},nav:{flexDirection:'row',borderTopWidth:1,borderColor:'#292a34',paddingVertical:4,backgroundColor:'#0b0c10'},
  navItem:{flex:1,alignItems:'center',justifyContent:'center',minHeight:49,gap:2},navIcon:{borderRadius:14,width:44,height:25,alignItems:'center',justifyContent:'center'},navLabel:{fontSize:10,color:'#a7a7b4'},
});
