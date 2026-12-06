import React,{memo,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,StyleSheet,View} from 'react-native';
import Svg,{Defs,RadialGradient,Rect,Stop} from 'react-native-svg';
import {design} from './design';

export type Phase='Idle'|'Listening'|'Working'|'Speaking';
const artwork={
  Idle:require('./assets/companion-ready.webp'),Working:require('./assets/companion-ready.webp'),
  Listening:require('./assets/companion-listening.webp'),Speaking:require('./assets/companion-speaking.webp'),
  Welcome:require('./assets/companion-welcome.webp'),
};

export function useReducedMotion(){
  const [reduced,setReduced]=useState<boolean|null>(null);
  useEffect(()=>{
    let mounted=true;
    const update=(value:boolean)=>{if(mounted)setReduced(value);};
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',update);
    void AccessibilityInfo.isReduceMotionEnabled().then(update).catch(()=>update(true));
    return ()=>{mounted=false;sub.remove();};
  },[]);
  return reduced;
}

export function AuroraBackdrop(){
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id="blue" cx="52%" cy="22%" rx="75%" ry="62%"><Stop stopColor="#28458C"/><Stop offset="1" stopColor="#101642" stopOpacity="0"/></RadialGradient>
        <RadialGradient id="rose" cx="104%" cy="64%" rx="76%" ry="46%"><Stop stopColor="#AA345E"/><Stop offset="0.53" stopColor="#682957" stopOpacity="0.80"/><Stop offset="1" stopColor="#101642" stopOpacity="0"/></RadialGradient>
        <RadialGradient id="dawn" cx="-3%" cy="82%" rx="70%" ry="49%"><Stop stopColor="#C05657"/><Stop offset="0.48" stopColor="#7C355B" stopOpacity="0.76"/><Stop offset="1" stopColor="#101642" stopOpacity="0"/></RadialGradient>
      </Defs><Rect width="100" height="100" fill="#101642"/>{['blue','rose','dawn'].map(id=><Rect key={id} width="100" height="100" fill={'url(#'+id+')'}/>)}
    </Svg>
  </View>;
}

export const VoiceArt=memo(function VoiceArt({size,phase='Idle',level=0,welcome=false}:{size:number;phase?:Phase;level?:number;welcome?:boolean}){
  const reduced=useReducedMotion();
  const drift=useRef(new Animated.Value(0)).current;
  const amplitude=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    drift.setValue(0);
    if(reduced!==false)return;
    const move=(toValue:number)=>Animated.timing(drift,{toValue,duration:design.orbitDuration[phase],easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false});
    const loop=Animated.loop(Animated.sequence([move(1),move(0)]));loop.start();return ()=>loop.stop();
  },[phase,reduced,drift]);
  useEffect(()=>{
    const scale=reduced===false && phase==='Listening'?1+Math.min(1,Math.max(0,level))*.09:1;
    const action=Animated.timing(amplitude,{toValue:scale,duration:130,useNativeDriver:true,isInteraction:false});action.start();return ()=>action.stop();
  },[phase,level,reduced,amplitude]);
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{alignItems:'center',justifyContent:'center',width:'100%',height:size}}>
    <Animated.Image resizeMode="contain" source={artwork[welcome?'Welcome':phase]} style={{width:'100%',height:size,transform:[{translateY:drift.interpolate({inputRange:[0,1],outputRange:[0,-5]})},{scale:amplitude}]}}/>
  </View>;
});
