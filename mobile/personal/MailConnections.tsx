import React,{useEffect,useRef,useState} from 'react';
import {NativeModules,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {accountKey,connectMailbox,disconnectMailbox,mailboxes,outlookConfigured,selectMailbox} from './mailbox';

export function MailConnections(){
  const [check,setCheck]=useState('');
  useEffect(()=>{
    let mounted=true;
    void NativeModules.ArmanMailWork.lastCheck().then((stamp:number)=>{
      if(mounted && stamp)setCheck('Background mail check passed at '+new Date(stamp).toLocaleString()+'.');
    }).catch(()=>{});
    return ()=>{mounted=false;};
  },[]);
  const [state,setState]=useState<Awaited<ReturnType<typeof mailboxes>>>({accounts:[],selected:null});
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;void mailboxes().then(value=>{if(alive.current)setState(value);}).catch(()=>{if(alive.current)setError('Could not load saved accounts.');});return ()=>{alive.current=false;};},[]);
  async function update(action:()=>ReturnType<typeof mailboxes>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{const result=await action();if(alive.current)setState(result);}
    catch(e){if(alive.current)setError(e instanceof Error?e.message:'Mailbox connection failed.');}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  return <View style={{gap:8}}>
    <Text accessibilityRole="header" style={d.label}>Email accounts</Text>
    <Text style={d.muted}>Choose the mailbox Arman should read and send from. You review each outgoing message.</Text>
    {state.accounts.map(a=><View key={accountKey(a)} style={{gap:4}}>
      <Action disabled={busy || state.selected===accountKey(a)} title={(state.selected===accountKey(a)?'Selected · ':'Use ')+a.address} onPress={()=>void update(()=>selectMailbox(accountKey(a)))}/>
      <Action disabled={busy} title={'Disconnect '+a.address} onPress={()=>void update(()=>disconnectMailbox(accountKey(a)))}/>
    </View>)}
    <Action disabled={busy} title="Connect Gmail" onPress={()=>void update(()=>connectMailbox('google'))}/>
    {outlookConfigured?<Action disabled={busy} title="Connect Outlook" onPress={()=>void update(()=>connectMailbox('outlook'))}/>:
      <Text style={d.muted}>Outlook sign-in requires a registered mobile client in this build.</Text>}
    {state.selected && <Action disabled={busy} title="Use email app for new drafts" onPress={()=>void update(()=>selectMailbox(null))}/>}
    {!!error && <Text accessibilityLiveRegion="polite" style={d.muted}>{error}</Text>}
    <Action title="Check background mail scheduling" onPress={()=>void NativeModules.ArmanMailWork.checkWorker().then(()=>{
      setCheck('Check scheduled. Close Arman, then return to Connections to see when Android ran it.');
    }).catch(()=>setCheck('Android declined the background check.'))}/>
    {!!check && <Text accessibilityLiveRegion="polite" style={d.muted}>{check}</Text>}
  </View>;
}
