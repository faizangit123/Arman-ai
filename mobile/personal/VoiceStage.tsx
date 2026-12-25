import React,{memo,useEffect,useMemo,useRef} from 'react';
import {Animated,Pressable,StyleSheet,Text,View} from 'react-native';
import {Dial} from './Signature';
import {Keyboard,Mic,Square,X,Pause} from './icons';
import {design} from './design';
import {VoiceArt,useReducedMotion,type Phase} from './VoiceArt';

export const VoiceStage=memo(function VoiceStage({meter,size,phase,title,progress}:{progress:number;meter:Animated.Value;size:number;phase:Phase;title:string}){
  const reduced=useReducedMotion(),pulse=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    pulse.setValue(0);
    if(reduced!==false || phase!=='Working')return;
    const half=780;
    const loop=Animated.loop(Animated.sequence([1,0].map(value=>Animated.timing(pulse,{toValue:value,duration:half,useNativeDriver:true,isInteraction:false}))));
    loop.start();return ()=>loop.stop();
  },[phase,reduced,pulse]);
  const bars=useMemo(()=>Array.from({length:23},(_,i)=>{
    const height=5+Math.round(18*(.2+.8*Math.abs(Math.sin(i*.86)))*Math.sin(Math.PI*(i+1)/24));
    const source=phase==='Listening'||phase==='Speaking'?meter:pulse;
    return {height,scale:source.interpolate({inputRange:[0,1],outputRange:[.32,1+(i%3)*.13],extrapolate:'clamp'})};
  }),[phase,meter,pulse]);
  return <View style={s.stage}><VoiceArt progress={progress} size={size} phase={phase} meter={meter}/>
    <Text accessibilityLiveRegion="polite" style={s.title}>{title}</Text>
    <View importantForAccessibility="no-hide-descendants" style={s.wave}>{bars.map(({height,scale},i)=><Animated.View key={i}
      style={{height,width:3,borderRadius:2,backgroundColor:phase==='Working'?design.color.warning:design.color.interaction,transform:[{scaleY:reduced===false?scale:.65}]}}/>)}</View></View>;
});
export function VoiceControls({speaking,paused,busy,type,toggle,end,interruptible}:{interruptible?:boolean;speaking:boolean;paused:boolean;busy:boolean;type:()=>void;toggle:()=>void;end:()=>void}){
  return <View style={s.controls}><Dial Icon={Keyboard} label="Switch to typing" onPress={type}/>
    <Dial main size={64} Icon={speaking||interruptible?Square:paused?Mic:Pause} label={speaking?'Stop speaking':interruptible?'Stop current response':paused?'Resume microphone':'Pause microphone'} onPress={toggle} disabled={!speaking&&!interruptible&&busy}/>
    <Dial Icon={X} label="End voice conversation" onPress={end}/></View>;
}
const s=StyleSheet.create({stage:{alignItems:'center',width:'100%'},title:{color:design.color.text,fontFamily:design.type.family,fontSize:20,fontWeight:'400',textAlign:'center'},
  wave:{height:36,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:4},
  controls:{width:'100%',maxWidth:420,flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',paddingVertical:8}});
