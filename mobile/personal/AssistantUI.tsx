import React from 'react';
import {useReducedMotion} from './useReducedMotion';
import {Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {sheetGeometry} from './viewport';
import {useAssistantWindow} from './useAssistantWindow';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ChevronRight, ArrowLeft, X, type LucideIcon} from './icons';


import {design} from './design';
const c=design.color;
export const ink = design.color.background;
export function IconButton({icon:Icon,label,onPress,accent=false,disabled=false}:{icon:LucideIcon;label:string;onPress:()=>void;accent?:boolean;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
      style={({pressed})=>[u.circle,accent && u.accent,{opacity:disabled ? .4 : pressed ? .72 : 1}]}>
    <Icon size={22} strokeWidth={1.65} color={accent?'white':c.text}/>
  </Pressable>;
}
export function Action({title,onPress,disabled=false,primary=false,icon:Icon,detail}:{title:string;onPress:()=>void;disabled?:boolean;primary?:boolean;icon?:LucideIcon;detail?:string}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={detail} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
      style={({pressed})=>[u.action,primary&&u.primary,{opacity:disabled ? .45 : pressed ? .72 : 1}]}>

    {Icon&&<View style={u.iconWell}><Icon size={19} color={c.accent}/></View>}
    <View style={Icon?{flex:1}:{flexShrink:1}}><Text style={[u.actionText,primary&&u.onAccent]}>{title}</Text>{!!detail&&<Text style={[u.detail,primary&&u.onAccent]}>{detail}</Text>}</View><ChevronRight color={primary?'white':c.secondary} size={16}/>
  </Pressable>;
}
export function Sheet({title,children,close,fullHeight=false}:{fullHeight?:boolean;title:string;children:React.ReactNode;close:()=>void}) {
  const reduced=useReducedMotion();
  const entrance=React.useRef(new Animated.Value(1)).current;
  const {width,height,fontScale}=useAssistantWindow();
  const geometry=sheetGeometry(width,height,fontScale);
  React.useEffect(()=>{
    if(reduced!==false){entrance.setValue(1);return;}
    entrance.setValue(0);
    const transition=Animated.timing(entrance,{toValue:1,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
    transition.start();return ()=>transition.stop();
  },[title,entrance,reduced]);
  return <Modal transparent visible animationType="none" onRequestClose={close} statusBarTranslucent>
    <View style={[u.backdrop,!fullHeight&&{paddingHorizontal:geometry.inset,paddingBottom:geometry.compact?4:10}]} accessibilityViewIsModal><Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close}/>
      <Animated.View style={[fullHeight?{flex:1}:{maxHeight:'96%'},{width:'100%',maxWidth:fullHeight&&width<720?undefined:760,alignSelf:'center',
        opacity:entrance.interpolate({inputRange:[0,1],outputRange:[0.86,1]}),transform:[{translateY:entrance.interpolate({inputRange:[0,1],outputRange:[fullHeight?8:20,0]})}]}]}>
      <SafeAreaView edges={fullHeight?['top','bottom','left','right']:['bottom','left','right']} style={[u.sheet,fullHeight?u.page:{borderRadius:25}]}>
        {!fullHeight&&<View style={u.handle}/>}<View style={[u.sheetTitle,geometry.compact&&{paddingHorizontal:geometry.inset,paddingVertical:5,gap:6}]}>{fullHeight&&<IconButton icon={ArrowLeft} label={'Close '+title.toLowerCase()} onPress={close}/>}<Text accessibilityRole="header" accessibilityLabel={title} numberOfLines={geometry.wrapHeader?2:3} style={[u.title,{flex:1,fontSize:geometry.title}]}>{title}</Text>{!fullHeight&&<IconButton icon={X} label={'Close '+title.toLowerCase()} onPress={close}/>}</View>
        <ScrollView key={title} style={fullHeight?{flex:1}:{flexShrink:1}} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={[u.sheetBody,{paddingHorizontal:geometry.body}]}>{children}</ScrollView>
      </SafeAreaView></Animated.View>
    </View>
  </Modal>;
}
const u=StyleSheet.create({
  page:{height:'100%',maxHeight:'100%',borderTopLeftRadius:0,borderTopRightRadius:0,borderWidth:0},
  detail:{fontFamily:design.type.family,fontSize:14,lineHeight:20,color:c.secondary,marginTop:2},
  iconWell:{width:34,height:34,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:c.tint},
  primary:{backgroundColor:c.interaction,borderColor:c.interaction},
  onAccent:{color:'white'},
  circle:{width:48,height:48,borderRadius:24,borderWidth:1,borderColor:c.line,backgroundColor:c.raised,alignItems:'center',justifyContent:'center'},
  accent:{backgroundColor:c.interaction,borderColor:c.interaction},
  action:{minHeight:60,flexShrink:1,backgroundColor:c.surface,borderWidth:1,borderColor:c.line,borderRadius:18,paddingHorizontal:14,paddingVertical:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  actionText:{fontFamily:design.type.family,fontSize:17,color:c.text,flexShrink:1},
  backdrop:{flex:1,backgroundColor:c.scrim,justifyContent:'flex-end'},
  sheet:{...design.overlay,width:'100%',maxWidth:760,alignSelf:'center',flexShrink:1,backgroundColor:c.background,borderTopLeftRadius:25,borderTopRightRadius:25,borderWidth:1,borderColor:c.line,paddingTop:8},
  handle:{alignSelf:'center',height:4,width:36,borderRadius:2,backgroundColor:'#CBBBAC'},
  sheetTitle:{gap:12,paddingHorizontal:18,paddingVertical:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  title:{fontFamily:design.type.family,fontSize:24,fontWeight:'700',flexShrink:1,color:c.text},
  sheetBody:{paddingHorizontal:20,paddingBottom:24,gap:10},
});
