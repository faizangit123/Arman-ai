import React,{memo,useEffect,useRef} from 'react';
import {AccessibilityInfo,Animated,Easing,StyleSheet,View} from 'react-native';
import Svg,{Circle,Defs,LinearGradient,Path,RadialGradient,Rect,Stop} from 'react-native-svg';
import {design} from './design';

export type Phase='Idle'|'Listening'|'Working'|'Speaking';
const colors={
  Idle:['#5df6ff','#ff91ea','#ffbb72'],Listening:['#56fcff','#84cfff','#ff90e2'],
  Working:['#aa9aff','#ff8fc8','#ffda79'],Speaking:['#6fe6ff','#ff9fd1','#ffe494'],
} as const;

// Project wavy latitude rings on a tilted sphere. Geometry is built once;
// Android animates the assembled surface without rebuilding paths at audio rate.
const contours=Array.from({length:39},(_,line)=>{
  const latitude=(line+1)*Math.PI/40;
  return Array.from({length:97},(_,i)=>{
    const angle=i*Math.PI/48,r=53+2.7*Math.sin(3*angle+latitude*4);
    const x=r*Math.sin(latitude)*Math.cos(angle),z=r*Math.sin(latitude)*Math.sin(angle);
    const y=r*Math.cos(latitude)*.94+z*.33;
    return (i?'L':'M')+(160+x*.92-y*.38).toFixed(2)+' '+(72+x*.38+y*.92).toFixed(2);
  }).join(' ')+'Z';
});
const ripples=Array.from({length:12},(_,j)=>Array.from({length:101},(_,i)=>{
  const x=i*3.2,t=x/320;
  return (i?'L':'M')+x.toFixed(1)+' '+(72+Math.sin(t*23+j*.19)*Math.sin(t*Math.PI*3)*(.8+j*1.15)).toFixed(1);
}).join(' '));

export function AuroraBackdrop(){
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs><LinearGradient id="sun" x1="0%" y1="5%" x2="100%" y2="95%">
        <Stop stopColor="#151d68"/><Stop offset="0.34" stopColor="#233598"/><Stop offset="0.48" stopColor="#7031aa"/><Stop offset="0.60" stopColor="#e45188"/><Stop offset="0.68" stopColor="#ff884d"/><Stop offset="0.74" stopColor="#ec4380"/><Stop offset="1" stopColor="#681669"/>
      </LinearGradient><LinearGradient id="shade" x2="0%" y2="100%"><Stop stopColor="#120f47" stopOpacity=".18"/><Stop offset="0.5" stopColor="#22104c" stopOpacity="0"/><Stop offset="1" stopColor="#240e49" stopOpacity=".9"/></LinearGradient></Defs>
      <Rect width="100" height="100" fill="url(#sun)"/><Rect width="100" height="100" fill="url(#shade)"/>
    </Svg>
  </View>;
}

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
    const animation=Animated.timing(amplitude,{toValue:reduce.current?1:phase==='Listening'?.92+.16*level:1,duration:140,useNativeDriver:true,isInteraction:false});
    animation.start();return ()=>animation.stop();
  },[amplitude,level,phase]);
  const palette=colors[phase];
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{width:'100%',height:size*1.05,justifyContent:'center',alignItems:'center'}}>
    <Animated.View style={[StyleSheet.absoluteFill,{transform:[{scaleY:amplitude},{translateY:motion.interpolate({inputRange:[0,1],outputRange:[0,-5]})},{scaleX:motion.interpolate({inputRange:[0,1],outputRange:[1,.95]})}]}]}>
      <Svg width="100%" height="100%" viewBox="0 0 320 144" preserveAspectRatio="xMidYMid meet">
        <Defs><LinearGradient id="rim" x1="15%" y1="0%" x2="85%" y2="100%"><Stop stopColor={palette[0]}/><Stop offset="0.42" stopColor="#a687ff"/><Stop offset="0.72" stopColor={palette[1]}/><Stop offset="1" stopColor={palette[2]}/></LinearGradient>
          <RadialGradient id="glass" cx="32%" cy="22%" rx="80%" ry="82%"><Stop stopColor="#bfffff"/><Stop offset="0.13" stopColor="#547dff"/><Stop offset="0.4" stopColor="#3427a1"/><Stop offset="0.68" stopColor="#8d287f"/><Stop offset="0.88" stopColor="#ee619a"/><Stop offset="1" stopColor="#ffc3a0"/></RadialGradient>
        </Defs>
        {ripples.map((path,i)=><Path key={i} d={path} fill="none" stroke="url(#rim)" strokeWidth=".7" opacity=".72"/>)}
        <Circle cx="160" cy="72" r="57" fill="#dfa8ff" opacity=".16"/><Circle cx="160" cy="72" r="53" fill="url(#glass)" stroke="url(#rim)" strokeWidth="1.8"/>
        {contours.map((path,i)=><Path key={i} d={path} stroke="url(#rim)" strokeOpacity={i%4===0?.95:.51} strokeWidth={i%4===0?.85:.55} fill="none"/>)}
      </Svg>
    </Animated.View>
  </View>;
});
