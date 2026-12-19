import React,{useEffect,useRef,useState} from 'react';
import {DeviceEventEmitter,NativeModules,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {modelMessage,queryModel,type ModelState} from './offlineLanguage';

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
    {!pending&&offer&&<Action title={'Download offline speech · '+tag}
      detail="Android manages the download. Data and storage are required." onPress={()=>void refresh(true)}/>}
    {!pending&&state!=='unavailable'&&<Action title="Check offline speech" onPress={()=>void refresh(false)}/>}
  </View>;
}
