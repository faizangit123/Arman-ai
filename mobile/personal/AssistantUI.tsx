import React from 'react';
import {AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ChevronRight, ArrowLeft, X, type LucideIcon} from './icons';
import {LinearGradient} from 'expo-linear-gradient';

import {design} from './design';
export const ink = design.color.background;
export function IconButton({icon:Icon,label,onPress,accent=false,disabled=false}:{icon:LucideIcon;label:string;onPress:()=>void;accent?:boolean;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
      style={({pressed})=>[u.circle,accent && u.accent,{opacity:disabled ? .4 : pressed ? .72 : 1}]}>
    {accent && <LinearGradient colors={['#d3caff','#c1b5ff']} start={{x:0,y:0}} end={{x:.75,y:1}} style={StyleSheet.absoluteFill}/>}
    <Icon size={22} strokeWidth={1.65} color={accent?'#201a30':'#e8e7f0'}/>
  </Pressable>;
}
export function Action({title,onPress,disabled=false,primary=false,icon:Icon,detail}:{title:string;onPress:()=>void;disabled?:boolean;primary?:boolean;icon?:LucideIcon;detail?:string}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
      style={({pressed})=>[u.action,primary&&u.primary,{opacity:disabled ? .45 : pressed ? .72 : 1}]}>
    {primary&&<LinearGradient colors={['#992263','#A73266','#9D4148']} start={{x:0,y:.5}} end={{x:1,y:.5}} style={StyleSheet.absoluteFill}/>}
    {Icon&&<View style={u.iconWell}><Icon size={20} color="#AECDFF"/></View>}
    <View style={Icon?{flex:1}:{flexShrink:1}}><Text style={u.actionText}>{title}</Text>{!!detail&&<Text style={u.detail}>{detail}</Text>}</View><ChevronRight color={primary?'white':'#AFB9EC'} size={16}/>
  </Pressable>;
}
export function Sheet({title,children,close,fullHeight=false}:{fullHeight?:boolean;title:string;children:React.ReactNode;close:()=>void}) {
  const [reduced,setReduced]=React.useState(true);
  React.useEffect(()=>{
    let active=true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReduced(value);});
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);
    return ()=>{active=false;sub.remove();};
  },[]);
  return <Modal transparent visible animationType={reduced?'none':'slide'} onRequestClose={close} statusBarTranslucent>
    <View style={u.backdrop}><Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close}/>
      <SafeAreaView edges={fullHeight?['top','bottom','left','right']:['bottom','left','right']} style={[u.sheet,fullHeight&&u.page]}>
        {!fullHeight&&<View style={u.handle}/>}<View style={u.sheetTitle}>{fullHeight&&<IconButton icon={ArrowLeft} label={'Close '+title.toLowerCase()} onPress={close}/>}<Text accessibilityRole="header" style={[u.title,{flex:1}]}>{title}</Text>{!fullHeight&&<IconButton icon={X} label={'Close '+title.toLowerCase()} onPress={close}/>}</View>
        <ScrollView key={title} style={fullHeight?{flex:1}:{flexShrink:1}} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={u.sheetBody}>{children}</ScrollView>
      </SafeAreaView>
    </View>
  </Modal>;
}
const u=StyleSheet.create({
  page:{height:'100%',maxHeight:'100%',borderRadius:0,borderTopLeftRadius:0,borderTopRightRadius:0,borderWidth:0,backgroundColor:'#101642'},
  detail:{fontSize:13,lineHeight:19,color:'#C5C9E3',marginTop:3},iconWell:{width:36,height:36,alignItems:'center',justifyContent:'center',borderRadius:13,backgroundColor:'#333967'},
  primary:{overflow:'hidden',borderColor:'#E37397',backgroundColor:'#A31970'},
  circle:{width:design.touch,height:design.touch,borderRadius:design.radius.control,overflow:'hidden',borderWidth:1,borderColor:design.color.line,backgroundColor:design.color.raised,alignItems:'center',justifyContent:'center'},
  accent:{width:48,height:48,borderRadius:16,borderColor:'#cabfff'},
  action:{minHeight:48,backgroundColor:design.color.raised,borderRadius:15,paddingHorizontal:16,paddingVertical:11,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  actionText:{color:design.color.text,fontSize:design.type.body,flexShrink:1},
  backdrop:{flex:1,backgroundColor:'#0009',justifyContent:'flex-end'},
  sheet:{...design.overlay,width:'100%',maxWidth:680,alignSelf:'center',maxHeight:'92%',backgroundColor:design.color.surface,borderTopLeftRadius:design.radius.sheet,borderTopRightRadius:design.radius.sheet,borderWidth:1,borderColor:design.color.line,paddingTop:design.space.compact},
  handle:{alignSelf:'center',height:4,width:34,borderRadius:2,backgroundColor:'#514857'},
  sheetTitle:{gap:12,paddingHorizontal:20,paddingVertical:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  title:{fontSize:23,fontWeight:'600',flexShrink:1,color:'#faf6ff'},sheetBody:{paddingHorizontal:18,paddingBottom:18,gap:8},
});
