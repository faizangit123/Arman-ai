import React,{useEffect,useRef,useState} from 'react';
import {AppState,Image,KeyboardAvoidingView,Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useAssistantWindow} from './useAssistantWindow';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ArrowLeft} from './icons';
import {inkText,paper} from './Ivory';
import {localChat} from './onDevice';
import {temporarySession,type Line} from './privateSession';

function Panel({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
  return <Modal visible animationType="none" onRequestClose={close}>
    <SafeAreaView style={s.fill}>
      <KeyboardAvoidingView style={s.fill} behavior="height">
        <View style={s.column}>
          <View style={s.row}>
            <Pressable accessibilityLabel={'Close '+title.toLowerCase()} accessibilityRole="button" style={s.back} onPress={close}>
              <ArrowLeft color={inkText} size={25}/>
            </Pressable>
            <Text accessibilityRole="header" style={s.title}>{title}</Text>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}
function Pill({label,press,disabled=false,secondary=false}:{label:string;press:()=>void;disabled?:boolean;secondary?:boolean}){
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={press}
    style={({pressed})=>[s.button,secondary&&s.alt,{opacity:disabled?.48:pressed?.72:1}]}>
    <Text style={[s.label,secondary&&{color:inkText}]}>{label}</Text>
  </Pressable>;
}

export function PickPhoto({close,select}:{close:()=>void;select:(library:boolean)=>void}){
  return <Panel title="Add to conversation" close={close}>
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.note}>Choose one photo to review. Arman will wait for you before checking it on this phone.</Text>
      <Pill label="Open camera" press={()=>select(false)}/>
      <Pill label="Choose an image" press={()=>select(true)} secondary/>
      <Pill label="Cancel" press={close} secondary/>
    </ScrollView>
  </Panel>;
}
export function ReviewPhoto({uri,retake,remove,replace,describe,busy}:{uri:string;retake:()=>void;remove:()=>void;replace:()=>void;describe:(question:string)=>void;busy:boolean}){
  const {height}=useAssistantWindow();
  const [loaded,load]=useState<'loading'|'ready'|'failed'>('loading');
  const [question,edit]=useState(''),[review,showReview]=useState(false);
  const list=useRef<ScrollView>(null);
  return <Panel title={review?'Photo question':'Review photo'} close={review?()=>showReview(false):remove}>
    <ScrollView ref={list} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <Image source={{uri}} accessibilityLabel="Selected photo" accessible resizeMode="contain"
        style={{width:'100%',height:Math.max(140,height*(review?.26:.32)),borderRadius:24,backgroundColor:'#EEE7DC'}}
        onLoad={()=>load('ready')} onError={()=>load('failed')}/>
      <Text accessibilityLiveRegion="polite" style={s.note}>{loaded==='failed'?'This image could not be opened. Try another photo.':
        'This phone can identify basic labels only. The question and result go into chat history. The image stays on this device.'}</Text>
      {review?<><Text style={s.copy}>{question.trim()}</Text>
        <Pill label="Check labels on this phone" disabled={busy||loaded!=='ready'} press={()=>describe(question.trim())}/>
        <Pill label="Change question" press={()=>showReview(false)} secondary/></>:<>
        <TextInput accessibilityLabel="Your photo question" placeholder="Is there a dog? (optional)" placeholderTextColor="#74695F" style={s.field}
          multiline maxLength={300} value={question} onChangeText={edit} onFocus={()=>list.current?.scrollToEnd({animated:false})}/>
        <Pill label={question.trim()?'Review question':'Describe on this phone'} disabled={busy||loaded!=='ready'}
          press={()=>{if(question.trim()){showReview(true);list.current?.scrollTo({y:0,animated:false});}else describe('');}}/>
        <Pill label="Retake photo" disabled={busy} press={retake} secondary/>
        <Pill label="Choose another image" disabled={busy} press={replace} secondary/>
      </>}
      <Pill label="Remove photo" press={remove} secondary/>
    </ScrollView>
  </Panel>;
}

export function TemporaryChat({close}:{close:()=>void}){
  const [session]=useState(()=>temporarySession(localChat));
  const [rows,show]=useState<Line[]>([]),[text,edit]=useState(''),[working,work]=useState(false),[error,fail]=useState('');
  const list=useRef<ScrollView>(null),pending=useRef(false),epoch=useRef(0);
  function clear(){
    session.clear();epoch.current++;pending.current=false;
    work(false);show([]);edit('');fail('');
  }
  function leave(){clear();close();}
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{if(state==='background'){session.clear();epoch.current++;close();}});
    return ()=>{sub.remove();session.clear();epoch.current++;};
  },[session,close]);
  useEffect(()=>{
    if(!rows.length)return;
    const request=epoch.current;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const reconcile=()=>{
      if(request!==epoch.current)return;
      const live=session.snapshot();
      if(live.rows.length!==rows.length){show(live.rows);return;}
      if(Number.isFinite(live.until))timer=setTimeout(reconcile,Math.max(1,live.until-Date.now()));
    };
    reconcile();
    return ()=>clearTimeout(timer);
  },[session,rows]);
  async function submit(){
    if(!text.trim()||pending.current)return;
    const request=epoch.current;
    pending.current=true;work(true);fail('');
    try{
      const result=await session.reply(text);
      if(request===epoch.current&&result){show(result);edit('');}
    }catch{
      if(request===epoch.current)fail('The phone model couldn’t answer. Check AI Engine for a local model or try a shorter question.');
    }finally{if(request===epoch.current){pending.current=false;work(false);}}
  }
  return <Panel title="Temporary chat" close={leave}>
    <ScrollView ref={list} keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={s.content}
      onContentSizeChange={()=>list.current?.scrollToEnd({animated:false})}>
      <Text style={s.note}>On this phone only. No saved chat, memory or actions. Messages expire within 15 minutes. Leaving this screen or switching apps clears the conversation.</Text>
      {rows.map((row,i)=><View key={i} style={[s.bubble,row.role==='user'&&s.mine]}>
        <Text style={s.speaker}>{row.role==='user'?'You':'Arman'}</Text>
        <Text selectable style={s.copy}>{row.body}</Text>
      </View>)}
      {(working||!!error)&&<Text style={s.note} accessibilityLiveRegion="polite">{working?'Thinking on this phone…':error}</Text>}
    </ScrollView>
    <TextInput accessibilityLabel="Temporary question" style={s.field} placeholderTextColor="#74695F" placeholder="Ask privately" value={text}
      onChangeText={edit} editable={!working} multiline maxLength={2000} autoComplete="off" autoCorrect={false} importantForAutofill="no"/>
    <View style={[s.row,{paddingVertical:12}]}>
      <View style={{flex:1}}><Pill label="Clear chat" press={clear} secondary/></View>
      <View style={{flex:1}}><Pill label="Send" press={()=>void submit()} disabled={working||!text.trim()}/></View>
    </View>
  </Panel>;
}

const s=StyleSheet.create({
  fill:{flex:1,backgroundColor:paper},column:{alignSelf:'center',width:'100%',maxWidth:540,flex:1,paddingHorizontal:18},
  row:{flexDirection:'row',alignItems:'center',gap:10},back:{height:48,width:48,alignItems:'center',justifyContent:'center'},
  title:{flex:1,fontSize:23,fontWeight:'700',color:inkText},content:{paddingVertical:18,gap:12},
  note:{color:'#625548',fontSize:15,lineHeight:22},copy:{color:inkText,fontSize:17,lineHeight:24},
  button:{minHeight:52,borderRadius:28,alignItems:'center',justifyContent:'center',backgroundColor:'#B43D19',padding:12},
  alt:{backgroundColor:'#F0E8DC'},label:{fontSize:17,fontWeight:'600',color:'white',textAlign:'center'},
  field:{borderRadius:21,maxHeight:116,minHeight:52,fontSize:17,paddingHorizontal:16,backgroundColor:'white',borderWidth:1,borderColor:'#DECEBE',color:inkText},
  bubble:{alignSelf:'flex-start',maxWidth:'93%',backgroundColor:'white',padding:15,borderRadius:19,gap:5},
  mine:{alignSelf:'flex-end',backgroundColor:'#FCE3D4'},speaker:{fontWeight:'700',color:'#942F12',fontSize:14}
});
