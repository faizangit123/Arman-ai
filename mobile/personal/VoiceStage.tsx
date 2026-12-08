import React,{memo,useEffect,useMemo,useRef} from 'react';
import {Animated,Pressable,StyleSheet,Text,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Keyboard,Mic,Square,X,type LucideIcon} from './icons';
import {design} from './design';
import {VoiceArt,useReducedMotion,type Phase} from './VoiceArt';

export const VoiceStage=memo(function VoiceStage({meter,size,phase,title}:{meter:Animated.Value;size:number;phase:Phase;title:string}){
  const reduced=useReducedMotion(),pulse=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    pulse.setValue(0);
    if(reduced!==false || (phase!=='Working'&&phase!=='Speaking'))return;
    const half=phase==='Speaking'?330:780;
    const loop=Animated.loop(Animated.sequence([1,0].map(value=>Animated.timing(pulse,{toValue:value,duration:half,useNativeDriver:true,isInteraction:false}))));
    loop.start();return ()=>loop.stop();
  },[phase,reduced,pulse]);
  const bars=useMemo(()=>Array.from({length:23},(_,i)=>{
    const height=5+Math.round(18*(.2+.8*Math.abs(Math.sin(i*.86)))*Math.sin(Math.PI*(i+1)/24));
    const source=phase==='Listening'?meter:pulse;
    return {height,scale:source.interpolate({inputRange:[0,1],outputRange:[.32,1+(i%3)*.13],extrapolate:'clamp'})};
  }),[phase,meter,pulse]);
  return <View style={s.stage}><VoiceArt size={size} phase={phase} meter={meter}/>
    <Text accessibilityLiveRegion="polite" style={s.title}>{title}</Text>
    <View importantForAccessibility="no-hide-descendants" style={s.wave}>{bars.map(({height,scale},i)=><Animated.View key={i}
      style={{height,width:3,borderRadius:2,backgroundColor:phase==='Working'?'#98EEDC':phase==='Speaking'?'#FFAEBC':'#ACDFFF',transform:[{scaleY:reduced===false?scale:.65}]}}/>)}</View></View>;
});
function Control({Icon,title,label,onPress,primary,disabled}:{Icon:LucideIcon;title:string;label:string;onPress:()=>void;primary?:boolean;disabled?:boolean}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} accessibilityState={{disabled:!!disabled}}
    onPress={onPress} style={({pressed})=>[s.control,{opacity:disabled?.4:pressed?.72:1}]}>
    <View style={[s.circle,primary&&s.primary]}>{primary&&<LinearGradient colors={['#DB6393','#AB386D','#6C377C']} style={StyleSheet.absoluteFill}/>}
      <Icon size={21} color="white"/></View><Text style={s.caption}>{title}</Text></Pressable>;
}
export function VoiceControls({speaking,paused,busy,type,toggle,end}:{speaking:boolean;paused:boolean;busy:boolean;type:()=>void;toggle:()=>void;end:()=>void}){
  return <View style={s.controls}><Control Icon={Keyboard} title="Type" label="Switch to typing" onPress={type}/>
    <Control primary Icon={paused?Mic:Square} title={speaking?'Interrupt':paused?'Resume':'Pause'} label={speaking?'Stop speaking':paused?'Resume microphone':'Pause microphone'} onPress={toggle} disabled={!speaking&&busy}/>
    <Control Icon={X} title="End" label="End voice conversation" onPress={end}/></View>;
}
const s=StyleSheet.create({stage:{alignItems:'center',width:'100%',paddingHorizontal:14},title:{color:design.color.text,fontSize:28,fontWeight:'600',textAlign:'center'},
  wave:{height:32,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:3},
  controls:{width:'100%',maxWidth:420,flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',paddingVertical:12},control:{alignItems:'center',minWidth:65,gap:5},
  circle:{width:48,height:48,alignItems:'center',justifyContent:'center',backgroundColor:'#292A59',borderRadius:24,borderColor:'#4C4A77',borderWidth:1,overflow:'hidden'},
  primary:{height:58,width:58,borderRadius:30,borderColor:'#EDA0B8'},caption:{color:design.color.secondary,fontSize:14}});
