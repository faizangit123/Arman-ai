import React,{memo,useEffect,useState} from 'react';
import {AccessibilityInfo,Animated,Platform,requireNativeComponent,StyleSheet,View,type ViewProps} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Defs,RadialGradient,Stop,Rect,Path} from 'react-native-svg';
export type Phase='Idle'|'Listening'|'Working'|'Speaking'|'Executing'|'Complete'|'Paused'|'Opening'|'Welcome';
const Scene=Platform.OS==='android'?requireNativeComponent<ViewProps & {phase:string;still:boolean;touchEnabled:boolean;level?:number;progress:number}>('ArmanCompanion'):null;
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
export const Atmosphere=memo(function Atmosphere(){
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <LinearGradient colors={['#021117','#00191E','#000F13','#001A20']} style={StyleSheet.absoluteFill}/>
    <Svg width="100%" height="100%">
      <Defs><RadialGradient id="pool" cx="50%" cy="42%" rx="63%" ry="48%">
        <Stop offset="0" stopColor="#00637A" stopOpacity=".36"/><Stop offset=".63" stopColor="#00313C" stopOpacity=".28"/><Stop offset="1" stopColor="#001014" stopOpacity="0"/>
      </RadialGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#pool)"/>
    </Svg>
  </View>;
});
export const VoiceArt=memo(function VoiceArt({size,phase='Idle',meter,progress=0}:{size:number;phase?:Phase;meter?:Animated.Value;progress?:number}){
  const reduced=useReducedMotion();
  const ref=React.useRef<React.ElementRef<NonNullable<typeof Scene>>>(null);
  useEffect(()=>{
    if(!meter||phase!=='Listening')return;
    const id=meter.addListener(({value})=>ref.current?.setNativeProps({level:value}));
    return ()=>meter.removeListener(id);
  },[meter,phase]);
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{width:'100%',height:size,alignSelf:'center'}}>
    {Scene?<Scene ref={ref} phase={phase} progress={progress} still={reduced===true} touchEnabled={size>100} style={StyleSheet.absoluteFill}/>:
      <Svg width="100%" height={size} viewBox="0 0 100 100"><Path fill="#7EFFFB" d="M5 82L42 18H58L95 82H76L50 36L24 82Z"/></Svg>}
  </View>;
});
