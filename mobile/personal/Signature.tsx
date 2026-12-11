import React,{useEffect,useRef,useState} from 'react';
import {Animated,AppState,PermissionsAndroid,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {appointments,type Appointment} from './DayAgenda';
import {History,CalendarDays,Keyboard as Keys,Mic,ChevronRight,AudioLines} from './icons';
import {LinearGradient} from 'expo-linear-gradient';
import {AuroraBackdrop,VoiceArt,useReducedMotion} from './VoiceArt';
import {voiceLanguages} from './conversational';
import {design} from './design';
import {Sheet,Action} from './AssistantUI';

const c=design.color;
function OpeningCompanion({size}:{size:number}){
  const motion=useReducedMotion(),light=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(motion!==false){light.setValue(1);return;}
    light.setValue(0);
    const reveal=Animated.timing(light,{toValue:1,duration:1400,useNativeDriver:true,isInteraction:false});
    reveal.start();return ()=>reveal.stop();
  },[motion,light]);
  const scale=light.interpolate({inputRange:[0,.34,.61,.82,1],outputRange:[.76,.88,1.04,.99,1]});
  return <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{alignSelf:'stretch',opacity:light.interpolate({inputRange:[0,.12,.65,1],outputRange:[.15,.32,1,1]}),transform:[{scale},{translateY:light.interpolate({inputRange:[0,.61,1],outputRange:[16,-4,0]})}]}}><VoiceArt welcome size={size}/></Animated.View>;
}
export type SetupStage='welcome'|'personalize'|'voice';
function Entrance({first=false,children}:{first?:boolean;children:React.ReactNode}){
  const reduced=useReducedMotion(),progress=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(reduced===null)return;
    const animation=Animated.timing(progress,{toValue:1,duration:reduced?150:first?1400:220,useNativeDriver:true,isInteraction:false});
    animation.start();return ()=>animation.stop();
  },[first,reduced,progress]);
  // Translating the whole page during a fade requires a full-screen offscreen layer.
  // Keep the controls stable and limit the spatial reveal to the companion itself.
  return <Animated.View style={{flex:1,opacity:progress.interpolate({inputRange:[0,.7,1],outputRange:[first ? .32 : .84,.96,1]})}}>{children}</Animated.View>;
}
function Button({label,press,secondary=false,disabled=false}:{label:string;press:()=>void;secondary?:boolean;disabled?:boolean}){
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={press} style={({pressed})=>[secondary?s.secondary:s.button,{opacity:(pressed || disabled) ? .65 : 1}]}><Text style={s.buttonText}>{label}</Text></Pressable>;
}
export function SetupScreen(p:{stage:SetupStage;name:string;setName:(s:string)=>void;locale:string;setLocale:(s:string)=>void;spoken:boolean;toggle:()=>void;next:()=>void;skip:()=>void;error:string;saving:boolean}){
  const {height,width}=useWindowDimensions(),first=p.stage==='welcome',personal=p.stage==='personalize';
  const [choosingLanguage,setChoosingLanguage]=useState(false);
  return <View style={s.fill}><AuroraBackdrop/><Entrance key={p.stage} first={first}><ScrollView contentContainerStyle={s.setup} keyboardShouldPersistTaps="handled">
    <Text style={s.brand}>Arman</Text>
    <View style={s.center}>
      <Text accessibilityRole="header" style={s.heading}>{first?'Your day, with a little help.':personal?'Make Arman yours':'Let’s hear you'}</Text>
      <Text style={s.body}>{first?'Talk, plan, and get things done.':personal?'Choose how we talk. You can change this later.':'Enable the microphone to talk and ask follow-up questions. You can also type any request.'}</Text>
      {first?<OpeningCompanion size={Math.min(width*.85,height*.37,340)}/>:personal?<View style={s.form}>
        <View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{width:54}}><VoiceArt welcome size={54}/></View><Text style={[s.body,{flexShrink:1,textAlign:'left'}]}>{p.name.trim()?'Hi, '+p.name.trim()+'.':'What should I call you?'}</Text></View>
        <TextInput accessibilityLabel="Preferred name" placeholder="Your name (optional)" placeholderTextColor={c.secondary} maxLength={45} value={p.name} onChangeText={p.setName} style={s.field}/>
        <Action title={'Voice language · '+(voiceLanguages[p.locale] ?? p.locale)} onPress={()=>setChoosingLanguage(true)}/>
        {choosingLanguage && <Sheet title="Voice language" close={()=>setChoosingLanguage(false)}>
          {Object.entries(voiceLanguages).map(([code,label])=><Action key={code} title={label+(code===p.locale?' · Selected':'')} onPress={()=>{p.setLocale(code);setChoosingLanguage(false);}}/>)}
        </Sheet>}
        <Pressable accessibilityRole="switch" accessibilityState={{checked:p.spoken}} onPress={p.toggle} style={s.choice}><Text style={s.buttonText}>Spoken replies · {p.spoken?'On':'Off'}</Text></Pressable>
      </View>:<Mic size={66} color="#8DEBFF" style={{margin:30}}/>}
    </View>
    {!!p.error && <Text accessibilityLiveRegion="polite" style={s.body}>{p.error}</Text>}
    <Button disabled={p.saving} label={first?'Meet Arman':personal?'Continue':'Enable microphone'} press={p.next}/><Button disabled={p.saving} secondary label={personal?'Skip for now':'Use keyboard'} press={p.skip}/>
  </ScrollView></Entrance></View>;
}
export function SignatureHome(p:{overview:React.ReactNode;day:()=>void;prepare:(event:Appointment)=>void;name:string;hint?:string;write:()=>void;voice:()=>void;recent:()=>void;ready:boolean;busy:boolean;speaking:boolean;continuation?:{title:string;detail:string;open:()=>void}}){
  const {width,height,fontScale}=useWindowDimensions(),hour=new Date().getHours(),next=p.continuation;
  const [upcoming,setUpcoming]=useState<Appointment|null>(null);
  useEffect(()=>{
    let alive=true,revision=0;
    async function read(){
      if(AppState.currentState!=='active')return;
      const id=++revision;
      try{
        const granted=await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALENDAR);
        const events=granted?await appointments(0):[];
        if(alive&&id===revision)setUpcoming(events.find(e=>!e.allDay&&e.start>Date.now())??null);
      }catch{if(alive&&id===revision)setUpcoming(null);}
    }
    const idle=requestIdleCallback(()=>void read(),{timeout:1800});
    const sub=AppState.addEventListener('change',state=>{if(state==='active')void read();});
    const clock=setInterval(()=>void read(),60000);
    return ()=>{alive=false;cancelIdleCallback(idle);sub.remove();clearInterval(clock);};
  },[]);
  const landscape=width>height*1.3&&height<600&&fontScale<1.4;
  const compact=height<700||width<390;
  const artHeight=compact ? .25 : (upcoming || next) ? .32 : .37;
  return <View style={[s.homeShell,landscape&&s.wide,{paddingHorizontal:compact?12:20}]}>
    <ScrollView style={s.fill} contentContainerStyle={s.home} keyboardShouldPersistTaps="handled">
    <View style={s.center}><Pressable accessibilityRole="button" accessibilityLabel="Open my day" onPress={p.day} style={s.datePill}>
      <CalendarDays size={15} color="#A5EBFF"/><Text style={s.caption}>{new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'short'})}</Text><ChevronRight size={15} color="#A5EBFF"/></Pressable>
      <Text accessibilityRole="header" style={s.greeting}>Good {hour<12?'morning':hour<18?'afternoon':'evening'}{p.name?', '+p.name:''}.</Text>
      <VoiceArt size={Math.min(width*.85,height*artHeight,350)} phase={p.speaking?'Speaking':p.busy?'Working':'Idle'}/>
      <Text style={s.question}>What would you like to do?</Text>
      {!next && !upcoming && !!p.hint && <Text style={s.sub}>{p.hint}</Text>}
      {!next&&upcoming&&<Pressable accessibilityRole="button" accessibilityLabel={'Prepare '+upcoming.title} disabled={p.busy} onPress={()=>p.prepare(upcoming)} style={s.next}>
        <CalendarDays size={21} color="#A5EBFF"/><View style={{flexShrink:1}}><Text style={s.caption}>{new Date(upcoming.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+' · Prepare meeting'}</Text>
          <Text style={s.buttonText} numberOfLines={2}>{upcoming.title}</Text></View><ChevronRight size={18} color={c.text}/></Pressable>}
      {next && <Pressable accessibilityRole="button" onPress={next.open} style={s.next}><View style={{flexShrink:1}}><Text style={s.buttonText}>{next.title}</Text><Text style={s.sub}>{next.detail}</Text></View><ChevronRight size={18} color={c.text}/></Pressable>}
    </View>
    {p.overview}
    </ScrollView>
    <View style={[s.dock,compact&&s.compactDock,landscape&&s.sideDock]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Type a message" onPress={p.write} style={({pressed})=>[s.side,pressed&&s.pressed]}><Keys color={c.text} size={24}/><Text style={s.sub}>Type</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Speak to Arman" disabled={!p.ready || p.busy} accessibilityState={{disabled:!p.ready || p.busy}} onPress={p.voice} style={({pressed})=>[s.side,pressed&&s.pressed]}>
        <LinearGradient colors={['#FC8188','#B42675','#633D9A']} start={{x:0,y:0}} end={{x:1,y:1}} style={[s.mic,compact&&s.compactMic]}>{p.speaking?<AudioLines color="white" size={32}/>:<Mic color="white" size={32}/>}</LinearGradient><Text style={s.sub}>Talk</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Recent conversation" onPress={p.recent} style={({pressed})=>[s.side,pressed&&s.pressed]}><History size={24} color={c.text}/><Text style={s.sub}>Recent</Text></Pressable>
    </View>
  </View>;
}
const s=StyleSheet.create({
  fill:{flex:1},setup:{flexGrow:1,padding:24,gap:8,width:'100%',maxWidth:620,alignSelf:'center'},homeShell:{flex:1,width:'100%',maxWidth:820,alignSelf:'center',paddingBottom:8},home:{flexGrow:1,paddingHorizontal:6,paddingBottom:16},
  wide:{flexDirection:'row',gap:16},compactDock:{paddingVertical:6},compactMic:{height:48,width:48},sideDock:{flexDirection:'column',alignSelf:'center',paddingHorizontal:8,gap:4},pressed:{opacity:.7,transform:[{scale:.96}]},
  center:{flexGrow:1,justifyContent:'center',alignItems:'center',gap:14,paddingVertical:16},brand:{color:c.text,fontSize:22,fontWeight:'700',textAlign:'center',letterSpacing:-.6},
  heading:{color:c.text,fontSize:40,lineHeight:45,letterSpacing:-1.7,fontWeight:'700',textAlign:'center',maxWidth:330},body:{fontSize:16,lineHeight:23,color:c.secondary,textAlign:'center',maxWidth:360},
  datePill:{minHeight:44,gap:8,paddingHorizontal:15,flexDirection:'row',alignItems:'center',borderRadius:24,backgroundColor:'#25275E'},greeting:{fontSize:36,lineHeight:43,fontWeight:'600',letterSpacing:-1.1,color:c.text,textAlign:'center'},question:{fontSize:20,fontWeight:'500',color:c.text,textAlign:'center'},
  button:{minHeight:56,justifyContent:'center',alignItems:'center',backgroundColor:'#A31970',borderRadius:18},secondary:{minHeight:48,justifyContent:'center',alignItems:'center'},
  buttonText:{color:c.text,fontWeight:'600',fontSize:16},sub:{color:c.secondary,fontSize:14,textAlign:'center'},caption:{color:c.secondary,fontSize:14},
  form:{alignSelf:'stretch',gap:12,paddingVertical:14},field:{backgroundColor:c.surface,color:c.text,borderRadius:16,padding:14,fontSize:18,minHeight:52},
  choice:{minHeight:48,justifyContent:'center',paddingHorizontal:14,paddingVertical:8,borderRadius:16,backgroundColor:c.surface},
  next:{minHeight:52,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:18,paddingVertical:8,borderRadius:20,backgroundColor:c.surface},
  dock:{flexDirection:'row',justifyContent:'space-evenly',alignItems:'center',paddingVertical:14,borderRadius:34,backgroundColor:'#191A49',borderWidth:1,borderColor:'#453766'},side:{alignItems:'center',justifyContent:'center',minWidth:64,minHeight:56,gap:6},
  mic:{height:76,width:76,alignItems:'center',justifyContent:'center',borderRadius:38,borderWidth:1.5,borderColor:'#FFB5C8'},
});
