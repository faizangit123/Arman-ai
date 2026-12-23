import {design} from './design';
import React,{useEffect,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {Action} from './AssistantUI';
import {endOnlineSession} from './onlineSession';
import {desktopPair} from './desktopPair';
import {PhoneModelPanel} from './PhoneModelPanel';

export function MobileEngine(){
  const [mode,setMode]=useState('phone'),[url,setUrl]=useState(''),[token,setToken]=useState(''),[message,setMessage]=useState('');
  const [connected,setConnected]=useState(false),[paired,setPaired]=useState(false),[loaded,setLoaded]=useState(false);
  const [busy,setBusy]=useState(false),[setup,setSetup]=useState(false);
  useEffect(()=>{
    let active=true;
    void Promise.all([SecureStore.getItemAsync('inference.mode'),SecureStore.getItemAsync('relay.connection'),desktopPair()])
      .then(([value,relay,desktop])=>{if(active){setMode(value==='desktop'||value==='online'?value:'phone');setConnected(Boolean(relay));setPaired(Boolean(desktop?.certificate));setLoaded(true);}})
      .catch(()=>{if(active)setMessage('Could not read AI connection preferences.');});
    return ()=>{active=false;};
  },[]);
  async function select(value:string){
    setBusy(true);
    try{
      if(value==='desktop' && !(await desktopPair())?.certificate)throw Error('Use Link a desktop to pair with an updated Windows installation.');
      if(value==='online'){
        const address=new URL(url.trim());
        if(address.protocol!=='https:' || address.username || address.password || address.search || address.hash || token.trim().length<32)
          throw Error('Enter the HTTPS chat address and a current access pass from your private service.');
        await SecureStore.setItemAsync('relay.connection',JSON.stringify({url:address.toString(),token:token.trim(),followups:true}));
        setConnected(true);
      }
      await SecureStore.setItemAsync('inference.mode',value);
      endOnlineSession();
      setMode(value);setToken('');setSetup(false);setMessage('');
    }catch(error){setMessage(error instanceof Error?error.message:'Could not save preferences.');}
    finally{setBusy(false);}
  }
  const input={backgroundColor:design.color.raised,minHeight:52,borderWidth:1,borderColor:design.color.line,color:design.color.text,fontFamily:design.type.family,padding:12,borderRadius:10};
  const choice=(value:string,label:string)=>label+(loaded&&mode===value?' · Selected':'');
  return <View style={{gap:12}}><Text style={{color:design.color.text,fontFamily:design.type.family}}>{!loaded?'Reading connection preferences…':mode==='desktop'?'Ollama needs the paired computer online over USB.':mode==='phone'||!connected?'Chat uses the model on this phone.':'Chat tries your private online service first. Offline actions remain available.'}</Text>
    <Text style={{color:design.color.secondary,fontFamily:design.type.family}}>Planning and personal tools run here. Public searches use this phone’s internet. Only select an optional chat service if you want it to receive chat requests.</Text>
    <Action title={choice('phone','On this phone')} disabled={busy} onPress={()=>void select('phone')}/>
    <PhoneModelPanel/>
    <Action title={choice('desktop','Paired computer')} disabled={busy} onPress={()=>void select('desktop')}/>
    <Text style={{color:design.color.secondary,fontFamily:design.type.family}}>{paired?'A pairing certificate is saved. Desktop requests check the connection when used.':'Pair your computer in Desktop link to use Ollama.'}</Text>
    {connected&&<Action title={choice('online','Private online service')} disabled={busy} onPress={()=>{setBusy(true);void SecureStore.setItemAsync('inference.mode','online').then(()=>{endOnlineSession();setMode('online');setMessage('');}).catch(()=>setMessage('Could not select the saved service.')).finally(()=>setBusy(false));}}/>}
    <Action title="Connect private online service" disabled={busy} onPress={()=>setSetup(!setup)}/>
    {connected && <Action title="Disconnect private online service" disabled={busy} onPress={()=>void (async()=>{
      setBusy(true);try{await SecureStore.setItemAsync('inference.mode','phone');setMode('phone');endOnlineSession();
        for(const key of ['relay.connection','relay.url','relay.token'])await SecureStore.deleteItemAsync(key);
        setConnected(false);setToken('');setMessage('Online access removed from this phone.');
      }catch{setMessage('Could not finish disconnecting. Please retry.');}finally{setBusy(false);}
    })()}/>}
    {setup&&<><Text style={{color:design.color.secondary,fontFamily:design.type.family}}>Sends your current message and up to three recent exchanges from this online session to your private service and its provider. Switching modes clears that context. Requires an HTTPS service and an expiring access pass.</Text>
    <TextInput style={input} accessibilityLabel="HTTPS chat address" placeholderTextColor={design.color.secondary} placeholder="HTTPS chat address" autoCapitalize="none" value={url} onChangeText={setUrl}/>
    <TextInput style={input} accessibilityLabel="Temporary access pass" placeholderTextColor={design.color.secondary} placeholder="Temporary access pass" secureTextEntry autoCapitalize="none" value={token} onChangeText={setToken}/>
    <Action title="Allow online chat" disabled={busy} onPress={()=>void select('online')}/></>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={{color:design.color.secondary,fontFamily:design.type.family}}>{message}</Text>}</View>;
}
