import React,{useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useAssistantWindow} from './useAssistantWindow';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {X,type LucideIcon} from './icons';
import {Wordmark,paper,inkText} from './Ivory';
import {useReducedMotion} from './VoiceArt';
import {design} from './design';

export type DestinationRow={disabled?:boolean;title:string;detail:string;icon:LucideIcon;open:()=>void;group:'Your day'|'Actions'|'Settings'};
export function AssistantMenu({rows,close,initial='Your day'}:{rows:DestinationRow[];close:()=>void;initial?:DestinationRow['group']}){
  const [group,select]=useState(initial),[query,search]=useState('');
  const {width,fontScale}=useAssistantWindow(),safe=useSafeAreaInsets(),reduce=useReducedMotion();
  const term=query.trim().toLocaleLowerCase();
  const shown=rows.filter(r=>term?(r.title+' '+r.detail).toLocaleLowerCase().includes(term):r.group===group);
  return <Modal transparent visible animationType={reduce===false?'fade':'none'} onRequestClose={close}>
    <View style={s.scrim} accessibilityViewIsModal>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close}/>
      <View style={[s.sheet,{width:Math.min(fontScale>1.3?420:344,width*(fontScale>1.3?.97:.84)),paddingLeft:14+safe.left,paddingRight:14+safe.right,paddingTop:8+safe.top,paddingBottom:6+safe.bottom}]}>
        <View style={s.head}><Wordmark/><Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={close} style={s.close}><X size={22} color={inkText}/></Pressable></View>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingBottom:20}}>
          <TextInput accessibilityLabel="Search Arman menu" placeholder="Find a tool or setting" placeholderTextColor="#75675E"
            value={query} onChangeText={search} returnKeyType="search" style={s.field}/>
          <View style={s.tabs}>{(['Your day','Actions','Settings'] as const).map(key=><Pressable key={key} accessibilityRole="tab"
            accessibilityState={{selected:!term&&group===key}} onPress={()=>{select(key);search('');}} style={[s.tab,!term&&group===key&&s.current]}>
            <Text style={[s.tabText,!term&&group===key&&{color:'#953617'}]}>{key}</Text></Pressable>)}</View>
          {shown.map(({title,detail,icon:Icon,disabled,open})=>
            <Pressable key={title} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={detail} accessibilityState={{disabled:!!disabled}} disabled={disabled} onPress={open}
              style={({pressed})=>[s.row,pressed&&s.current,disabled&&{opacity:.5}]}>
              <View style={s.well}><Icon size={19} color={design.color.accent} strokeWidth={1.65}/></View><View style={{flex:1}}><Text style={s.label}>{title}</Text>
              <Text style={s.detail}>{detail}</Text></View>
            </Pressable>)}
          {!shown.length&&<Text style={s.label}>No matching tools or settings.</Text>}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
const s=StyleSheet.create({
  scrim:{flex:1,backgroundColor:'rgba(43,32,25,.33)'},
  sheet:{flex:1,backgroundColor:paper,paddingRight:14,borderTopRightRadius:26,borderBottomRightRadius:26},
  head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginLeft:7,marginBottom:10},
  close:{width:48,height:48,alignItems:'center',justifyContent:'center'},
  field:{backgroundColor:'#FFFCF8',borderWidth:1,borderColor:'#E7DACE',borderRadius:19,minHeight:50,paddingHorizontal:16,fontFamily:'ArmanJost',fontSize:16,color:inkText},
  tabs:{flexDirection:'row',flexWrap:'wrap',marginVertical:12,gap:3},
  tab:{flexGrow:1,paddingHorizontal:8,minHeight:48,borderRadius:24,justifyContent:'center',alignItems:'center'},
  tabText:{fontFamily:'ArmanJost',fontSize:16,color:'#544236'},current:{backgroundColor:'#FFE6D8'},
  well:{width:34,height:34,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:design.color.tint},
  row:{flexDirection:'row',gap:12,alignItems:'center',borderRadius:16,minHeight:60,paddingVertical:10,paddingHorizontal:8},
  label:{fontFamily:'ArmanJost',fontSize:18,color:inkText},detail:{fontFamily:'ArmanJost',fontSize:14,color:'#67594E'}
});
