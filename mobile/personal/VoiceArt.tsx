import React, {memo, useEffect, useRef} from 'react';
import {AccessibilityInfo, Animated, Easing, StyleSheet, View} from 'react-native';
import Svg, {Circle,Defs,Ellipse,G,LinearGradient,Path,RadialGradient,Stop} from 'react-native-svg';

export type Phase='Idle'|'Listening'|'Working'|'Speaking';
import {design} from './design';
const phases={Idle:{tint:'#555167',wave:.19},Listening:{tint:design.color.lavender,wave:.78},Working:{tint:design.color.mint,wave:.6},Speaking:{tint:'#cfc4ff',wave:1}};

export const VoiceArt=memo(function VoiceArt({size,phase='Idle',level=0}:{size:number;phase?:Phase;level?:number}){
  const motion=useRef(new Animated.Value(0)).current;
  const {tint,wave}=phases[phase],speed=design.orbitDuration[phase];
  useEffect(()=>{
    let active=true,loop:Animated.CompositeAnimation|undefined;
    function animate(reduced:boolean){
      if(!active)return;
      loop?.stop();motion.setValue(0);
      if(reduced)return;
      const move=(toValue:number)=>Animated.timing(motion,{toValue,duration:speed,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false});
      loop=Animated.loop(Animated.sequence([move(1),move(0)]));loop.start();
    }
    AccessibilityInfo.isReduceMotionEnabled().then(animate);
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',animate);
    return ()=>{active=false;sub.remove();loop?.stop();};
  },[motion,speed]);
  const base={Idle:-14,Listening:8,Working:65,Speaking:-40}[phase];
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{alignItems:'center'}}>
    <View style={{width:size,height:size}}>
      <Animated.View style={[StyleSheet.absoluteFill,{opacity:motion.interpolate({inputRange:[0,1],outputRange:[.7,1]})}]}>
        <Svg width="100%" height="100%" viewBox="0 0 200 200"><Defs><RadialGradient id="core" cx="50%" cy="50%" rx="50%" ry="50%"><Stop stopColor="#3c3556"/><Stop offset="1" stopColor="#101119"/></RadialGradient></Defs><Circle cx="100" cy="100" r="79" fill="url(#core)" stroke="#4f496a" strokeWidth=".8"/></Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill,{transform:[{rotate:motion.interpolate({inputRange:[0,1],outputRange:[base+'deg',(base+26)+'deg']})}]}]}>
        <Svg width="100%" height="100%" viewBox="0 0 200 200"><Defs><LinearGradient id="ring" x2="100%" y2="100%"><Stop stopColor="#e0d8ff"/><Stop offset=".48" stopColor="#7968c4"/><Stop offset="1" stopColor="#78cbb9"/></LinearGradient></Defs>
          <Circle cx="100" cy="100" r="90" fill="none" stroke="#a89de1" strokeOpacity=".22"/>
          <G fill="none" stroke="url(#ring)"><Ellipse cx="100" cy="100" rx="86" ry="53" rotation="-34" origin="100,100" strokeWidth="1.6"/><Ellipse cx="100" cy="100" rx="85" ry="65" rotation="48" origin="100,100" opacity=".65"/></G>
          <Circle cx="39" cy="47" r="3" fill="#d8caff"/><Ellipse cx="100" cy="100" rx="86" ry="68" rotation="15" origin="100,100" stroke="#b7a8f6" strokeOpacity=".55" strokeWidth=".8" strokeDasharray="36 9 2 9" fill="none"/>
        </Svg>
      </Animated.View>
      <View style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" viewBox="0 0 200 200"><Path d="M83 117l14-30q3-6 6 0l14 30m-26-10q9-6 18 0" stroke="#e7e0ff" strokeWidth="4" strokeLinecap="round" fill="none"/></Svg></View>
    </View>
    <View style={{height:18,flexDirection:'row',gap:3,alignItems:'center'}}>{Array.from({length:25},(_,i)=>{
      const h=3+(phase==='Listening'?3+22*level:14)*Math.abs(Math.sin(i*1.2)*Math.cos(i*.39))*wave;
      return <Animated.View key={i} style={{height:h,width:2.5,backgroundColor:tint,borderRadius:2,transform:[{scaleY:motion.interpolate({inputRange:[0,.5,1],outputRange:i%2?[.48,1,.62]:[1,.52,.92]})}]}}/>;
    })}</View>
  </View>;
});
