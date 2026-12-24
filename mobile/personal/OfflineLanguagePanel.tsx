import React,{useEffect,useRef,useState} from 'react';
import {AppState,DeviceEventEmitter,Linking,NativeModules,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {modelMessage,queryModel,voiceInventory,type OfflineVoiceState,type ModelState} from './offlineLanguage';

export function OfflineLanguagePanel({tag,invalidate}:{tag:string;invalidate:()=>void}){
  const [state,setState]=useState<ModelState>('unknown');
  const [pending,setPending]=useState('');
  const active=useRef(false);
  const generation=useRef(0);
  const progress=useRef<{remove:()=>void}|null>(null);

  async function refresh(download:boolean){
    if(active.current)return;
    active.current=true;
    const id=++generation.current;
    setPending(download?'Requesting '+tag+' from Android…':'Checking offline recognition…');
    if(download){
      progress.current=DeviceEventEmitter.addListener('ArmanModelProgress',(percent:number)=>{
        if(id===generation.current)setPending('Downloading '+tag+' · '+percent+'%');
      });
    }
    try{
      const result=await queryModel(tag,download,(language,install)=>
        NativeModules.ArmanSpeech.offlineLanguage(language,install));
      if(id===generation.current){invalidate();setState(result);}
    }catch{
      if(id===generation.current)setState('failed');
    }finally{
      if(id===generation.current){
        progress.current?.remove();progress.current=null;
        active.current=false;setPending('');
      }
    }
  }

  useEffect(()=>{
    void refresh(false);
    return ()=>{generation.current++;active.current=false;progress.current?.remove();};
  },[tag]);

  const offer=['available','failed','unknown'].includes(state);
  return <View style={{gap:8}}>
    <Text accessibilityLiveRegion="polite" style={d.muted}>{pending||modelMessage(state,tag)}</Text>
    {!pending&&offer&&<Action title={'Download offline recognition · '+tag}
      detail="Android manages the download. Data and storage are required." onPress={()=>void refresh(true)}/>}
    {!pending&&state!=='unavailable'&&<Action title="Check offline recognition" onPress={()=>void refresh(false)}/>}
    <OfflineVoicePanel key={tag} tag={tag}/>
  </View>;
}

export function OfflineVoicePanel({tag}:{tag:string}){
  const [status,setStatus]=useState<OfflineVoiceState>();
  const [checking,setChecking]=useState(false);
  const [settingsError,setSettingsError]=useState(false);
  const returned=useRef(false);
  const probe=React.useMemo(()=>voiceInventory(
    (code,refresh)=>NativeModules.ArmanSpeech.offlineVoiceStatus(code,refresh),
    state=>{setChecking(false);setStatus(state);}
  ),[tag]);
  const check=React.useCallback((refresh=false)=>{
    if(AppState.currentState!=='active')return;
    setChecking(true);
    void probe.check(tag,refresh);
  },[tag,probe]);
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{
      if(state!=='active'){
        probe.clear();setChecking(false);setStatus(undefined);
      }else if(returned.current){
        returned.current=false;
        check(true);
      }
    });
    return ()=>{probe.clear();sub.remove();};
  },[check,probe]);
  const settings=async()=>{
    returned.current=true;setSettingsError(false);
    try{await Linking.sendIntent('com.android.settings.TTS_SETTINGS');}
    catch{if(returned.current){returned.current=false;setSettingsError(true);}}
  };
  const copy:Record<OfflineVoiceState,string>={
    installed:'Android lists an offline voice for '+tag+'.',
    regional:'An offline voice is available in another regional variety of this language.',
    missing:'No matching offline voice listed. Install a voice in Android text-to-speech settings.',
    busy:'Speech is in use. Check again after playback.',
    unknown:'Android could not verify the installed voices.',
  };
  return <View style={{gap:8}}>
    <Text accessibilityLiveRegion="polite" style={d.muted}>
      {checking?'Checking offline voices…':status?copy[status]:'Speech output · '+tag}
    </Text>
    {!checking&&<Action title="Check offline voice" detail="Checks the installed voices without playing audio." onPress={()=>check()}/>}
    <Action title="Open speech settings" onPress={()=>void settings()}/>
    {settingsError&&<Text style={d.muted}>Open Android Settings and search for text-to-speech output.</Text>}
  </View>;
}
