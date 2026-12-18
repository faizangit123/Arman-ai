import React,{memo} from 'react';
import {Animated,View,type DimensionValue} from 'react-native';
import {Character} from './Ivory';
import {voiceScene} from './ivoryLogic';
import {design} from './design';
export {useReducedMotion} from './useReducedMotion';

export type Phase='Idle'|'Listening'|'Working'|'Speaking'|'Executing'|'Complete'|'Paused'|'Opening'|'Welcome';
export const VoiceArt=memo(function VoiceArt({size,phase='Idle',progress=0}:{
  size:number;phase?:Phase;meter?:Animated.Value;progress?:number;
}){
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{alignSelf:'center',alignItems:'center',width:'100%'}}>
    <Character size={size} scene={voiceScene(phase)}/>
    {phase==='Executing'&&progress>0&&<View style={{height:4,width:'74%',borderRadius:2,backgroundColor:design.color.line}}>
      <View style={{height:4,width:Math.min(100,progress*100)+'%' as DimensionValue,borderRadius:2,backgroundColor:design.color.interaction}}/>
    </View>}
  </View>;
});
