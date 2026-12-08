import React,{memo,useEffect,useState} from 'react';
import {AccessibilityInfo,Animated,Image,Platform,requireNativeComponent,StyleSheet,View,type ViewProps} from 'react-native';
const Ribbon=Platform.OS==='android'?requireNativeComponent<ViewProps & {phase:string;still:boolean;touchEnabled:boolean}>('ArmanCompanion'):null;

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
  const amplitude=React.useMemo(()=>meter?.interpolate({inputRange:[0,1],outputRange:[1,1.13],extrapolate:'clamp'}),[meter]);
  return <Animated.View accessible={false} importantForAccessibility="no-hide-descendants" style={{width:'100%',height:size,alignSelf:'center',transform:[{scale:reduced===false && phase==='Listening' && amplitude?amplitude:1}]}}>
    {Ribbon?<Ribbon phase={welcome?'Welcome':phase} still={reduced!==false} touchEnabled={size>90} style={StyleSheet.absoluteFill}/>:
      <Image source={artwork[welcome?'Welcome':phase]} resizeMode="contain" style={{width:'100%',height:size}}/>}
  </Animated.View>;
});