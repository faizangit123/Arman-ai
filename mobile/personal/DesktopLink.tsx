import {design} from './design';
import React, {useEffect, useState} from 'react';
import {Linking, NativeModules, Text, TextInput, View} from 'react-native';
import {Action as Button} from './AssistantUI';
import * as SecureStore from 'expo-secure-store';
import {desktopPair,storeDesktopPair} from './desktopPair';

type Job = {kind:'sms'|'dial'; destination:string; body:string};
async function request(path:string, body:object, token?:string) {
  if(token) {
    const pair=await desktopPair();
    if(pair?.token!==token)throw Error('Pairing changed. Reopen the desktop link.');
    const pin=pair.certificate;
    if(pin) return JSON.parse(await NativeModules.ArmanOnDevice.secureRequest('https://127.0.0.1:8766/'+path,pin,token,JSON.stringify(body)));
  }
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),7000);
  try {
    const response=await fetch('http://127.0.0.1:8765/'+path,{
      method:'POST',redirect:'error',signal:controller.signal,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
      body:JSON.stringify(body)
    });
    if(!response.ok) throw Error('Desktop returned '+response.status+'. Check pairing and USB connection.');
    return response.json();
  } finally {clearTimeout(timeout);}
}
export function DesktopLink({text}:{text:string}) {
  const [code,setCode]=useState('');
  const [token,setToken]=useState('');
  const [status,setStatus]=useState('');
  const [job,setJob]=useState<Job>();
  const [busy,setBusy]=useState(false);
  useEffect(()=>{desktopPair().then(value=>setToken(value?.token || '')).catch(()=>setStatus('Unable to read pairing.'));},[]);
  async function perform(fn:()=>Promise<string>) {
    setBusy(true);
    try {setStatus(await fn());} catch(e){setStatus(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }
  return <View style={{gap:10}}>
    <Text style={{color:design.color.text,fontFamily:design.type.family,fontSize:20}}>USB desktop link</Text>
    {!token ? <>
      <TextInput accessibilityLabel="Desktop pairing code" style={{backgroundColor:design.color.raised,minHeight:52,borderWidth:1,borderColor:design.color.line,color:design.color.text,fontFamily:design.type.family,padding:12}} placeholderTextColor={design.color.secondary} placeholder="Desktop pairing code" value={code} onChangeText={setCode}/>
      <Button title="Pair with desktop" disabled={busy || code.trim().length<10} onPress={()=>void perform(async()=>{
        const reply=await request('pair',{code:code.trim(),label:'Arman Android'});
        if(typeof reply.token!=='string' || !reply.token) throw Error('Desktop returned an invalid token.');
        if(reply.certificate!=null && (typeof reply.certificate!=='string' || !/^[A-Za-z0-9+/]+=*$/.test(reply.certificate)))throw Error('Desktop returned an invalid certificate.');
        await storeDesktopPair({token:reply.token,certificate:reply.certificate ?? null});setToken(reply.token);setCode('');return 'Paired.';
      })}/>
    </> : <>
      <Button title="Check laptop battery" disabled={busy} onPress={()=>void perform(async()=>{
        const result=await request('desktop-status',{action:'battery'},token);
        return result.state==='COMPLETED'?result.message:'Desktop task '+result.state+'. Check the desktop workspace.';
      })}/>
      <Button title="Send text to desktop notes" disabled={!text.trim() || busy} onPress={()=>void perform(async()=>{
        const reply=await request('share',{text},token);
        if(!reply.saved) throw Error('Desktop did not confirm the note.');
        return 'Saved in desktop Phone notes.';
      })}/>
      <Button title="Check desktop phone requests" disabled={busy || !!job} onPress={()=>void perform(async()=>{
        const {job:next}=await request('poll',{battery:-1},token);
        if(!next) return 'No waiting request.';
        if(!['dial','sms'].includes(next.kind) || !/^\+[1-9]\d{6,14}$/.test(next.destination)) throw Error('Invalid desktop request.');
        setJob(next);return next.kind+' · '+next.destination+' '+next.body;
      })}/>
      {job && <Button title={job.kind==='dial'?'Open dialer':'Review SMS draft'} onPress={()=>void perform(async()=>{
        await Linking.openURL(job.kind==='dial'?'tel:'+job.destination:'sms:'+job.destination+'?body='+encodeURIComponent(job.body));setJob(undefined);return 'Opened the phone application.';
      })}/>}
      <Button title="Forget pairing" disabled={busy} onPress={()=>void perform(async()=>{
        await storeDesktopPair(null);
        if(await SecureStore.getItemAsync('inference.mode')==='desktop')await SecureStore.deleteItemAsync('inference.mode');
        setToken('');setJob(undefined);return 'Pairing removed from this phone.';
      })}/>
    </>}
    {!!status && <Text accessibilityLiveRegion="polite" style={{color:design.color.secondary,fontFamily:design.type.family}}>{status}</Text>}
  </View>;
}
