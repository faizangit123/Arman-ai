import React,{memo,useEffect,useRef} from 'react';
import {AccessibilityInfo,Animated,Easing,StyleSheet,View} from 'react-native';
import Svg,{Defs,LinearGradient,Path,Stop} from 'react-native-svg';
import {design} from './design';

export type Phase='Idle'|'Listening'|'Working'|'Speaking';
const colors={
  Idle:['#8de6d1','#b0a8fd','#efd1ec'],Listening:['#60d7bd','#a4fae1','#c9b9ff'],
  Working:['#e0b6fd','#ad8df5','#ffd2bc'],Speaking:['#9cbfff','#d4b5ff','#f6c1da'],
} as const;

// Precompute the contours. Microphone samples only change native view transforms.
const contours=Array.from({length:31},(_,line)=>{
  const layer=(line-15)/15;
  return Array.from({length:81},(_,i)=>{
    const t=i/80,envelope=Math.sin(Math.PI*t)**1.4;
    const y=65+envelope*(Math.sin(t*8.3+layer*1.2)*28+Math.sin(t*14-layer*.8)*8+layer*17);
    return (i?'L':'M')+(t*320).toFixed(1)+' '+y.toFixed(1);
  }).join(' ');
});

export const VoiceArt=memo(function VoiceArt({size,phase='Idle',level=0}:{size:number;phase?:Phase;level?:number}){
  const motion=useRef(new Animated.Value(0)).current;
  const amplitude=useRef(new Animated.Value(1)).current;
  const reduce=useRef(true);
  useEffect(()=>{
    let live=true,animation:Animated.CompositeAnimation|undefined;
    function update(value:boolean){
      if(!live)return;
      reduce.current=value;animation?.stop();motion.setValue(0);
      if(value){amplitude.setValue(1);return;}
      const glide=(toValue:number)=>Animated.timing(motion,{toValue,duration:design.orbitDuration[phase],easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false});
      animation=Animated.loop(Animated.sequence([glide(1),glide(0)]));animation.start();
    }
    void AccessibilityInfo.isReduceMotionEnabled().then(update);
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',update);
    return ()=>{live=false;sub.remove();animation?.stop();};
  },[motion,amplitude,phase]);
  useEffect(()=>{
    const animation=Animated.timing(amplitude,{toValue:reduce.current?1:phase==='Listening'?.65+.7*level:1,duration:140,useNativeDriver:true,isInteraction:false});
    animation.start();return ()=>animation.stop();
  },[amplitude,level,phase]);
  const palette=colors[phase];
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{width:'100%',height:size*.78,justifyContent:'center',alignItems:'center'}}>
    <Animated.View style={[StyleSheet.absoluteFill,{transform:[{scaleY:amplitude},{translateY:motion.interpolate({inputRange:[0,1],outputRange:[0,-5]})},{scaleX:motion.interpolate({inputRange:[0,1],outputRange:[1,.95]})}]}]}>
      <Svg width="100%" height="100%" viewBox="0 0 320 130" preserveAspectRatio="none">
        <Defs><LinearGradient id="ribbon" x1="0%" y1="0%" x2="100%" y2="0%" gradientUnits="objectBoundingBox"><Stop offset="0" stopColor={palette[0]}/><Stop offset=".53" stopColor={palette[1]}/><Stop offset="1" stopColor={palette[2]}/></LinearGradient></Defs>
        {contours.map((path,i)=><Path key={i} d={path} stroke="url(#ribbon)" strokeOpacity={.32+.55*Math.cos((i-15)/15)} strokeWidth={i%5===0?1.16:.68} fill="none"/>)}
      </Svg>
    </Animated.View>
  </View>;
});
