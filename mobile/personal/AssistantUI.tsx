import React from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ChevronRight, X, type LucideIcon} from 'lucide-react-native';
import {LinearGradient} from 'expo-linear-gradient';

export const ink = '#0b0c10';
export function IconButton({icon:Icon,label,onPress,accent=false,disabled=false}:{icon:LucideIcon;label:string;onPress:()=>void;accent?:boolean;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({pressed})=>[u.circle,accent && u.accent,{opacity:disabled ? .4 : pressed ? .72 : 1}]}>
    {accent && <LinearGradient colors={['#d3caff','#c1b5ff']} start={{x:0,y:0}} end={{x:.75,y:1}} style={StyleSheet.absoluteFill}/>}
    <Icon size={22} strokeWidth={1.65} color={accent?'#201a30':'#e8e7f0'}/>
  </Pressable>;
}
export function Action({title,onPress,disabled=false}:{title:string;onPress:()=>void;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress}
    style={({pressed})=>[u.action,{opacity:disabled ? .45 : pressed ? .72 : 1}]}>
    <Text style={u.actionText}>{title}</Text><ChevronRight color="#938c9e" size={17}/>
  </Pressable>;
}
export function Sheet({title,children,close}:{title:string;children:React.ReactNode;close:()=>void}) {
  return <Modal transparent visible animationType="slide" onRequestClose={close} statusBarTranslucent>
    <View style={u.backdrop}><Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close}/>
      <SafeAreaView edges={['bottom','left','right']} style={u.sheet}>
        <View style={u.handle}/><View style={u.sheetTitle}><Text accessibilityRole="header" style={u.title}>{title}</Text><IconButton icon={X} label={'Close '+title.toLowerCase()} onPress={close}/></View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={u.sheetBody}>{children}</ScrollView>
      </SafeAreaView>
    </View>
  </Modal>;
}
const u=StyleSheet.create({
  circle:{width:42,height:42,borderRadius:14,overflow:'hidden',borderWidth:1,borderColor:'#36303c',backgroundColor:'#1b181f',alignItems:'center',justifyContent:'center'},
  accent:{width:48,height:48,borderRadius:16,borderColor:'#cabfff'},
  action:{minHeight:47,backgroundColor:'#211d28',borderRadius:15,paddingHorizontal:16,paddingVertical:11,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  actionText:{color:'#f7f2fb',fontSize:15,flexShrink:1},
  backdrop:{flex:1,backgroundColor:'#0009',justifyContent:'flex-end'},
  sheet:{maxHeight:'88%',backgroundColor:'#151219',borderTopLeftRadius:30,borderTopRightRadius:30,borderWidth:1,borderColor:'#332c3b',paddingTop:10},
  handle:{alignSelf:'center',height:4,width:34,borderRadius:2,backgroundColor:'#514857'},
  sheetTitle:{paddingHorizontal:20,paddingVertical:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  title:{fontSize:23,fontWeight:'600',color:'#faf6ff'},sheetBody:{paddingHorizontal:18,paddingBottom:18,gap:8},
});
