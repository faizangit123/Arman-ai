import React,{useEffect,useRef,useState} from 'react';
import {AppState,NativeModules,Text,View} from 'react-native';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {accountKey,checkSentFolder,connectMailbox,disconnectMailbox,mailboxes,outlookConfigured,selectMailbox} from './mailbox';
import {cancelMailJob,mailAlertsEnabled,mailJobs,retryReplyCheck,setMailAlerts} from './mailJobs';

import {PhoneAccessNeeded} from './phoneAccess';

export function MailConnections({onAccessNeeded}:{onAccessNeeded:(error:PhoneAccessNeeded)=>void}){
  const [tasks,setTasks]=useState<Awaited<ReturnType<typeof mailJobs>>>([]);
  const [receipts,setReceipts]=useState<Record<number,string>>({});
  const [alerts,setAlerts]=useState(false);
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
  async function refreshTasks(){
    const [saved,enabled]=await Promise.all([mailJobs(),mailAlertsEnabled()]);
    if(alive.current){setTasks(saved);setAlerts(enabled);}
  }
  useEffect(()=>{
    const refresh=()=>void refreshTasks().catch(()=>{if(alive.current)setError('Could not read mail tasks.');});
    refresh();const sub=AppState.addEventListener('change',state=>{if(state==='active')refresh();});
    return ()=>sub.remove();
  },[]);
  async function taskAction(action:()=>Promise<unknown>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{await action();await refreshTasks();}
    catch(e){if(alive.current){if(e instanceof PhoneAccessNeeded)onAccessNeeded(e);else setError(e instanceof Error?e.message:'Could not update the mail task.');}}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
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
    <Text accessibilityRole="header" style={d.label}>Scheduled mail and reply checks</Text>
    <Action disabled={busy} title={'Mail task alerts · '+(alerts?'On':'Off')} onPress={()=>void taskAction(()=>setMailAlerts(!alerts))}/>
    <Action disabled={busy} title="Refresh mail tasks" onPress={()=>void taskAction(refreshTasks)}/>
    {!tasks.length && <Text style={d.muted}>No scheduled mail or reply checks.</Text>}
    {tasks.map(j=><View key={j.id} style={{gap:4}}>
      <Text selectable style={d.label}>{j.review.subject} · {j.state}</Text>
      <Text selectable style={d.muted}>{j.kind==='send'?'Send':'Check for reply'} · {j.review.fromAddress} · {new Date(j.nextCheck ?? j.due).toLocaleString()}</Text>
      {!!j.detail && <Text selectable style={d.muted}>{j.detail}</Text>}
      {j.state==='check Sent' && <><Action title={'Check Sent for '+j.review.subject} disabled={busy} onPress={()=>void taskAction(async()=>{
        const receipt=await checkSentFolder(j.review);setReceipts(previous=>({...previous,[j.id]:receipt}));
      })}/>{!!receipts[j.id]&&<Text selectable accessibilityLiveRegion="polite" style={d.muted}>{receipts[j.id]}</Text>}</>}
      {j.state==='waiting' && <Action title={'Cancel mail task '+j.id} disabled={busy} onPress={()=>void taskAction(()=>cancelMailJob(j,()=>alive.current))}/>}
      {j.kind==='follow' && j.state==='needs attention' && <Action title={'Retry reply check '+j.id} disabled={busy} onPress={()=>void taskAction(()=>retryReplyCheck(j,()=>alive.current))}/>}
    </View>)}
  </View>;
}
