import React,{useState} from 'react';
import {Keyboard,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Wordmark} from './Ivory';
import {X} from './icons';
import type {Review} from './communication';
import {maySubmit,replyAction} from './replyReview';

type Props={value:Review;busy:boolean;change:(r:Review)=>void;submit:()=>void;close:()=>void;
  leaveVoice?:()=>void;children:React.ReactNode};
export function PreparedReply({value:r,busy,change,submit,close,leaveVoice,children}:Props){
  const [editing,edit]=useState(false),[checking,check]=useState<Review|null>(null),[more,expand]=useState(false);
  const original=r.replyToMessage;
  const checked=checking===r;
  const valid=maySubmit(r,r,busy);
  const action=replyAction(r);
  const button=(title:string,press:()=>void,primary=false,disabled=busy)=>
    <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={press}
      style={({pressed})=>[s.button,primary&&s.accent,{opacity:disabled?.45:pressed?.7:1}]}>
      <Text style={[s.text,{textAlign:'center'},primary&&{color:'white'}]}>{title}</Text>
    </Pressable>;
  return <View style={s.card}>
    <View style={s.row}><Wordmark small/><Text style={[s.meta,{flex:1}]}>{editing?'Editing reply':checked?'Final review':'Prepared reply'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Close and keep draft" disabled={busy} style={s.close} onPress={close}><X color="#292420" size={20}/></Pressable>
    </View>
    <Text style={s.meta}>From {r.fromAddress||'Choose in your email app'}</Text>
    <Text selectable style={s.text}>To {r.destination.name}{r.destination.name!==r.destination.address?' · '+r.destination.address:''}</Text>
    {!!r.cc?.length&&<Text selectable style={s.text}>CC {r.cc.join(', ')}</Text>}
    {!!r.sendAt&&<Text style={s.meta}>Scheduled for {new Date(r.sendAt).toLocaleString()}</Text>}
    {!!r.watchHours&&<Text style={s.meta}>Check for a reply after {r.watchHours} hours</Text>}
    {!!r.attachment&&<Text style={s.text}>{r.attachment.name} · {r.attachment.size} bytes</Text>}
    {!editing&&original&&<View style={s.excerpt}><Text style={s.meta}>Original message from {original.sender}</Text>
      <Text selectable style={s.text}>{original.subject}</Text>
      {!!original.snippet&&<Text selectable style={s.meta} numberOfLines={3}>{original.snippet}</Text>}
    </View>}
    <Text style={s.meta}>Your reply</Text>
    {editing?<><TextInput accessibilityLabel="Draft subject" value={r.subject} maxLength={200} editable={!busy} style={[s.text,s.input]}
      onChangeText={subject=>change({...r,subject})}/>
      <TextInput accessibilityLabel="Draft body" multiline autoFocus maxLength={4000} editable={!busy} value={r.request.body}
        style={[s.text,s.input,{minHeight:105,maxHeight:220,textAlignVertical:'top'}]}
        onChangeText={body=>change({...r,request:{...r.request,body}})}/></>:
      <View style={s.input}><Text selectable style={s.meta}>{r.subject||'(No subject)'}</Text>
      <Text selectable style={s.text}>{r.request.body||'Write a reply to continue.'}</Text></View>}
    {!busy&&!valid&&<Text style={s.meta}>Check the address, subject, reply and any scheduled time.</Text>}
    {checked&&<Text accessibilityLiveRegion="polite" style={s.meta}>{r.mailAccount?'Confirm the recipient and content above.':'Continue to your email app to finish this draft.'}</Text>}
    {leaveVoice?button('Review in chat',leaveVoice,true):
      editing?button('Review changes',()=>{Keyboard.dismiss();edit(false)},true):
      <View style={s.row}>
        {button(checked?'Back':'Edit',()=>{check(null);expand(false);if(!checked)edit(true)})}
        {button(checked?action:r.mailAccount?(r.sendAt?'Schedule':'Send'):'Review',()=>{if(checked)submit();else{expand(false);check(r)}},true,!valid)}
      </View>}
    {!editing&&!checked&&button(more?'Hide options':'More options',()=>expand(!more))}
    {more&&!editing&&!checked&&<View style={s.options}>{children}</View>}
  </View>;
}
const s=StyleSheet.create({
  card:{alignSelf:'center',width:'100%',maxWidth:460,padding:15,paddingTop:6,gap:9,borderRadius:24,backgroundColor:'#FFFCF7',elevation:6,shadowColor:'#7C462F'},
  row:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},
  text:{fontSize:17,fontFamily:'ArmanJost',color:'#29231F'},meta:{fontSize:15,color:'#695346',fontFamily:'ArmanJost'},
  input:{borderRadius:14,borderWidth:1,borderColor:'#E5DACE',padding:12,backgroundColor:'#FFFFFF',minHeight:48},
  close:{height:48,width:48,alignItems:'center',justifyContent:'center'},
  excerpt:{padding:12,backgroundColor:'#F6F0E9',borderRadius:15,gap:4},
  button:{minWidth:94,flexGrow:1,minHeight:48,borderRadius:26,paddingVertical:9,paddingHorizontal:12,justifyContent:'center',borderWidth:1,borderColor:'#D9C9BD'},
  accent:{backgroundColor:'#BC401C',borderColor:'#BC401C'},options:{backgroundColor:'#F4EBDF',borderRadius:17,padding:12,gap:9}
});
