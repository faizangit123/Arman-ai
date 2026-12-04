import React, {useEffect, useRef, useState} from 'react';
import {Alert, AppState, Button, Linking, Modal, ScrollView, StyleSheet, Text, TextInput, View, StatusBar} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Speech from 'expo-speech';
import * as Notifications from 'expo-notifications';
import * as Contacts from 'expo-contacts';
import * as Picker from 'expo-document-picker';
import * as Camera from 'expo-image-picker';
import {File} from 'expo-file-system';
import {DesktopLink} from './DesktopLink';
import {reminderTime} from './reminderTime';
import {addPrepFile, answerMeetingFollowUp, readMeetingBrief} from './meetingPrep';
import {followUpWindowMs, meetingFollowUp, voiceTurn, type VoiceMode} from './voiceTurns';
import {checkScam, scamRequest} from './scam';
import {ExpoSpeechRecognitionModule, useSpeechRecognitionEvent} from 'expo-speech-recognition';
import {conversation, introduction, Message, messages, openDatabase, recall, remember, remind} from './assistant';

Notifications.setNotificationHandler({handleNotification:async()=>({
  shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false
})});

export default function App() {
  const [chat,setChat]=useState<Message[]>([]);
  const [input,setInput]=useState('');
  const [key,setKey]=useState('');
  const [settings,setSettings]=useState(false);
  const [brief,setBrief]=useState('');
  const meetingId=useRef<string | null>(null);
  useEffect(()=>{
    let mounted=true;
    async function open(url: string | null) {
      const match = /^arman:\/\/meeting\/([0-9a-f-]{36})$/.exec(url ?? '');
      if (!match) return;
      try {
        const result=await readMeetingBrief(match[1]);
        if(mounted) {meetingId.current=match[1];setBrief(result);}
      } catch { if(mounted) setStatus('Could not open the saved meeting brief.'); }
    }
    const listener=Linking.addEventListener('url',e=>{void open(e.url);});
    void Linking.getInitialURL().then(open).catch(()=>{});
    return ()=>{mounted=false;listener.remove();};
  },[]);
  const [status,setStatus]=useState('');
  const [date,setDate]=useState('');
  const [checkingMessage,setCheckingMessage]=useState(false);
  const [scheduled,setScheduled]=useState<Notifications.NotificationRequest[]>([]);
  const [toolsOpen,showTools]=useState(false);
  const [desktopOpen,showDesktop]=useState(false);
  const [number,setNumber]=useState('');
  const [busy,setBusy]=useState(false);
  const [ready,setReady]=useState(false);
  const lock=useRef(false);
  const [listening,setListening]=useState(false);
  const [voiceMode,setVoiceMode]=useState<VoiceMode>('off');
  const mode=useRef<VoiceMode>('off');
  const accepted=useRef(false);
  const starting=useRef(false);
  const permissionOpen=useRef(false);
  const localSpeech=useRef(false);
  const restart=useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const deadline=useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function changeMode(value: VoiceMode) {
    mode.current=value; setVoiceMode(value);
  }
  function endSession() {
    changeMode('off');clearTimeout(restart.current);clearTimeout(deadline.current);
    setListening(false);
    ExpoSpeechRecognitionModule.abort();
    void Speech.stop();
  }
  function startRecognition() {
    accepted.current=false;
    ExpoSpeechRecognitionModule.start({lang:'en-US',continuous:false,interimResults:false,contextualStrings:['Hey Arman'],requiresOnDeviceRecognition:localSpeech.current});
  }
  function allowFollowUp() {
    clearTimeout(deadline.current);
    if(mode.current==='talk') deadline.current=setTimeout(endSession, followUpWindowMs);
  }
  function resumeSession() {
    clearTimeout(restart.current);
    if(mode.current==='off' || lock.current) return;
    restart.current=setTimeout(()=>{
      if(mode.current!=='off' && !lock.current && AppState.currentState==='active'){
        try{startRecognition();}
        catch(e){endSession();setStatus(String(e));}
      }
    },350);
  }
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{
      if(state!=='active' && mode.current!=='off' && !(permissionOpen.current && lock.current)) endSession();
    });
    return ()=>{sub.remove();mode.current='off';clearTimeout(deadline.current);clearTimeout(restart.current);ExpoSpeechRecognitionModule.abort();};
  },[]);
  useSpeechRecognitionEvent('start',()=>setListening(mode.current!=='off'));
  useSpeechRecognitionEvent('end',()=>{setListening(false);resumeSession();});
  useSpeechRecognitionEvent('error',e=>{
    setListening(false);
    if(mode.current==='off' || lock.current || e.error==='aborted' || ['no-speech','no-match','speech-timeout'].includes(e.error)) return;
    endSession();
    setStatus(e.message);
  });
  useSpeechRecognitionEvent('result',e=>{
    const phrase=e.results[0]?.transcript?.trim();
    if(!phrase || !e.isFinal || accepted.current || lock.current) return;
    const turn=voiceTurn(mode.current,phrase);
    if(!turn) return;
    accepted.current=true;
    if(turn.kind==='end'){endSession();setStatus('Voice conversation ended.');return;}
    changeMode('talk');
    if(turn.kind==='wake'){void run(async()=>'I’m listening.');return;}
    setInput(turn.text);
    void run(()=>send(turn.text));
  });
  function confirm(summary:string) {
    return new Promise<boolean>(resolve=>Alert.alert('Arman',summary,[
      {text:'Cancel',style:'cancel',onPress:()=>resolve(false)},
      {text:'Continue',onPress:()=>resolve(true)}
    ],{cancelable:true,onDismiss:()=>resolve(false)}));
  }
  async function listen(waitForWake=false) {
    if(mode.current!=='off'){endSession();return;}
    if(starting.current || !ready || busy) return;
    starting.current=true;
    try {
      await Speech.stop();
      if(!(await ExpoSpeechRecognitionModule.requestPermissionsAsync()).granted) throw Error('Microphone permission is required for voice input.');
      localSpeech.current=ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
      if(!localSpeech.current && !await confirm('Allow the Android speech service to process microphone audio during this foreground conversation?')) return;
      if(AppState.currentState!=='active') return;
      changeMode(waitForWake?'wake':'talk');
      startRecognition();allowFollowUp();
    } catch(e){endSession();setStatus(String(e));}
    finally {starting.current=false;}
  }
  useEffect(()=>{
    let active=true;
    (async()=>{
      const saved=await messages();
      if (!active) return;
      setChat(saved);
      if (!await SecureStore.getItemAsync('greeted') && active) {
        setStatus(introduction);
        Speech.speak(introduction,{onDone:()=>{void SecureStore.setItemAsync('greeted','yes').catch(()=>{});}});
      }
      if(active) setReady(true);
    })().catch(e=>{if(active)setStatus(String(e.message));});
    return ()=>{active=false;void Speech.stop();};
  },[]);

  async function run(action:()=>Promise<string>) {
    if(lock.current) return;
    const voiceRequest=mode.current!=='off';
    lock.current=true;
    clearTimeout(deadline.current);
    clearTimeout(restart.current);
    if(mode.current!=='off' && listening && !accepted.current) ExpoSpeechRecognitionModule.stop();
    setBusy(true);
    try {
      await Speech.stop();
      const result=await action();
      setStatus(result);
      if(mode.current!=='off' && AppState.currentState!=='active') endSession();
      if(mode.current!=='off') {
        await new Promise<void>(resolve=>Speech.speak(result,{onDone:resolve,onStopped:resolve,onError:()=>resolve()}));
      } else if(!voiceRequest && AppState.currentState==='active') Speech.speak(result);
    } catch(error) {setStatus(error instanceof Error ? error.message : 'Could not complete this request.');}
    finally {lock.current=false;setBusy(false);allowFollowUp();resumeSession();}
  }
  async function send(question=input.trim(),image?:string) {
    if (!image) {
      const pasted = checkingMessage ? question : scamRequest(question);
      if (pasted !== undefined) {
        setCheckingMessage(!pasted);
        setInput('');
        return checkScam(pasted);
      }
    }
    const followUp=!image && meetingId.current && meetingFollowUp(question);
    if(followUp && meetingId.current) {
      setInput('');
      return answerMeetingFollowUp(meetingId.current,followUp);
    }
    meetingId.current=null;
    const answer=await conversation(question,chat,confirm,image,id=>{meetingId.current=id;},open=>{permissionOpen.current=open;});
    if(!image && /^(?:read my notes[.!?]?$|remember )/i.test(question)) {
      setInput('');
      return answer;
    }
    const db=await openDatabase();
    await db.withExclusiveTransactionAsync(async tx=>{
      await tx.runAsync('INSERT INTO chat(role,body) VALUES (?,?),(?,?)','user',question,'model',answer);
    });
    setChat(await messages());
    setInput('');
    return answer;
  }
  const disabled=!ready || busy || !input.trim();
  return <ScrollView style={s.screen} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
    <Modal visible={!!brief} animationType="slide" onRequestClose={()=>setBrief('')}>
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
        <Text style={s.heading}>Meeting brief</Text>
        <Text selectable style={s.message}>{brief}</Text>
        <Button title="Close brief" onPress={()=>setBrief('')}/>
      </ScrollView>
    </Modal>
    <Text style={s.title}>Arman</Text>
    <Text accessibilityLiveRegion="polite" selectable style={s.status}>{status || 'How can I help you today?'}</Text>
    <Button title="Stop speaking" onPress={()=>void Speech.stop()}/>
    {chat.slice(-8).map((m,i)=><Text key={i} selectable style={s.message}>{m.role==='user'?'You':'Arman'} · {m.body}</Text>)}
    <TextInput accessibilityLabel="Message or note" placeholder="Message or note" placeholderTextColor="#999" multiline maxLength={4000} value={input} onChangeText={setInput} style={s.input}/>
    {checkingMessage && <Button title="Cancel message check" onPress={()=>{setCheckingMessage(false);setStatus('Message check cancelled.');}}/>}
    <Button title={busy?'Working…':checkingMessage?'Check pasted message':'Ask Arman'} disabled={disabled} onPress={()=>void run(()=>send())}/>
    <Button title={voiceMode==='off'?'Speak to Arman':'End voice conversation'} disabled={!ready || (voiceMode==='off' && busy)} onPress={()=>void listen()}/>
    {voiceMode==='off' ? <Button title="Listen for “Hey Arman”" disabled={!ready || busy} onPress={()=>void listen(true)}/>
      : <Text style={s.message}>{voiceMode==='wake'?'Waiting for “Hey Arman”':listening?'Listening · follow-ups are open':'Voice conversation active'}</Text>}
    <Button title={toolsOpen?'Hide phone tools':'Phone tools'} onPress={()=>showTools(!toolsOpen)}/>
    {toolsOpen && <View style={s.panel}>
    <Button title="Open latest meeting brief" disabled={busy} onPress={()=>void readMeetingBrief().then(setBrief).catch(()=>setStatus('Could not open the meeting brief.'))}/>
    <Button title="Add a text file for meeting prep" disabled={busy} onPress={()=>void run(async()=>addPrepFile(await openDatabase()))}/>
    <Button title="Check a suspicious message" disabled={busy} onPress={()=>void run(async()=>{
      const pasted=input.trim();
      setCheckingMessage(!pasted);setInput('');
      return checkScam(pasted);
    })}/>
    <Button title="Remember this note" disabled={disabled} onPress={()=>void run(async()=>{const result=await remember(input);setInput('');return result;})}/>
    <Button title="Read my notes" disabled={!ready || busy} onPress={()=>void run(recall)}/>
    <Button title="Look up contact" disabled={disabled} onPress={()=>void run(async()=>{
      if(!(await Contacts.requestPermissionsAsync()).granted) throw Error('Allow contact access to search your address book.');
      const {data}=await Contacts.getContactsAsync({name:input.trim(),fields:[Contacts.Fields.PhoneNumbers],pageSize:8});
      return data.map(c=>[c.name,c.phoneNumbers?.[0]?.number].filter(Boolean).join(' · ')).join('\n') || 'No matching contacts.';
    })}/>
    <Button title="Read a text file" disabled={!ready || busy} onPress={()=>void run(async()=>{
      const picked=await Picker.getDocumentAsync({type:'text/plain',copyToCacheDirectory:true});
      if(picked.canceled) return 'File selection cancelled.';
      const file=new File(picked.assets[0].uri);
      if(file.size>48000) throw Error('Choose a text file smaller than 48 KB.');
      return await file.text() || 'This file is empty.';
    })}/>
    <Button title="Ask about a photo" disabled={!ready || busy} onPress={()=>void run(async()=>{
      if(!await SecureStore.getItemAsync('gemini.free.key')) throw Error('Connect a free Gemini project first.');
      if(!(await Camera.requestCameraPermissionsAsync()).granted) throw Error('Camera permission is required.');
      const photo=await Camera.launchCameraAsync({mediaTypes:['images'],quality:0.45,base64:true});
      if(photo.canceled) return 'Camera cancelled.';
      const image=photo.assets[0].base64;
      if(!image || image.length>12000000) throw Error('Photo is unavailable or too large.');
      if(!await confirm('Send this photo to Gemini for analysis?')) return 'Photo kept on this phone.';
      return send(input.trim() || 'Describe this photo.',image);
    })}/>
    <TextInput accessibilityLabel="Local reminder time" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD HH:mm" placeholderTextColor="#999" style={s.input}/>
    <Button title="Schedule reminder for this text" disabled={disabled} onPress={()=>void run(async()=>{
      if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(date)) throw Error('Enter a local time as YYYY-MM-DD HH:mm.');
      return remind(input,reminderTime(date));
    })}/>
    <Button title="List upcoming reminders" disabled={busy} onPress={()=>void run(async()=>{
      const reminders=await Notifications.getAllScheduledNotificationsAsync();
      setScheduled(reminders);
      return reminders.map(item=>item.content.body).filter(Boolean).join('\n') || 'No upcoming reminders.';
    })}/>
    {scheduled.map(item=><Button key={item.identifier} title={'Cancel reminder · '+(item.content.body || 'Reminder')} disabled={busy} onPress={()=>void run(async()=>{
      if(!await confirm('Cancel this reminder?\n'+(item.content.body || 'Reminder'))) return 'Reminder kept.';
      await Notifications.cancelScheduledNotificationAsync(item.identifier);
      const remaining=await Notifications.getAllScheduledNotificationsAsync();
      setScheduled(remaining);
      if(remaining.some(r=>r.identifier===item.identifier)) throw Error('Android still lists this reminder.');
      return 'Reminder cancelled.';
    })}/>)}
    <TextInput accessibilityLabel="Phone number with country code" value={number} onChangeText={setNumber} keyboardType="phone-pad" placeholder="+91…" placeholderTextColor="#999" style={s.input}/>
    <Button title="Open SMS draft" disabled={disabled || !/^\+[1-9]\d{6,14}$/.test(number)} onPress={()=>void run(async()=>{
      await Linking.openURL('sms:'+number+'?body='+encodeURIComponent(input));return 'Opened SMS draft for review.';
    })}/>
    <Button title="Open WhatsApp draft" disabled={disabled || !/^\+[1-9]\d{6,14}$/.test(number)} onPress={()=>void run(async()=>{
      await Linking.openURL('whatsapp://send?phone='+number.slice(1)+'&text='+encodeURIComponent(input));return 'Opened WhatsApp draft for review.';
    })}/>
    </View>}
    <Button title={desktopOpen?'Hide desktop link':'Link a desktop'} onPress={()=>showDesktop(!desktopOpen)}/>
    {desktopOpen && <DesktopLink text={input}/>}
    <Button title="Gemini connection" disabled={busy} onPress={()=>setSettings(!settings)}/>
    {settings && <View style={s.panel}>
      <Text style={s.message}>Use a Google AI Studio project with billing disabled. Chat sends your message and recent conversation to Google. Notes stay on this phone.</Text>
      <TextInput accessibilityLabel="Gemini API key" secureTextEntry autoCapitalize="none" autoCorrect={false} value={key} onChangeText={setKey} placeholder="API key" placeholderTextColor="#999" style={s.input}/>
      <Button title="Connect free project" disabled={!key.trim() || busy} onPress={()=>Alert.alert('Confirm billing is disabled','Arman cannot inspect your billing settings. Is billing disabled for this API key’s project?',[
        {text:'Cancel',style:'cancel'},{text:'Yes, connect',onPress:()=>void run(async()=>{await SecureStore.setItemAsync('gemini.free.key',key.trim());setKey('');setSettings(false);return 'Key saved on this phone.';})}
      ])}/>
      <Button title="Remove saved key" disabled={busy} onPress={()=>void run(async()=>{await SecureStore.deleteItemAsync('gemini.free.key');setKey('');return 'Key removed.';})}/>
    </View>}
  </ScrollView>;
}
const s=StyleSheet.create({
  screen:{backgroundColor:'#101417'},content:{padding:22,paddingTop:(StatusBar.currentHeight || 24)+18,paddingBottom:56,gap:12},
  title:{color:'white',fontSize:36,fontWeight:'600'},heading:{color:'white',fontSize:21,marginTop:16},
  status:{color:'#c9e3dd',fontSize:18,lineHeight:26},message:{color:'#ececec',fontSize:16,lineHeight:23},
  input:{backgroundColor:'#242a2d',color:'white',padding:14,borderRadius:8,fontSize:16},panel:{gap:12}
});
