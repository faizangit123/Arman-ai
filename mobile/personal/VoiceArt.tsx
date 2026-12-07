import React,{memo,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,Image,StyleSheet,View} from 'react-native';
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

export const AuroraBackdrop=memo(function AuroraBackdrop(){
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Image source={require('./assets/aurora-field.png')} resizeMode="stretch" fadeDuration={0} style={{width:'100%',height:'100%'}}/>
  </View>;
});

export const VoiceArt=memo(function VoiceArt({size,phase='Idle',meter,welcome=false}:{size:number;phase?:Phase;meter?:Animated.Value;welcome?:boolean}){
  const reduced=useReducedMotion();
  const drift=useRef(new Animated.Value(0)).current;
  const [imageReady,setImageReady]=useState(false);
  useEffect(()=>{
    drift.setValue(0);
    if(!imageReady || reduced!==false)return;
    // A single native timing loop keeps running while JavaScript handles speech
    // and restores tools. Reversing a sequence would schedule each leg on JS.
    const loop=Animated.loop(Animated.timing(drift,{toValue:1,duration:2*design.orbitDuration[phase],easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
    loop.start();return ()=>loop.stop();
  },[phase,reduced,drift,imageReady]);
  const lift=React.useMemo(()=>drift.interpolate({
    inputRange:[0,.125,.25,.375,.5,.625,.75,.875,1],outputRange:[0,-.7,-2.5,-4.3,-5,-4.3,-2.5,-.7,0]
  }),[drift]);
  const amplitude=React.useMemo(()=>meter?.interpolate({inputRange:[0,1],outputRange:[1,1.09],extrapolate:'clamp'}),[meter]);
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{alignItems:'center',justifyContent:'center',width:'100%',height:size}}>
    <Animated.Image onLoad={()=>setImageReady(true)} fadeDuration={reduced===false && phase==='Idle' && !welcome?200:0} resizeMode="contain" source={artwork[welcome?'Welcome':phase]} style={{width:'100%',height:size,transform:[{translateY:lift},{scale:reduced===false&&phase==='Listening'&&amplitude?amplitude:1}]}}/>
  </View>;
});
