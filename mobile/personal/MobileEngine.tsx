import {design} from './design';
import React,{useEffect,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {Action} from './AssistantUI';
import {automaticMode,freeMode,keySlot,validProviderKey} from './intelligence/freeOnline';
import {lastRoute,revokeOnline} from './intelligence/androidOnline';
import {endOnlineSession} from './onlineSession';
import {desktopPair} from './desktopPair';
import {PhoneModelPanel} from './PhoneModelPanel';

export function MobileEngine(){
  const [mode,setMode]=useState('phone'),[url,setUrl]=useState(''),[token,setToken]=useState(''),[message,setMessage]=useState('');
  const [connected,setConnected]=useState(false),[paired,setPaired]=useState(false),[loaded,setLoaded]=useState(false);
  const [access,setAccess]=useState(''),[configure,setConfigure]=useState(false);
  const [hasKey,setHasKey]=useState(false);
  const status=lastRoute();
  const [busy,setBusy]=useState(false),[setup,setSetup]=useState(false);
  useEffect(()=>{
    let active=true;
    void Promise.all([SecureStore.getItemAsync('inference.mode'),SecureStore.getItemAsync('relay.connection'),desktopPair(),SecureStore.getItemAsync(keySlot)])
      .then(([value,relay,desktop,key])=>{if(active){setHasKey(!!key&&validProviderKey(key));setMode(value===automaticMode||value===freeMode||value==='desktop'||value==='online'?value:'phone');setConnected(Boolean(relay));setPaired(Boolean(desktop?.certificate));setLoaded(true);}})
      .catch(()=>{if(active)setMessage('Could not read AI connection preferences.');});
    return ()=>{active=false;};
  },[]);
  async function select(value:string){
    setBusy(true);
    revokeOnline();
    try{
      if(value===freeMode||value===automaticMode){
        const key=access.trim()||await SecureStore.getItemAsync(keySlot);
        if(!key||!validProviderKey(key))throw Error('Enter a valid OpenRouter API key.');
        await SecureStore.setItemAsync(keySlot,key);
        if(await SecureStore.getItemAsync(keySlot)!==key)throw Error('Could not verify the saved key.');
        setHasKey(true);
      }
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
      setAccess('');setConfigure(false);setMode(value);setToken('');setSetup(false);setMessage('');
    }catch(error){setMessage(error instanceof Error?error.message:'Could not save preferences.');}
    finally{setBusy(false);}
  }
  const input={backgroundColor:design.color.raised,minHeight:52,borderWidth:1,borderColor:design.color.line,color:design.color.text,fontFamily:design.type.family,padding:12,borderRadius:10};
  const choice=(value:string,label:string)=>label+(loaded&&mode===value?' · Selected':'');
  return <View style={{gap:12}}><Text style={{color:design.color.text,fontFamily:design.type.family}}>{!loaded?'Reading connection preferences…':mode===automaticMode?'Automatic · Free online AI for public turns and local AI for private or offline work.':mode===freeMode?'Online first for approved public turns. Private work stays on your phone.':mode==='desktop'?'Ollama needs the paired computer online over USB.':mode==='phone'||!connected?'Chat uses the model on this phone.':'Chat tries your private online service first. Offline actions remain available.'}</Text>
    <Text style={{color:design.color.secondary,fontFamily:design.type.family}}>Public conversation, reasoning and planning can use a free model. You choose what to share. Tools, permissions and memory stay on this phone.</Text>
    <Action title={choice(automaticMode,'Automatic · Free online AI')} disabled={busy||!loaded} onPress={()=>setConfigure(!configure)}/>
    {mode===freeMode&&<Text style={{color:design.color.secondary}}>Review each turn · Selected</Text>}
    {(mode===freeMode||mode===automaticMode)&&status&&<Text accessibilityLiveRegion="polite" style={{color:design.color.secondary}}>Last online request · {({
      cost:'Free access unverified · Using phone',quota:'Rate limited · Using phone',offline:'Offline · Using phone',
      credentials:'Check your key · Using phone',unavailable:'Service unavailable · Using phone',
      declined:'Kept on phone',rejected:'Reply unverified · Using phone',online:'Received',received:'Checking reply',
      consent:'Awaiting permission',sending:'Request in progress',cancelled:'Cancelled',local:'On phone'
    })[status.state]}{status.model?' · '+status.model:''}
      {status.elapsed!==undefined?' · '+status.elapsed+' ms':''}
      {status.usage?.cost===0?' · $0':''}
      {status.usage?.input!==undefined&&status.usage.output!==undefined?' · '+status.usage.input+' in / '+status.usage.output+' out tokens':''}</Text>}
    {configure&&<>
      <Text style={{color:design.color.secondary}}>Requires a free-tier OpenRouter account. Your key is stored securely on this phone. Arman checks account eligibility with OpenRouter before sharing text. Automatic sends eligible public typed or spoken text and language instructions to OpenRouter and a free provider it selects. It does this for each eligible turn until you change modes. No microphone audio, saved memories, files or tool results. Safety logs may be retained. Choose review for each turn if you prefer to check the text first. If the free route is unavailable, Arman uses the phone. No paid fallback.</Text>
      <TextInput style={input} accessibilityLabel="OpenRouter API key" placeholderTextColor={design.color.secondary}
        placeholder={hasKey?'Saved key · enter to replace':'OpenRouter API key'} secureTextEntry autoComplete="off" autoCorrect={false} autoCapitalize="none" maxLength={240} value={access} onChangeText={setAccess}/>
      <Action title="Allow public turns automatically" disabled={busy||(!hasKey&&!access.trim())} onPress={()=>void select(automaticMode)}/>
      <Action title={choice(freeMode,'Review each turn')} disabled={busy||(!hasKey&&!access.trim())} onPress={()=>void select(freeMode)}/>
    </>}
    {hasKey&&<Action title="Remove OpenRouter key" disabled={busy} onPress={()=>void (async()=>{
      revokeOnline();setBusy(true);setAccess('');
      try{
        if(mode===freeMode||mode===automaticMode){await SecureStore.setItemAsync('inference.mode','phone');setMode('phone');}
        await SecureStore.deleteItemAsync(keySlot);setHasKey(false);setConfigure(false);setMessage('Key removed.');
      }catch{setMessage('Removal incomplete. Check the saved settings.');}finally{setBusy(false);}
    })()}/>}
    <Action title={choice('phone','On this phone')} disabled={busy} onPress={()=>void select('phone')}/>
    <PhoneModelPanel/>
    <Action title={choice('desktop','Paired computer')} disabled={busy} onPress={()=>void select('desktop')}/>
    <Text style={{color:design.color.secondary,fontFamily:design.type.family}}>{paired?'A pairing certificate is saved. Desktop requests check the connection when used.':'Pair your computer in Desktop link to use Ollama.'}</Text>
    {connected&&<Action title={choice('online','Private online service')} disabled={busy} onPress={()=>{revokeOnline();setBusy(true);void SecureStore.setItemAsync('inference.mode','online').then(()=>{endOnlineSession();setMode('online');setMessage('');}).catch(()=>setMessage('Could not select the saved service.')).finally(()=>setBusy(false));}}/>}
    <Action title="Connect private online service" disabled={busy} onPress={()=>setSetup(!setup)}/>
    {connected && <Action title="Disconnect private online service" disabled={busy} onPress={()=>void (async()=>{
      revokeOnline();setBusy(true);try{await SecureStore.setItemAsync('inference.mode','phone');setMode('phone');endOnlineSession();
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
