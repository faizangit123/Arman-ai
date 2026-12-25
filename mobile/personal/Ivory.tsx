import React,{memo,useEffect,useMemo,useState,useRef} from 'react';
import {Platform,requireNativeComponent,UIManager,type ViewProps,ActivityIndicator,Animated,AppState,Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useAssistantWindow} from './useAssistantWindow';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Adjust,AudioLines,Camera,Keyboard,Menu,Mic,Pause,Square,X,type LucideIcon} from './icons';
import {useReducedMotion} from './useReducedMotion';
import {DeviceEventEmitter} from 'react-native';
import {controlState,dockLayout,headerLayout,heroOffset,homeFrame,mediaKey,stageSize} from './ivoryLogic';
import {MotionDirector,duration,type Cue,type Gesture,type Take} from './motionDirector';

const LiveStage=Platform.OS==='android'&&UIManager.getViewManagerConfig('ArmanStage')
  ?requireNativeComponent<ViewProps & {take:string}>('ArmanStage'):null;
export const paper='#FAF5EC',inkText='#24211F';
const art={
  Still:require('./ivoryMedia/Still.png'),
  Alert:require('./ivoryMedia/Alert.webp'),
  Awaiting_approval:require('./ivoryMedia/Awaiting_approval.webp'),
  Blink:require('./ivoryMedia/Blink.webp'),
  Completed:require('./ivoryMedia/Completed.webp'),
  Concerned:require('./ivoryMedia/Concerned.webp'),
  Confused:require('./ivoryMedia/Confused.webp'),
  Curious:require('./ivoryMedia/Curious.webp'),
  Drowsy:require('./ivoryMedia/Drowsy.webp'),
  Error_recovery:require('./ivoryMedia/Error_recovery.webp'),
  Executing:require('./ivoryMedia/Executing.webp'),
  Gaze:require('./ivoryMedia/Gaze.webp'),
  Happy:require('./ivoryMedia/Happy.webp'),
  Interrupted:require('./ivoryMedia/Interrupted.webp'),
  Listening:require('./ivoryMedia/Listening.webp'),
  Opening:require('./ivoryMedia/Opening.webp'),
  Paused:require('./ivoryMedia/Paused.webp'),
  Planning:require('./ivoryMedia/Planning.webp'),
  Ready:require('./ivoryMedia/Ready.webp'),
  Reasoning:require('./ivoryMedia/Reasoning.webp'),
  Sleeping:require('./ivoryMedia/Sleeping.webp'),
  Speaking:require('./ivoryMedia/Speaking.webp'),
  Thinking:require('./ivoryMedia/Thinking.webp'),
  Tired:require('./ivoryMedia/Tired.webp'),
  Touch:require('./ivoryMedia/Touch.webp'),
  Turntable:require('./ivoryMedia/Turntable.webp'),
  Understanding:require('./ivoryMedia/Understanding.webp'),
  Waking:require('./ivoryMedia/Waking.webp'),
};
export function Wordmark({stacked=false,small=false}:{stacked?:boolean;small?:boolean}){
  const {width,height}=useAssistantWindow();
  const w=small?96:stacked?Math.min(width*.64,height*.54,312):Math.min(width*.44,178,Math.max(84,width-140));
  return <Image accessible accessibilityLabel="Arman AI" source={stacked?require('./ivoryMedia/stacked.png'):require('./ivoryMedia/horizontal.png')}
    resizeMode="contain" fadeDuration={0} style={{width:w,height:w*(stacked?448:152)/680,alignSelf:'center'}}/>;
}
const Film=Platform.OS==='android'&&UIManager.getViewManagerConfig('ArmanRibbonFilm')
  ?requireNativeComponent<ViewProps>('ArmanRibbonFilm'):null;
export function ColdOpen({finish}:{finish:()=>void}){
  const {width,height}=useAssistantWindow();
  const safe=useSafeAreaInsets();
  const size=Math.max(1,Math.min(width-safe.left-safe.right,(height-safe.top-safe.bottom)*.84,590));
  const [fallback,setFallback]=useState(!Film);
  const [decoded,mark]=useState(false);
  const done=useRef(finish),ended=useRef(false);
  done.current=()=>{if(!ended.current){ended.current=true;finish();}};
  useEffect(()=>{
    const end=DeviceEventEmitter.addListener('ArmanRibbonEnd',(reason:string)=>{
      if(reason==='completed')done.current();else setFallback(true);
    });
    const timer=setTimeout(()=>done.current(),duration.Opening+(decoded?100:4000));
    const listener=AppState.addEventListener('change',state=>{if(state!=='active')done.current();});
    return ()=>{clearTimeout(timer);listener.remove();end.remove();};
  },[decoded]);
  return <Pressable accessibilityRole="button" accessibilityLabel="Skip introduction" style={s.open}
    onPress={()=>done.current()}>
    {Film&&!fallback?<Film pointerEvents="none" style={{width:size,height:size}}/>:
      <Image accessible={false} source={art.Opening} resizeMode="contain" fadeDuration={0}
        onLoad={()=>mark(true)} onError={()=>done.current()} style={{width:size,height:size}}/>}
  </Pressable>;
}
export const Character=memo(function Character({scene,size,tappable=false}:{scene:Cue;size:number;tappable?:boolean}){
  const reduced=useReducedMotion();
  const [active,focus]=useState(AppState.currentState==='active'),[failed,fail]=useState(false);
  const director=useRef(new MotionDirector()).current;
  const [take,play]=useState<Take|'Still'>('Still');
  const tick=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const last=useRef(0);
  const down=useRef(0),held=useRef(false);
  const animate=mediaKey('Ready',active,reduced,failed)!=='Still';
  function run(name:Take){
    clearTimeout(tick.current);
    play(name);
    tick.current=setTimeout(()=>{
      const next=director.advance();
      if(next!==name||!['Sleeping','Ready'].includes(name)||director.cue==='Ready'&&name==='Ready')run(next);
    },duration[name]);
  }
  useEffect(()=>{
    const sub=AppState.addEventListener('change',s=>focus(s==='active'));return ()=>sub.remove();
  },[]);
  useEffect(()=>{
    if(animate)run(director.enter(scene));else play('Still');
    return ()=>clearTimeout(tick.current);
  },[scene,animate,director]);
  function react(g:Gesture){
    if(animate&&tappable&&scene==='Ready')run(director.react(g));
  }
  const image=LiveStage&&animate&&take!=='Still'?<View style={{width:size,height:size,overflow:'hidden'}} pointerEvents="none">
    <Image accessible={false} source={art.Still} style={{width:size,height:size}} fadeDuration={0} resizeMode="contain"/>
    <LiveStage take={take} style={StyleSheet.absoluteFill} />
  </View>:<Image accessible={false} source={art[take]} style={{width:size,height:size}}
    fadeDuration={0} resizeMode="contain" onError={()=>fail(true)}/>;
  if(!tappable||!animate||scene!=='Ready')return image;
  return <Pressable accessibilityRole="button" accessibilityLabel="Interact with Arman"
    accessibilityHint="Tap for a reaction, hold for a smile, or swipe to spin."
    onPressIn={e=>{down.current=e.nativeEvent.pageX;held.current=false;}}
    onLongPress={()=>{held.current=true;react('hold');}}
    onPress={e=>{
      if(held.current)return;
      const now=Date.now();
      const swipe=Math.abs(e.nativeEvent.pageX-down.current)>40;
      react(swipe?'swipe':now-last.current<315?'double':'tap');last.current=now;
    }}>{image}</Pressable>;
});
function Arrival({children}:{children:React.ReactNode}){
  const reduce=useReducedMotion(),v=useRef(new Animated.Value(.8)).current;
  const entered=useRef(false);
  useEffect(()=>{
    if(reduce===null)return;
    if(reduce){v.setValue(1);return;}
    if(entered.current)return;
    entered.current=true;
    v.setValue(.8);
    const motion=Animated.spring(v,{toValue:1,damping:19,stiffness:155,mass:.87,useNativeDriver:true,isInteraction:false});
    motion.start();
    return ()=>motion.stop();
  },[reduce,v]);
  return <Animated.View style={{alignSelf:'stretch',alignItems:'center',opacity:v.interpolate({inputRange:[0,1],outputRange:[.35,1],extrapolate:'clamp'}),
    transform:[{translateY:v.interpolate({inputRange:[0,1],outputRange:[27,0]})}]}}>{children}</Animated.View>;
}
const MeterRing=memo(function MeterRing({level,size}:{level:Animated.Value;size:number}){
  const reduced=useReducedMotion();
  const rings=useMemo(()=>[.15,.34].map(peak=>level.interpolate({inputRange:[0,.42,1],outputRange:[1.025,1+peak*.62,1+peak],extrapolate:'clamp'})),[level]);
  if(reduced!==false)return null;
  return <>{rings.map((scale,i)=><Animated.View key={i} pointerEvents="none" style={[StyleSheet.absoluteFill,
    {borderRadius:size/2,borderWidth:i?1.2:2.3,borderColor:i?'#F76A404D':'#FA875F73',transform:[{scale}]}]}/>)}</>;
});
function Key({icon:Icon,label,press,main,disabled=false,badge=false,diameter=68,level}:{icon:LucideIcon;label:string;press:()=>void;main?:boolean;disabled?:boolean;badge?:boolean;diameter?:number;level?:Animated.Value}){
  const size=main?diameter:50;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={press}
    style={({pressed})=>[s.key,{width:size,height:size,borderRadius:size/2},main&&s.main,pressed&&s.down,disabled&&{opacity:.56}]}>
    {main&&level&&<MeterRing level={level} size={size}/>}

    {main&&disabled?<ActivityIndicator color="#FFFFFF" size="small"/>:<Icon size={main?Math.round(size*.47):22} color={main?'#FFFFFF':inkText} strokeWidth={main?2:1.55}/>}
    {badge&&<View style={s.badge}/>}
  </Pressable>;
}
export function IvoryHeader({menu,settings,pending,end}:{menu:()=>void;settings:()=>void;pending:boolean;end?:()=>void}){
  const {width,height}=useAssistantWindow();
  const insets=useSafeAreaInsets();
  const usableWidth=width-insets.left-insets.right;
  const {barHeight,marginTop}=headerLayout(usableWidth,height,insets.top);
  return <View style={[s.header,{marginTop,maxWidth:Math.min(usableWidth,Math.max(300,Math.min(560,height*.71))),height:barHeight}]}>
    <Key icon={end?X:Menu} label={end?'End voice conversation':'Open menu'} press={end||menu} badge={!end&&pending}/>
    <Wordmark/><Key icon={Adjust} label="Open settings" press={settings}/>
  </View>;
}
const Wave=memo(function Wave({meter}:{meter:Animated.Value}){
  const reduced=useReducedMotion();
  const bars=useMemo(()=>Array.from({length:17},(_,i)=>{
    const a=Math.sin(Math.PI*(i+1)/18);
    const height=5+24*a*(.24+.76*Math.abs(Math.sin(i*.86)));
    return {height,scale:meter.interpolate({inputRange:[0,.45,1],outputRange:[3/height,.4+.15*(i%3),1],extrapolate:'clamp'})};
  }),[meter]);
  return <View importantForAccessibility="no-hide-descendants" style={s.wave}>
    {bars.map(({height,scale},i)=><Animated.View key={i} style={{height,width:3,borderRadius:3,backgroundColor:'#DB5634',transform:[{scaleY:reduced===false?scale:.48}]}}/>)}
  </View>;
});
type Props={
  scene:Cue;expression?:Cue;label:string;write:()=>void;photo:()=>void;voice:()=>void;busy:boolean;
  session?:boolean;interruptible?:boolean;phrase?:string;meter?:Animated.Value;children?:React.ReactNode;hasCard?:boolean;
};
type DockProps=Pick<Props,'write'|'photo'|'voice'|'busy'|'meter'|'session'|'interruptible'>&{
  speaking:boolean;paused?:boolean;kind:'home'|'result'|'compact';draft?:boolean;
};
export function VoiceDock(p:DockProps){
  const {width}=useAssistantWindow();
  const insets=useSafeAreaInsets();
  const {dial,gap,content}=dockLayout(Math.min(480,width-insets.left-insets.right),p.kind);
  const ctrl=controlState(!!p.session,p.speaking,!!p.paused,p.busy,p.interruptible);
  return <View style={[s.dock,{width:content,gap}]}>
    <Key icon={Camera} label="Open camera" press={p.photo} disabled={p.busy}/>
    <View style={s.halo}>
      <Key main level={p.meter} diameter={dial} icon={ctrl.icon==='resume'?Mic:ctrl.icon==='stop'?Square:ctrl.icon==='pause'?Pause:AudioLines}
        label={ctrl.disabled?'Processing':ctrl.label} disabled={ctrl.disabled} press={p.voice}/>
    </View>
    <Key icon={Keyboard} label={p.session?'Switch to typing':'Type a message'} press={p.write} badge={p.draft}/>
  </View>;
}
export function IvoryStage(p:Props){
  const {width,height,fontScale}=useAssistantWindow();
  const insets=useSafeAreaInsets();
  const usableWidth=width-insets.left-insets.right;
  const {size,short,rail,tiny,measures}=stageSize(usableWidth,height,fontScale,!!p.session,!!p.hasCard);
  const [viewport,setViewport]=useState<number>();
  const dockHeight=measures.dial+(tiny?12:short?18:24);
  const bottom=Math.max(5,height-measures.voiceY-insets.bottom-dockHeight/2);
  // Keep the Home footprint for a plain live phrase. Expanded controls scroll.
  const live=!!p.session&&!p.hasCard&&!tiny&&fontScale<=1.35;
  const captionRows=p.scene==='Speaking'||p.scene==='Listening'&&!!p.phrase?2:1;
  const centered=!p.session||live;
  const home=!p.session&&!p.hasCard;
  const anchor=home||live;
  const headerBottom=headerLayout(usableWidth,height,insets.top).bottom;
  const {top,frame,side}=home&&viewport
    ?homeFrame(size,measures.center,headerBottom,viewport)
    :{top:heroOffset(measures.center,headerBottom,size,viewport??height),frame:size,side:size};
  const character=<View style={[s.hero,{height:frame}]}>
    <Character size={side} scene={p.expression??p.scene} tappable={!p.session}/></View>;
  const status=<View style={s.status}>
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.label}>{p.label}</Text>
    {live&&p.meter?<Wave meter={p.meter}/>:<View style={[s.dot,p.scene!=='Ready'&&{backgroundColor:'#E45A35'}]}/>}
  </View>;
  return <View style={[s.root,{alignSelf:'center',width:rail}]}>
      <ScrollView keyboardShouldPersistTaps="handled" style={s.root}
        onLayout={event=>setViewport(event.nativeEvent.layout.height)}
        contentContainerStyle={[s.content,anchor?{paddingTop:top,paddingBottom:0}:centered&&{justifyContent:'space-around',paddingTop:short||p.hasCard?0:height*.041}]}>
        {character}
        {!centered&&status}
        {!live&&!!p.meter&&<Wave meter={p.meter}/>}
        {live?<View style={s.voiceTools}>{p.children}</View>:<>
          {!!p.phrase&&<Text style={ivoryStyle.copy} selectable accessibilityLiveRegion="polite">{p.phrase}</Text>}
          {p.children}
        </>}
      </ScrollView>
      <Arrival>
      {live?<View style={{height:Math.ceil((32+24*(captionRows-1))*fontScale),alignSelf:'stretch'}}>
        <View style={{position:'absolute',bottom:0,left:0,right:0,alignItems:'center'}}>
          {status}
          <Text accessibilityLiveRegion="polite" numberOfLines={captionRows} ellipsizeMode="head" style={s.phrase}>{p.phrase||' '}</Text>
        </View>
      </View>:!p.session&&status}
      <View style={{height:dockHeight,justifyContent:'center',marginBottom:bottom,marginTop:tiny?3:short?9:height*.028}}>
        <VoiceDock interruptible={p.interruptible} kind={p.session&&p.hasCard?'result':'home'} session={p.session} speaking={p.scene==='Speaking'} paused={p.scene==='Paused'}
          write={p.write} photo={p.photo} busy={p.busy} voice={p.voice} meter={p.meter}/>
      </View>
      </Arrival>
  </View>;
}
export const ivoryStyle=StyleSheet.create({
  copy:{fontSize:17,lineHeight:25,color:inkText,textAlign:'center',paddingHorizontal:22,maxWidth:580},
  link:{color:'#9E331B',fontSize:16,fontWeight:'600',paddingHorizontal:14,textAlign:'center'},
  linkBox:{minHeight:48,justifyContent:'center'},
  panel:{width:'94%',maxWidth:560,borderRadius:22,backgroundColor:'#F1E9DE',padding:14,gap:8,alignItems:'stretch'},
});
const s=StyleSheet.create({
  open:{flex:1,alignItems:'center',justifyContent:'center'},
  header:{width:'100%',maxWidth:560,alignSelf:'center',height:64,paddingHorizontal:12,alignItems:'center',justifyContent:'space-between',flexDirection:'row'},
  root:{flex:1},content:{alignItems:'center',flexGrow:1,gap:8,paddingBottom:6},
  hero:{alignItems:'center',justifyContent:'center',overflow:'hidden',alignSelf:'stretch'},
  status:{alignItems:'center',justifyContent:'center',flexDirection:'row',gap:10,paddingHorizontal:16},
  label:{fontSize:22,fontFamily:'ArmanJost',fontWeight:'400',letterSpacing:-.45,color:inkText,textAlign:'center',flexShrink:1},
  voiceTools:{position:'absolute',top:0,left:0,right:0,flexDirection:'row',alignItems:'center',justifyContent:'center',flexWrap:'wrap'},
  phrase:{paddingHorizontal:18,color:'#68574B',fontSize:17,fontFamily:'ArmanJost',textAlign:'center'},
  dot:{width:11,height:11,borderRadius:6,backgroundColor:'#FFB694'},
  wave:{height:34,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:3},
  dock:{flexDirection:'row',justifyContent:'center',alignItems:'center',alignSelf:'center',backgroundColor:'#FFFEFA',borderWidth:1.5,borderColor:'#FFFFFF',borderRadius:60,elevation:13,shadowColor:'#79543C'},
  halo:{borderRadius:48,backgroundColor:'#FCE4D9',padding:7,marginHorizontal:-7},
  main:{backgroundColor:'#B9401E'},
  key:{justifyContent:'center',alignItems:'center'},down:{opacity:.72,transform:[{scale:.95}]},
  badge:{position:'absolute',right:7,top:7,width:9,height:9,borderRadius:5,backgroundColor:'#CA4223'}
});
