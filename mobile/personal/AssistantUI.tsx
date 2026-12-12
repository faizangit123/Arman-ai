import React from 'react';
import {AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ChevronRight, ArrowLeft, X, type LucideIcon} from './icons';
import {LinearGradient} from 'expo-linear-gradient';

import {design} from './design';
export const ink = design.color.background;
export function IconButton({icon:Icon,label,onPress,accent=false,disabled=false}:{icon:LucideIcon;label:string;onPress:()=>void;accent?:boolean;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
      style={({pressed})=>[u.circle,accent && u.accent,{opacity:disabled ? .4 : pressed ? .72 : 1}]}>
    {accent && <LinearGradient colors={['#AEFFFF','#19CFE6']} start={{x:0,y:0}} end={{x:.75,y:1}} style={StyleSheet.absoluteFill}/>}
    <Icon size={22} strokeWidth={1.65} color={accent?'#201a30':'#e8e7f0'}/>
  </Pressable>;
}
export function Action({title,onPress,disabled=false,primary=false,icon:Icon,detail}:{title:string;onPress:()=>void;disabled?:boolean;primary?:boolean;icon?:LucideIcon;detail?:string}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
      style={({pressed})=>[u.action,primary&&u.primary,{opacity:disabled ? .45 : pressed ? .72 : 1}]}>
    {primary&&<LinearGradient colors={['#09545E','#01353E','#021D25','#005866']} start={{x:.5,y:0}} end={{x:.5,y:1}} style={StyleSheet.absoluteFill}/>}
    {Icon&&<View style={u.iconWell}><Icon size={20} color="#7EFFFB"/></View>}
    <View style={Icon?{flex:1}:{flexShrink:1}}><Text style={u.actionText}>{title}</Text>{!!detail&&<Text style={u.detail}>{detail}</Text>}</View><ChevronRight color={primary?'white':'#A7CFD5'} size={16}/>
  </Pressable>;
}
export function Sheet({title,children,close,fullHeight=false}:{fullHeight?:boolean;title:string;children:React.ReactNode;close:()=>void}) {
  const [reduced,setReduced]=React.useState<boolean|null>(null);
  const entrance=React.useRef(new Animated.Value(1)).current;
  const {width}=useWindowDimensions();
  React.useEffect(()=>{
    let active=true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReduced(value);});
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);
    return ()=>{active=false;sub.remove();};
  },[]);
  React.useEffect(()=>{
    if(reduced!==false){entrance.setValue(1);return;}
    entrance.setValue(0);
    const transition=Animated.timing(entrance,{toValue:1,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
    transition.start();return ()=>transition.stop();
  },[title,entrance,reduced]);
  return <Modal transparent visible animationType="none" onRequestClose={close} statusBarTranslucent>
    <View style={u.backdrop}><Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close}/>
      <Animated.View style={[fullHeight?{flex:1}:{maxHeight:'96%'},{width:'100%',maxWidth:fullHeight&&width<720?undefined:760,alignSelf:'center',
        opacity:entrance.interpolate({inputRange:[0,1],outputRange:[0.86,1]}),transform:[{translateY:entrance.interpolate({inputRange:[0,1],outputRange:[fullHeight?8:20,0]})}]}]}>
      <SafeAreaView edges={fullHeight?['top','bottom','left','right']:['bottom','left','right']} style={[u.sheet,fullHeight&&u.page]}>
        {!fullHeight&&<View style={u.handle}/>}<View style={u.sheetTitle}>{fullHeight&&<IconButton icon={ArrowLeft} label={'Close '+title.toLowerCase()} onPress={close}/>}<Text accessibilityRole="header" style={[u.title,{flex:1}]}>{title}</Text>{!fullHeight&&<IconButton icon={X} label={'Close '+title.toLowerCase()} onPress={close}/>}</View>
        <ScrollView key={title} style={fullHeight?{flex:1}:{flexShrink:1}} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={u.sheetBody}>{children}</ScrollView>
      </SafeAreaView></Animated.View>
    </View>
  </Modal>;
}
const u=StyleSheet.create({
  page:{height:'100%',maxHeight:'100%',borderRadius:0,borderTopLeftRadius:0,borderTopRightRadius:0,borderWidth:0,backgroundColor:'#001014'},
  detail:{fontSize:13,lineHeight:19,color:'#AFCCD1',marginTop:3},iconWell:{width:36,height:36,alignItems:'center',justifyContent:'center',borderRadius:13,backgroundColor:'#0A424B'},
  primary:{overflow:'hidden',borderColor:'#63F6FF',backgroundColor:'#046270'},
  circle:{width:design.touch,height:design.touch,borderRadius:design.radius.control,overflow:'hidden',borderWidth:1,borderColor:design.color.line,backgroundColor:design.color.raised,alignItems:'center',justifyContent:'center'},
  accent:{width:48,height:48,borderRadius:16,borderColor:'#7EFFFB'},
  action:{minHeight:48,backgroundColor:'#092D35',borderWidth:1,borderColor:'#22525E',borderRadius:14,paddingHorizontal:16,paddingVertical:11,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  actionText:{color:design.color.text,fontSize:design.type.body,flexShrink:1},
  backdrop:{flex:1,backgroundColor:'#0009',justifyContent:'flex-end'},
  sheet:{...design.overlay,width:'100%',maxWidth:680,alignSelf:'center',maxHeight:'92%',backgroundColor:design.color.surface,borderTopLeftRadius:design.radius.sheet,borderTopRightRadius:design.radius.sheet,borderWidth:1,borderColor:design.color.line,paddingTop:design.space.compact},
  handle:{alignSelf:'center',height:4,width:34,borderRadius:2,backgroundColor:'#37616A'},
  sheetTitle:{gap:12,paddingHorizontal:20,paddingVertical:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  title:{fontSize:23,fontWeight:'600',flexShrink:1,color:'#faf6ff'},sheetBody:{paddingHorizontal:18,paddingBottom:18,gap:8},
});
