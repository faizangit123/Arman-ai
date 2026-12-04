import React, {memo, useEffect, useRef} from 'react';
import {AccessibilityInfo, Animated, Easing} from 'react-native';
import Svg, {Circle,Defs,Ellipse,G,LinearGradient,Path,RadialGradient,Stop} from 'react-native-svg';

export const VoiceArt = memo(function VoiceArt({size,voice=false}:{size:number;voice?:boolean}) {
  const motion = useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    let active = true;
    let loop: Animated.CompositeAnimation | undefined;
    function animate(reduced:boolean) {
      loop?.stop();
      if (!active || reduced) { motion.setValue(0); return; }
      const move = (toValue:number) => Animated.timing(motion,{toValue,duration:voice?1800:3800,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false});
      loop = Animated.loop(Animated.sequence([move(1),move(0)]));
      loop.start();
    }
    AccessibilityInfo.isReduceMotionEnabled().then(animate);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged',animate);
    return ()=>{active=false;sub.remove();loop?.stop();};
  },[motion,voice]);
  const rotation=motion.interpolate({inputRange:[0,1],outputRange:['-5deg','8deg']});
  return <Animated.View accessible={false} importantForAccessibility="no-hide-descendants" style={{width:size,height:size,transform:[{rotate:rotation}]}}>
    <Svg width="100%" height="100%" viewBox="0 0 200 200"><Defs>
      <RadialGradient id="core" cx="50%" cy="50%" rx="50%" ry="50%"><Stop stopColor="#37324e"/><Stop offset=".7" stopColor="#171725"/><Stop offset="1" stopColor="#0e1017"/></RadialGradient>
      <LinearGradient id="ring" x2="100%" y2="100%"><Stop stopColor="#e0d8ff"/><Stop offset=".48" stopColor="#7968c4"/><Stop offset="1" stopColor="#69bfae"/></LinearGradient>
    </Defs><Circle cx="100" cy="100" r="77" fill="url(#core)" stroke="#4f496a" strokeWidth=".8"/>
      <Circle cx="100" cy="100" r="91" fill="none" stroke="#a89de1" strokeOpacity=".16"/>
      <G fill="none" stroke="url(#ring)"><Ellipse cx="100" cy="100" rx="84" ry="48" rotation="-34" origin="100,100" strokeWidth="1.6"/><Ellipse cx="100" cy="100" rx="82" ry="58" rotation="48" origin="100,100" opacity=".65"/></G>
      <Circle cx="38" cy="55" r="3" fill="#d8caff"/><Ellipse cx="100" cy="100" rx="87" ry="61" rotation="15" origin="100,100" stroke="#b7a8f6" strokeOpacity=".5" strokeWidth=".8" strokeDasharray="36 9 2 9" fill="none"/>
      <Path d="M83 117l14-30q3-6 6 0l14 30m-26-10q9-6 18 0" stroke="#e7e0ff" strokeWidth="4" strokeLinecap="round" fill="none"/>
    </Svg>
  </Animated.View>;
});
