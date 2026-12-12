import React,{useEffect,useState} from 'react';
import {AppState,PermissionsAndroid,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {appointments,type Appointment} from './DayAgenda';
import {Keyboard as Keys,Mic,ChevronRight,AudioLines,Adjust,type LucideIcon} from './icons';
import {LinearGradient} from 'expo-linear-gradient';
import {Atmosphere,VoiceArt,useReducedMotion} from './VoiceArt';
import {voiceLanguages} from './conversational';
import {design} from './design';
import {Sheet,Action} from './AssistantUI';

const c=design.color;
export type SetupStage='welcome'|'personalize'|'voice'|'ready';
let entered=false;
function useOpening(eligible:boolean){
  const [show,change]=useState(eligible&&!entered);
  const reduced=useReducedMotion();
  useEffect(()=>{
    if(!show)return;
    entered=true;
    if(reduced){change(false);return;}
    const timeout=setTimeout(()=>change(false),1450);
    return ()=>clearTimeout(timeout);
  },[show,reduced]);
  return show&&reduced!==true;
}
export function Brand(){
  return <Text accessibilityLabel="Arman" style={s.brand}>ARMAN</Text>;
}
function Button({label,press,secondary=false,disabled=false}:{label:string;press:()=>void;secondary?:boolean;disabled?:boolean}){
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={press} style={({pressed})=>[secondary?s.secondary:s.button,{opacity:(pressed||disabled)?.6:1}]}>
    {!secondary&&<LinearGradient colors={['#0C7178','#023D44','#00191C','#00575E']} style={StyleSheet.absoluteFill}/>}
    <Text style={s.buttonText}>{label}</Text>
  </Pressable>;
}
export function SetupScreen(p:{stage:SetupStage;name:string;setName:(s:string)=>void;locale:string;setLocale:(s:string)=>void;spoken:boolean;toggle:()=>void;next:()=>void;skip:()=>void;error:string;saving:boolean}){
  const {height,width}=useWindowDimensions(),first=p.stage==='welcome',personal=p.stage==='personalize',ready=p.stage==='ready';
  const [choosingLanguage,setChoosingLanguage]=useState(false);
  const opening=useOpening(first);
  const short=height<710;
  return <View style={s.fill}><Atmosphere/><ScrollView contentContainerStyle={[s.setup,short&&{paddingTop:12,paddingBottom:8,gap:4}]} keyboardShouldPersistTaps="handled">
    <Brand/>
    <View style={[s.center,short&&{paddingVertical:6,gap:8}]}>
      <VoiceArt phase={first?(opening?'Opening':'Welcome'):ready?'Complete':personal?'Paused':'Working'} size={Math.min(width,first?height*(short?.36:.44):height*(short?.15:.205),420)}/>
      <Text accessibilityRole="header" style={[s.heading,short&&{fontSize:25}]}>{first?'Meet Arman.':personal?'Personalize Arman.':ready?'Voice access enabled.':'Allow microphone access.'}</Text>
      <Text style={s.body}>{first?'A voice-first personal assistant that listens, plans and gets things done.':personal?'What should I call you?':ready?'You’re ready to talk. Connect mail later under Connections.':'Android will ask before listening. Your speech service may send audio online. Contacts, calendar and alerts are requested only when needed.'}</Text>
      {personal&&<View style={[s.form,short&&{gap:8,paddingVertical:6}]}>
        <TextInput accessibilityLabel="Preferred name" placeholder="Your name (optional)" placeholderTextColor={c.secondary} maxLength={45} value={p.name} onChangeText={p.setName} style={s.field}/>
        <Action title={'Voice language · '+(voiceLanguages[p.locale] ?? p.locale)} onPress={()=>setChoosingLanguage(true)}/>
        {choosingLanguage && <Sheet title="Voice language" close={()=>setChoosingLanguage(false)}>
          {Object.entries(voiceLanguages).map(([code,label])=><Action key={code} title={label+(code===p.locale?' · Selected':'')} onPress={()=>{p.setLocale(code);setChoosingLanguage(false);}}/>)}
        </Sheet>}
        <Pressable accessibilityRole="switch" accessibilityState={{checked:p.spoken}} onPress={p.toggle} style={s.choice}><Text style={s.buttonText}>Spoken replies</Text><Text style={{color:p.spoken?c.mint:c.secondary}}>{p.spoken?'On':'Off'}</Text></Pressable>
      </View>}
    </View>
    {!!p.error && <Text accessibilityLiveRegion="polite" style={s.body}>{p.error}</Text>}
    <Button disabled={p.saving} label={first?'Get Started':personal?'Continue':ready?'Start talking':'Enable microphone'} press={p.next}/>
    <Button disabled={p.saving} secondary label={personal?'Skip for now':'Use keyboard'} press={p.skip}/>
  </ScrollView></View>;
}
export function Dial({Icon,label,onPress,main=false,disabled=false,size=96}:{Icon:LucideIcon;label:string;onPress:()=>void;main?:boolean;disabled?:boolean;size?:number}){
  const diameter=main?size:54;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} accessibilityState={{disabled}} onPress={onPress}
    style={({pressed})=>[s.dial,{width:diameter,height:diameter,borderRadius:diameter/2},main&&s.lit,pressed&&s.pressed,disabled&&{opacity:.5}]}>
    {main&&<>{[4,10,16,24].map(d=><View key={d} style={{position:'absolute',top:-d,bottom:-d,left:-d,right:-d,borderRadius:100,borderWidth:d,borderColor:d===4?'#00F5FF42':'#00EFFF0C'}}/>)}</>}
    <LinearGradient colors={main?['#087581','#02262E','#001D26','#035164','#0F9CBA']:['#14373D','#04252C','#03181B']} style={[StyleSheet.absoluteFill,{borderRadius:diameter/2}]}/>
    <Icon color="white" strokeWidth={1.6} size={main?size*.42:23}/>
  </Pressable>;
}
export function SignatureHome(p:{prepare:(event:Appointment)=>void;write:()=>void;settings:()=>void;ready:boolean;voice:()=>void;busy:boolean;speaking:boolean;continuation?:{title:string;detail:string;open:()=>void}}){
  const {width,height,fontScale}=useWindowDimensions(),next=p.continuation;
  const [upcoming,setUpcoming]=useState<Appointment|null>(null);
  const opening=useOpening(true);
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
  const wide=width>height*1.3&&height<600&&fontScale<1.4;
  const compact=height<700||width<355;
  return <View style={[s.homeShell,wide&&s.wide]}>
    <ScrollView style={s.fill} contentContainerStyle={s.home} keyboardShouldPersistTaps="handled">
      <VoiceArt size={Math.min(width*1.08,height*(next||upcoming?.title?.length ? .42:.49),540)} phase={p.speaking?'Speaking':p.busy?'Working':opening?'Opening':'Idle'}/>
      <Text accessibilityRole="header" style={s.question}>{p.speaking?'Speaking…':p.busy?'Working on it…':'Ready when you are.'}</Text>
      {!next&&upcoming&&<Pressable accessibilityRole="button" accessibilityLabel={'Prepare '+upcoming.title} disabled={p.busy} onPress={()=>p.prepare(upcoming)} style={s.next}>
        <View style={{flexShrink:1}}><Text style={s.sub}>{new Date(upcoming.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+' · Prepare meeting'}</Text>
          <Text style={s.buttonText} numberOfLines={1}>{upcoming.title}</Text></View><ChevronRight size={18} color={c.cyan}/></Pressable>}
      {next&&<Pressable accessibilityRole="button" onPress={next.open} style={s.next}><View style={{flexShrink:1}}><Text style={s.buttonText}>{next.title}</Text><Text style={s.sub}>{next.detail}</Text></View><ChevronRight size={18} color={c.cyan}/></Pressable>}
    </ScrollView>
    <View style={[s.dock,wide&&s.sideDock]}>
      <Dial Icon={Keys} label="Type a message" onPress={p.write}/>
      <Dial main size={compact?78:98} Icon={p.speaking?AudioLines:Mic} label="Speak to Arman" disabled={!p.ready||p.busy} onPress={p.voice}/>
      <Dial Icon={Adjust} label="Voice and language" onPress={p.settings}/>
    </View>
  </View>;
}
const s=StyleSheet.create({
  fill:{flex:1},setup:{flexGrow:1,padding:24,gap:8,width:'100%',maxWidth:570,alignSelf:'center'},homeShell:{flex:1,width:'100%',maxWidth:760,alignSelf:'center'},
  home:{flexGrow:1,alignItems:'center',justifyContent:'center',paddingBottom:12,gap:12},
  wide:{flexDirection:'row',gap:16},sideDock:{width:140,flexDirection:'column',alignSelf:'center',paddingHorizontal:24,gap:24},pressed:{opacity:.74,transform:[{scale:.94}]},
  center:{flexGrow:1,justifyContent:'center',alignItems:'center',gap:13,paddingVertical:16},brand:{color:c.text,fontSize:17,fontWeight:'500',textAlign:'center',letterSpacing:8,paddingLeft:8},
  heading:{color:c.text,fontSize:30,letterSpacing:-.7,fontWeight:'500',textAlign:'center'},body:{fontSize:16,lineHeight:23,color:c.secondary,textAlign:'center',maxWidth:340},question:{fontSize:22,fontWeight:'400',color:c.text,textAlign:'center'},
  button:{minHeight:56,justifyContent:'center',alignItems:'center',borderColor:c.cyan,borderWidth:1.4,borderRadius:32,overflow:'hidden'},secondary:{minHeight:48,justifyContent:'center',alignItems:'center'},
  buttonText:{color:c.text,fontWeight:'500',fontSize:17},sub:{color:c.secondary,fontSize:14},
  form:{alignSelf:'stretch',gap:12,paddingVertical:14},field:{backgroundColor:c.surface,color:c.text,borderRadius:16,padding:14,fontSize:18,minHeight:52,borderColor:c.line,borderWidth:1},
  choice:{minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,borderRadius:16,backgroundColor:c.raised},
  next:{minHeight:52,flexDirection:'row',alignItems:'center',gap:18,paddingHorizontal:18,paddingVertical:8,borderRadius:16,backgroundColor:c.surface,borderWidth:1,borderColor:c.line,maxWidth:'90%'},
  dock:{flexDirection:'row',justifyContent:'space-evenly',alignItems:'center',paddingTop:24,paddingBottom:32,width:'100%',maxWidth:480,alignSelf:'center'},
  dial:{alignItems:'center',justifyContent:'center',backgroundColor:c.surface,borderWidth:1,borderColor:'#427880'},
  lit:{borderWidth:2,borderColor:'#9BFFFF',elevation:14,shadowColor:'#00EFFF'},
});
