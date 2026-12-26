import React,{useEffect,useState} from 'react';
import {AppState,Keyboard,PermissionsAndroid,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useAssistantWindow} from './useAssistantWindow';
import {appointments,type Appointment} from './DayAgenda';
import {ArrowLeft,Mic,ChevronRight,type LucideIcon} from './icons';
import {LinearGradient} from 'expo-linear-gradient';
import {voiceLanguages} from './conversational';
import {design} from './design';
import {Character,Wordmark,IvoryStage,inkText} from './Ivory';
import {Sheet,Action} from './AssistantUI';

const c=design.color;
import type {SetupStage} from './setupPath';
export type {SetupStage} from './setupPath';
export function Brand(){
  return <Text accessibilityLabel="Arman" style={s.brand}>ARMAN</Text>;
}
function Button({label,press,secondary=false,disabled=false}:{label:string;press:()=>void;secondary?:boolean;disabled?:boolean}){
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={press} style={({pressed})=>[secondary?s.secondary:s.button,{opacity:(pressed||disabled)?.6:1}]}>
    {!secondary&&<LinearGradient colors={['#B9401E','#A53618']} style={StyleSheet.absoluteFill}/>}
    <Text style={[s.buttonText,!secondary&&{color:'white'}]}>{label}</Text>
  </Pressable>;
}
export function SetupScreen(p:{phrase?:string;speaking:boolean;replay:()=>void;talk:()=>void;takingName:boolean;speakName:()=>void;settings?:()=>void;stage:SetupStage;back:()=>void;connect:(which:'mail'|'alerts'|'phone')=>void;name:string;setName:(s:string)=>void;locale:string;setLocale:(s:string)=>void;spoken:boolean;toggle:()=>void;next:()=>void;skip:()=>void;error:string;saving:boolean}){
  const {height,width,fontScale}=useAssistantWindow(),first=p.stage==='welcome',personal=p.stage==='personalize',ready=p.stage==='ready';
  const [ime,setIme]=useState(false);
  const [room,measure]=useState(0);
  useEffect(()=>{
    const show=Keyboard.addListener('keyboardDidShow',()=>setIme(true));
    const hide=Keyboard.addListener('keyboardDidHide',()=>setIme(false));
    return ()=>{show.remove();hide.remove();};
  },[]);
  const [choosingLanguage,setChoosingLanguage]=useState(false);
  const short=height<710,accounts=p.stage==='accounts',access=p.stage==='access';
  const title=first?'Meet Arman':personal?'Personalize Arman':accounts?'Connected accounts':access?'Phone access':ready?'Setup complete':'Voice setup';
  const note=first?'Tap Talk to use the microphone. You can also type. Online help is optional.':personal?'Your personal AI assistant.':accounts?'Select the services you want to connect.':access?'Choose what Arman can access on this phone.':ready?'Voice and text are available from Home.':'Android will ask before listening. Your speech service may send audio online.';
  const compact=short||fontScale>1.3||ime;
  const limit=first?Math.min(width*.976,height*.55,488):Math.min(width*.93,385);
  const minimum=first?Math.min(limit,compact?216:298):ime?84:compact?130:166;
  const hero=Math.max(minimum,Math.min(limit,room*1.08));
  const links=accounts?[
    ['Google / Gmail','Manage your emails.','mail'],
    ['Google Calendar','Read events from your phone calendar.','phone'],
    ['Microsoft Outlook','Connect a supported work mailbox.','mail'],
    ['WhatsApp','Use supported notification previews when available.','alerts']
  ] as const:[
    ['Phone access','Calendar, contacts and microphone','phone'],
    ['Notification access','Read supported previews after review','alerts']
  ] as const;
  return <View style={s.fill}>
    {first&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:22}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Replay ribbon opening" onPress={p.replay} style={{minHeight:48,justifyContent:'center'}}><Wordmark small/></Pressable>
      <Pressable accessibilityRole="switch" accessibilityState={{checked:p.spoken}} accessibilityLabel="Spoken prompts" onPress={p.toggle}
        style={{minHeight:48,flexShrink:1,justifyContent:'center',paddingHorizontal:8}}><Text style={s.caption}>{p.spoken?'Voice on':'Voice off'}</Text></Pressable>
    </View>}
    {!first&&<Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={p.saving} onPress={p.back}
      style={{width:52,height:48,marginLeft:12,alignItems:'center',justifyContent:'center'}}><ArrowLeft color={inkText} size={24}/></Pressable>}
    <ScrollView key={p.stage} contentContainerStyle={[s.setup,{justifyContent:'flex-end',paddingTop:short?6:16,paddingBottom:first?Math.max(14,height*.036):16}]} keyboardShouldPersistTaps="handled">
      <View onLayout={e=>measure(e.nativeEvent.layout.height)}
        style={{flexGrow:1,minHeight:minimum*.88,alignItems:'center',justifyContent:'center'}}>
        <View style={[StyleSheet.absoluteFill,{alignItems:'center',justifyContent:'center'}]}>
          <Character scene={p.takingName?'Listening':p.speaking?'Speaking':ready?'Completed':p.error?'Recovery':'Ready'} size={hero} tappable/>
        </View>
      </View>
      <Text accessibilityRole="header" style={[s.heading,{fontWeight:'700',fontSize:Math.min(40,width*.084)}]}>{title}</Text>
      <Text style={[s.body,{marginBottom:16,alignSelf:'center',fontSize:first?19:17}]}>{note}</Text>
      {!!p.phrase&&<Text selectable style={[s.body,{marginBottom:8}]}>{p.phrase}</Text>}
      {(accounts||access)&&<View style={s.connect}>{links.map(([title,detail,where])=>
        <Pressable accessibilityRole="button" key={title} style={s.row} onPress={()=>p.connect(where)}>
          <View style={{flex:1}}><Text style={s.buttonText}>{title}</Text><Text style={s.caption}>{detail}</Text></View>
          <Text style={s.open}>{where==='mail'?'Connect':'Review'}</Text>
        </Pressable>)}</View>}
      {personal&&<View style={[s.form,short&&{gap:8,paddingVertical:6}]}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <TextInput accessibilityLabel="Preferred name" editable={!p.takingName} placeholder="Your name (optional)" placeholderTextColor="#716359" maxLength={45} value={p.name} onChangeText={p.setName} style={[s.field,{flex:1,borderRadius:26}]}/>
          <Pressable accessibilityRole="button" accessibilityLabel={p.takingName?'Cancel name input':'Speak your name on this phone'} disabled={p.saving} onPress={p.speakName}
            style={{width:52,height:52,borderRadius:26,backgroundColor:p.takingName?'#A83917':'#F0E8DC',alignItems:'center',justifyContent:'center'}}>
            <Mic size={22} color={p.takingName?'white':inkText}/>
          </Pressable>
        </View>
        {p.takingName&&<Text accessibilityLiveRegion="polite" style={s.caption}>Say your name. Tap the mic again to cancel.</Text>}
        <Pressable accessibilityRole="button" disabled={p.takingName} accessibilityLabel={'Voice language · '+(voiceLanguages[p.locale] ?? p.locale)} style={s.choice} onPress={()=>setChoosingLanguage(true)}><Text style={s.buttonText}>{'Voice language · '+(voiceLanguages[p.locale] ?? p.locale)}</Text><ChevronRight size={20} color={inkText}/></Pressable>
        {choosingLanguage && <Sheet title="Voice language" close={()=>setChoosingLanguage(false)}>
          {Object.entries(voiceLanguages).map(([code,label])=><Action key={code} title={label+(code===p.locale?' · Selected':'')} onPress={()=>{p.setLocale(code);setChoosingLanguage(false);}}/>)}
        </Sheet>}
        <Pressable accessibilityRole="switch" accessibilityState={{checked:p.spoken}} onPress={p.toggle} style={s.choice}><Text style={s.buttonText}>Spoken replies</Text><Text style={{color:p.spoken?'#9B341E':'#65574E'}}>{p.spoken?'On':'Off'}</Text></Pressable>
      </View>}
    {p.stage==='voice'&&<>
      <Button secondary disabled={p.saving} press={p.speakName} label={p.takingName?'Cancel voice test':'Try sample speech'}/>
      <Text style={[s.caption,{textAlign:'center',marginVertical:6}]}>{p.takingName?'Say “Hello Arman” or a few words.':'This test uses on-device speech. It won’t run a request or save your words.'}</Text>
    </>}
    {!!p.error && <Text accessibilityLiveRegion="polite" style={s.body}>{p.error}</Text>}
    {p.settings&&<Button secondary label="Open Android settings" press={p.settings}/>}
    {first&&<>
      <Button disabled={p.saving} label="Talk with Arman" press={p.talk}/>
      <Button secondary disabled={p.saving} label="Use keyboard" press={p.skip}/>
    </>}
    <Button secondary={first} disabled={p.saving||p.takingName} label={first?'Personalize Arman':personal||accounts||access?'Continue':ready?'Start talking':'Enable microphone'} press={p.next}/>
    {!first&&<Button disabled={p.saving} secondary label={personal?'Skip for now':accounts||access?'Maybe later':'Use keyboard'} press={p.skip}/>}
    {accounts&&<Text style={[s.caption,{textAlign:'center'}]}>You choose what Arman can access.</Text>}
  </ScrollView></View>;
}
export function Dial({Icon,label,onPress,main=false,disabled=false,size=96}:{Icon:LucideIcon;label:string;onPress:()=>void;main?:boolean;disabled?:boolean;size?:number}){
  const diameter=main?size:54;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} accessibilityState={{disabled}} onPress={onPress}
    style={({pressed})=>[s.dial,{width:diameter,height:diameter,borderRadius:diameter/2},main&&s.lit,pressed&&s.pressed,disabled&&{opacity:.5}]}>
    <Icon color={main?"white":inkText} strokeWidth={1.6} size={main?size*.42:23}/>
  </Pressable>;
}
export function SignatureHome(p:{phrase?:string;prepare:(event:Appointment)=>void;write:()=>void;photo:()=>void;interrupt:()=>void;ready:boolean;voice:()=>void;busy:boolean;speaking:boolean;continuation?:{title:string;detail:string;open:()=>void}}){
  const next=p.continuation;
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
  return <IvoryStage phrase={p.phrase} scene={p.speaking?'Speaking':p.busy?'Thinking':'Ready'} label={p.speaking?'Speaking':p.busy?'Working':'Ready'}
    busy={p.busy||!p.ready} photo={p.photo} write={p.write} voice={p.speaking?p.interrupt:p.voice} hasCard={!!next||!!upcoming||!!p.phrase}>
      {!next&&upcoming&&<Pressable accessibilityRole="button" accessibilityLabel={'Prepare '+upcoming.title} disabled={p.busy} onPress={()=>p.prepare(upcoming)} style={s.next}>
        <View style={{flexShrink:1}}><Text style={s.sub}>{new Date(upcoming.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+' · Prepare meeting'}</Text>
          <Text style={s.buttonText} numberOfLines={1}>{upcoming.title}</Text></View><ChevronRight size={18} color="#AC3620"/></Pressable>}
      {next&&<Pressable accessibilityRole="button" onPress={next.open} style={s.next}><View style={{flexShrink:1}}><Text style={s.buttonText}>{next.title}</Text><Text style={s.sub}>{next.detail}</Text></View><ChevronRight size={18} color="#AC3620"/></Pressable>}
  </IvoryStage>;
}
const s=StyleSheet.create({
  connect:{borderRadius:19,backgroundColor:'#FFFEFC',paddingHorizontal:14,elevation:3,shadowColor:'#6A4529',marginBottom:10},
  row:{flexDirection:'row',alignItems:'center',gap:9,minHeight:60,paddingVertical:11,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE2D6'},
  caption:{fontFamily:'ArmanJost',fontSize:14,lineHeight:19,color:'#655A52'},open:{fontFamily:'ArmanJost',fontSize:14,color:'#9F3819',borderColor:'#D5643B',borderWidth:1,borderRadius:20,paddingVertical:5,paddingHorizontal:10},
  fill:{flex:1},setup:{flexGrow:1,padding:24,gap:8,width:'100%',maxWidth:570,alignSelf:'center'},
  pressed:{opacity:.74,transform:[{scale:.94}]},
  center:{flexGrow:1,justifyContent:'center',alignItems:'center',gap:13,paddingVertical:16},brand:{color:c.text,fontSize:17,fontWeight:'500',textAlign:'center',letterSpacing:8,paddingLeft:8},
  heading:{fontFamily:'ArmanJost',color:inkText,fontSize:30,letterSpacing:-.7,textAlign:'center'},body:{fontFamily:'ArmanJost',fontSize:16,lineHeight:23,color:'#5D514B',textAlign:'center',maxWidth:340},question:{fontSize:22,fontWeight:'400',color:inkText,textAlign:'center'},
  button:{minHeight:56,justifyContent:'center',alignItems:'center',borderColor:'#BE3D1D',borderWidth:1.4,borderRadius:32,overflow:'hidden'},secondary:{minHeight:48,justifyContent:'center',alignItems:'center'},
  buttonText:{flexShrink:1,fontFamily:'ArmanJost',color:inkText,fontWeight:'700',fontSize:17},sub:{fontFamily:'ArmanJost',color:'#5D514B',fontSize:14},
  form:{alignSelf:'stretch',gap:12,paddingVertical:14},field:{backgroundColor:'#FFFDF9',color:inkText,borderRadius:16,padding:14,fontSize:18,minHeight:52,borderColor:'#E4D7CB',borderWidth:1},
  choice:{minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,borderRadius:16,backgroundColor:'#FFFDF9'},
  next:{minHeight:52,flexDirection:'row',alignItems:'center',gap:18,paddingHorizontal:18,paddingVertical:8,borderRadius:16,backgroundColor:'#FFFDF9',borderWidth:1,borderColor:'#E4D7CB',maxWidth:'90%'},
  dial:{alignItems:'center',justifyContent:'center',backgroundColor:c.surface,borderWidth:1,borderColor:c.line},
  lit:{backgroundColor:c.interaction,borderColor:c.interaction,elevation:5,shadowColor:'#8D432F'},
});
