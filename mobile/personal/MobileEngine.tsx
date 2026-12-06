import React,{useEffect,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {Action} from './AssistantUI';
import {endOnlineSession} from './onlineSession';
import {desktopPair} from './desktopPair';

export function MobileEngine(){
  const [mode,setMode]=useState('auto'),[url,setUrl]=useState(''),[token,setToken]=useState(''),[message,setMessage]=useState('');
  const [connected,setConnected]=useState(false);
  const [busy,setBusy]=useState(false),[setup,setSetup]=useState(false);
  useEffect(()=>{Promise.all([SecureStore.getItemAsync('inference.mode'),SecureStore.getItemAsync('relay.connection')]).then(([value,relay])=>{setMode(value||'auto');setConnected(Boolean(relay));}).catch(()=>setMessage('Could not read preferences.'));},[]);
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
  const input={backgroundColor:'#23222e',color:'white',padding:12,borderRadius:10};
  return <View style={{gap:12}}><Text style={{color:'white'}}>Chat and voice use {mode==='phone' || (mode==='auto' && !connected)?'SmolLM2 on this phone':mode==='desktop'?'Ollama on your paired PC':'your private online service, with offline fallback'}.</Text>
    <Action title="Prefer online when connected" disabled={busy} onPress={()=>void select('auto')}/>
    <Action title="Use this phone offline" disabled={busy} onPress={()=>void select('phone')}/>
    <Action title="Use paired desktop Ollama" disabled={busy} onPress={()=>void select('desktop')}/>
    <Action title="Connect private online service" disabled={busy} onPress={()=>setSetup(!setup)}/>
    {connected && <Action title="Disconnect private online service" disabled={busy} onPress={()=>void (async()=>{
      setBusy(true);try{await SecureStore.setItemAsync('inference.mode','phone');setMode('phone');endOnlineSession();
        for(const key of ['relay.connection','relay.url','relay.token'])await SecureStore.deleteItemAsync(key);
        setConnected(false);setToken('');setMessage('Online access removed from this phone.');
      }catch{setMessage('Could not finish disconnecting. Please retry.');}finally{setBusy(false);}
    })()}/>}
    {setup&&<><Text style={{color:'#ddd'}}>Sends your current message and up to three recent exchanges from this online session to your private service and its provider. Switching modes clears that context. Requires an HTTPS service and an expiring access pass.</Text>
    <TextInput style={input} accessibilityLabel="HTTPS chat address" placeholderTextColor="#bbb" placeholder="HTTPS chat address" autoCapitalize="none" value={url} onChangeText={setUrl}/>
    <TextInput style={input} accessibilityLabel="Temporary access pass" placeholderTextColor="#bbb" placeholder="Temporary access pass" secureTextEntry autoCapitalize="none" value={token} onChangeText={setToken}/>
    <Action title="Allow online chat" disabled={busy} onPress={()=>void select('online')}/></>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={{color:'#ddd'}}>{message}</Text>}</View>;
}
