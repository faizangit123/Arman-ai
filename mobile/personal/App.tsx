import React, {useEffect, useRef, useState} from 'react';
import {AppState, Keyboard, Linking, ScrollView, StyleSheet, Text, TextInput, View, StatusBar, useWindowDimensions} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {ArrowLeft, ArrowUp, Mic, Plus, Settings, Square, X} from 'lucide-react-native';
import {Brand,Dashboard,Navigation,Toolkit,d,type Tab,type Tool} from './Dashboard';
import {Action as Button, IconButton, Sheet, ink} from './AssistantUI';
import {VoiceArt} from './VoiceArt';
import {describeLocalPhoto} from './onDevice';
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
  return <SafeAreaProvider><Assistant/></SafeAreaProvider>;
}

function Assistant() {
  const {width,height} = useWindowDimensions();
  const [chat,setChat]=useState<Message[]>([]);
  const [turns,setTurns]=useState<Message[]>([]);
  const [draftAnswer,setDraftAnswer]=useState('');
  const [pending,setPending]=useState('');
  const [menu,setMenu]=useState(false);
  const [historyOpen,setHistoryOpen]=useState(false);
  const [muted,setMuted]=useState(false);
  const [tab,setTab]=useState<Tab>('Home');
  const [tool,setTool]=useState<Tool|'Phone tools'>('Phone tools');
  const [notes,setNotes]=useState<{id:number;body:string}[]>([]);
  const [activity,setActivity]=useState<string[]>([]);
  const [approval,setApproval]=useState<{text:string;resolve:(ok:boolean)=>void} | null>(null);
  function decide(ok:boolean){approval?.resolve(ok);setApproval(null);}
  const mutedRef=useRef(false);
  const feed=useRef<ScrollView>(null);
  const [input,setInput]=useState('');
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
    return new Promise<boolean>(resolve=>setApproval({text:summary,resolve}));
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
      mutedRef.current=(await SecureStore.getItemAsync('speech.muted'))==='yes';setMuted(mutedRef.current);
      void Notifications.getAllScheduledNotificationsAsync().then(setScheduled).catch(()=>{});
      if (!await SecureStore.getItemAsync('greeted') && active && !mutedRef.current) {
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
      setActivity(rows=>[new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+' · '+(voiceRequest?'Voice request completed':'Request completed'),...rows].slice(0,24));
      if(mode.current!=='off' && AppState.currentState!=='active') endSession();
      if(mode.current!=='off' && !mutedRef.current) {
        await new Promise<void>(resolve=>Speech.speak(result,{onDone:resolve,onStopped:resolve,onError:()=>resolve()}));
      } else if(!mutedRef.current && !voiceRequest && AppState.currentState==='active') Speech.speak(result);
    } catch(error) {setStatus(error instanceof Error ? error.message : 'Could not complete this request.');}
    finally {lock.current=false;setBusy(false);allowFollowUp();resumeSession();}
  }
  async function resolveQuestion(question:string) {
    {
      const pasted = checkingMessage ? question : scamRequest(question);
      if (pasted !== undefined) {
        setCheckingMessage(!pasted);
        setInput('');
        return checkScam(pasted);
      }
    }
    const followUp=meetingId.current && meetingFollowUp(question);
    if(followUp && meetingId.current) {
      setInput('');
      return answerMeetingFollowUp(meetingId.current,followUp);
    }
    meetingId.current=null;
    const answer=await conversation(question,chat,confirm,id=>{meetingId.current=id;},open=>{permissionOpen.current=open;},setDraftAnswer);
    if(/^(?:read my notes[.!?]?$|remember )/i.test(question)) {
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
  async function send(question=input.trim()) {
    setTab('Chat');Keyboard.dismiss();
    setPending(question); setInput(''); setDraftAnswer(''); setStatus('');
    try {
      const answer=await resolveQuestion(question);
      setTurns(rows=>[...rows,{role:'user',body:question},{role:'model',body:answer}]);
      return answer;
    } catch(error) {
      setTurns(rows=>[...rows,{role:'user',body:question}]);
      throw error;
    } finally { setPending(''); setDraftAnswer(''); }
  }
  async function photo() {
    if(!(await Camera.requestCameraPermissionsAsync()).granted) throw Error('Allow camera access to take a photo.');
    const shot=await Camera.launchCameraAsync({mediaTypes:['images'],quality:.45});
    if(shot.canceled) return 'Camera closed.';
    return describeLocalPhoto(shot.assets[0].uri);
  }
  function toggleSound() {
    const next=!mutedRef.current;
    mutedRef.current=next;setMuted(next);
    void SecureStore.setItemAsync('speech.muted',next?'yes':'no').catch(()=>{});
    if(next) void Speech.stop();
  }
  const disabled=!ready || busy || !input.trim();
  const activeVoice=voiceMode!=='off';
  const voiceLabel=voiceMode==='wake'?'Say “Hey Arman”':listening?'Listening':busy?'Arman is responding':'Voice conversation';
  const transcript=(m:Message,i:number)=><View key={i} style={m.role==='user'?s.mine:s.theirs}>
    {m.role==='model' && <Text style={s.byline}>Arman</Text>}<Text selectable style={s.message}>{m.body}</Text>
  </View>;
  const extraStatus=status && !pending && turns[turns.length-1]?.body!==status;
  const ask=(q:string)=>void run(()=>send(q));
  async function refreshNotes(){const db=await openDatabase();setNotes(await db.getAllAsync('SELECT id,body FROM memory ORDER BY id DESC LIMIT 30'));}
  function openTool(name: Tool | 'Phone tools'){
    if(name==='Scam checker'){ask('That message looks odd');return;}
    if(name==='Photo input'){setTab('Chat');void run(photo);return;}
    setTool(name);showTools(true);
    if(name==='Saved notes') void refreshNotes().catch(()=>setStatus('Could not read your notes.'));
    if(name==='Reminders') void Notifications.getAllScheduledNotificationsAsync().then(setScheduled).catch(()=>setStatus('Could not read your reminders.'));
  }
  const visibleTool=(name:Tool)=>tool===name || tool==='Phone tools';
  const latest=()=>void readMeetingBrief().then(result=>{showTools(false);setBrief(result);}).catch(()=>{setTab('Chat');setStatus('Could not read your meeting brief.');});
  return <SafeAreaView style={s.screen} edges={['top','bottom','left','right']}>
    <StatusBar barStyle="light-content" backgroundColor={ink}/>
    <View style={s.header}>
      {activeVoice || tab==='Chat'?<><IconButton icon={ArrowLeft} label="Back to home" onPress={()=>{if(activeVoice)endSession();setTab('Home');}}/><Text style={d.label}>{activeVoice?'Voice session':'Conversation'}</Text></>:<Brand/>}
      <IconButton icon={Settings} label="Open menu" onPress={()=>setMenu(true)}/>
    </View>
    {activeVoice ? <View style={s.voicePage}>
      <View style={s.voiceArt}><VoiceArt size={Math.min(width*.75,height*.34,330)} voice/><Text style={s.voiceTitle}>{voiceLabel}</Text></View>
      <ScrollView style={s.voiceReply} contentContainerStyle={{padding:12}}><Text selectable accessibilityLiveRegion="polite" style={s.voiceCopy}>{draftAnswer || status || pending}</Text></ScrollView>
      <View style={s.voiceControls}><IconButton icon={Square} label="Stop speaking" onPress={()=>void Speech.stop()}/><IconButton icon={X} label="End voice conversation" accent onPress={endSession}/></View>
    </View> : <>
      {tab==='Home'?<ScrollView keyboardShouldPersistTaps="handled"><Dashboard ready={ready} busy={busy} count={scheduled.length} size={Math.max(108,Math.min(height*.20,180))} voice={()=>void listen()} open={openTool} latest={latest}/></ScrollView> :
        tab==='Tools'?<ScrollView><Toolkit open={openTool}/><View style={d.page}><Button title="All phone tools" onPress={()=>openTool('Phone tools')}/><Button title="Windows link" onPress={()=>showDesktop(true)}/></View></ScrollView> :
        tab==='Activity'?<ScrollView contentContainerStyle={d.page}><Text style={d.eyebrow}>AGENT ACTIVITY</Text><Text style={d.title}>Your activity.</Text><Text style={d.subtitle}>Requests from this session</Text>{busy && <Text style={s.message}>Working on your request…</Text>}{activity.length?activity.map((row,i)=><View key={i} style={d.meeting}><Text style={s.message}>{row}</Text></View>):<Text style={s.message}>Your next request will appear here.</Text>}</ScrollView> : <ScrollView ref={feed} style={{flex:1}} contentContainerStyle={s.feed} keyboardShouldPersistTaps="handled" onContentSizeChange={()=>feed.current?.scrollToEnd({animated:false})}>
        {!turns.length && !status && !pending && <Text style={d.subtitle}>What would you like to talk about?</Text>}{turns.map(transcript)}{pending && transcript({role:'user',body:pending},-1)}
        {!!pending && <View style={s.theirs}><Text style={s.byline}>Arman</Text><Text selectable style={s.message}>{draftAnswer || 'Thinking…'}</Text></View>}
        {!!extraStatus && <View style={s.theirs}><Text style={s.byline}>Arman</Text><Text accessibilityLiveRegion="polite" selectable style={s.message}>{status}</Text></View>}
      </ScrollView>}
      <View style={s.bottom}>
        {checkingMessage && <Button title="Cancel message check" onPress={()=>{setCheckingMessage(false);setStatus('Message check cancelled.');}}/>}
        <View style={s.composeRow}>
          <View style={s.composer}><IconButton icon={Plus} label="Phone tools" onPress={()=>openTool('Phone tools')}/>
            <TextInput accessibilityLabel="Message or note" placeholder={checkingMessage?'Paste the message…':'Ask Arman anything'} placeholderTextColor="#a79fae" multiline editable={!busy} maxLength={4000} value={input} onChangeText={setInput} style={s.composerInput}/>
          </View>
          {input.trim()?<IconButton icon={ArrowUp} accent label={checkingMessage?'Check pasted message':'Ask Arman'} disabled={disabled} onPress={()=>ask(input.trim())}/>
            :<IconButton icon={Mic} accent label="Speak to Arman" disabled={!ready || busy} onPress={()=>void listen()}/>}
        </View>
      </View><Navigation tab={tab} select={setTab}/>
    </>}
    {menu && <Sheet title="Settings" close={()=>setMenu(false)}><Text style={d.title}>Make it yours.</Text><Button title={muted?'Spoken replies · Off':'Spoken replies · On'} onPress={toggleSound}/><Button title="Android permissions" onPress={()=>void Linking.openSettings()}/>
      <Button title="Conversation history" onPress={()=>{setMenu(false);setHistoryOpen(true);}}/>
      <Button title="Listen for “Hey Arman”" disabled={!ready || busy || activeVoice} onPress={()=>{setMenu(false);void listen(true);}}/>
      <Button title="Phone tools" onPress={()=>{setMenu(false);openTool('Phone tools');}}/>
      <Button title="Link a desktop" onPress={()=>{setMenu(false);showDesktop(true);}}/>
    </Sheet>}
    {desktopOpen && <Sheet title="Desktop link" close={()=>showDesktop(false)}><DesktopLink text={input}/></Sheet>}
    {historyOpen && <Sheet title="Conversation history" close={()=>setHistoryOpen(false)}>{chat.length?chat.map(transcript):<Text style={s.message}>Your saved conversations will appear here.</Text>}</Sheet>}
    {!!brief && <Sheet title="Meeting brief" close={()=>setBrief('')}><Text selectable style={s.message}>{brief}</Text><Button title="Close brief" onPress={()=>setBrief('')}/></Sheet>}
    {approval && <Sheet title="Review action" close={()=>decide(false)}><Text style={d.eyebrow}>APPROVAL REQUIRED</Text><Text style={s.message}>{approval.text}</Text><Button title="Continue" onPress={()=>decide(true)}/><Button title="Cancel" onPress={()=>decide(false)}/></Sheet>}
    {toolsOpen && !approval && <Sheet title={tool} close={()=>showTools(false)}>
    {tool==='Saved notes' && <><Text style={d.title}>Things to remember.</Text>{notes.length?notes.map(note=><Text key={note.id} style={s.message}>{note.body}</Text>):<Text style={d.subtitle}>Your saved notes will appear here.</Text>}</>}
    {tool==='Reminders' && <><Text style={d.title}>Stay on track.</Text><Text style={d.subtitle}>{scheduled.length} upcoming</Text></>}
    {tool==='Meeting briefs' && <Button title="Prepare my next meeting" disabled={busy} onPress={()=>{showTools(false);ask('Get me ready for my next meeting');}}/>}
    <TextInput accessibilityLabel="Tool text" placeholder="Text, note or contact name" placeholderTextColor="#a79fae" style={s.input} value={input} onChangeText={setInput} maxLength={4000}/>
    {!!status && <Text accessibilityLiveRegion="polite" selectable style={s.message}>{status}</Text>}
    {visibleTool('Meeting briefs') && <><Button title="Open latest meeting brief" disabled={busy} onPress={()=>void readMeetingBrief().then(result=>{showTools(false);setBrief(result);}).catch(()=>setStatus('Could not open the meeting brief.'))}/>
    <Button title="Add a text file for meeting prep" disabled={busy} onPress={()=>void run(async()=>addPrepFile(await openDatabase()))}/>
    </>}{tool==='Phone tools' && <Button title="Check a suspicious message" disabled={busy} onPress={()=>void run(async()=>{
      showTools(false);
      const pasted=input.trim();
      setCheckingMessage(!pasted);setInput('');
      return checkScam(pasted);
    })}/>
    }{visibleTool('Saved notes') && <><Button title="Remember this note" disabled={disabled} onPress={()=>void run(async()=>{const result=await remember(input);await refreshNotes();setInput('');return result;})}/>
    <Button title="Read my notes" disabled={!ready || busy} onPress={()=>void run(recall)}/>
    </>}{tool==='Phone tools' && <Button title="Look up contact" disabled={disabled} onPress={()=>void run(async()=>{
      if(!(await Contacts.requestPermissionsAsync()).granted) throw Error('Allow contact access to search your address book.');
      const {data}=await Contacts.getContactsAsync({name:input.trim(),fields:[Contacts.Fields.PhoneNumbers],pageSize:8});
      return data.map(c=>[c.name,c.phoneNumbers?.[0]?.number].filter(Boolean).join(' · ')).join('\n') || 'No matching contacts.';
    })}/>
    }{visibleTool('Selected files') && <><Button title="Read a text file" disabled={!ready || busy} onPress={()=>void run(async()=>{
      const picked=await Picker.getDocumentAsync({type:'text/plain',copyToCacheDirectory:true});
      if(picked.canceled) return 'File selection cancelled.';
      const file=new File(picked.assets[0].uri);
      if(file.size>48000) throw Error('Choose a text file smaller than 48 KB.');
      return await file.text() || 'This file is empty.';
    })}/>
    <Button title="Ask about a photo" disabled={!ready || busy} onPress={()=>{showTools(false);void run(photo);}}/>
    </>}{visibleTool('Reminders') && <><TextInput accessibilityLabel="Local reminder time" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD HH:mm" placeholderTextColor="#999" style={s.input}/>
    <Button title="Schedule reminder for this text" disabled={disabled} onPress={()=>void run(async()=>{
      if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(date)) throw Error('Enter a local time as YYYY-MM-DD HH:mm.');
      const result=await remind(input,reminderTime(date));setScheduled(await Notifications.getAllScheduledNotificationsAsync());return result;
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
    </>}{tool==='Phone tools' && <><TextInput accessibilityLabel="Phone number with country code" value={number} onChangeText={setNumber} keyboardType="phone-pad" placeholder="+91…" placeholderTextColor="#999" style={s.input}/>
    <Button title="Open SMS draft" disabled={disabled || !/^\+[1-9]\d{6,14}$/.test(number)} onPress={()=>void run(async()=>{
      await Linking.openURL('sms:'+number+'?body='+encodeURIComponent(input));return 'Opened SMS draft for review.';
    })}/>
    <Button title="Open WhatsApp draft" disabled={disabled || !/^\+[1-9]\d{6,14}$/.test(number)} onPress={()=>void run(async()=>{
      await Linking.openURL('whatsapp://send?phone='+number.slice(1)+'&text='+encodeURIComponent(input));return 'Opened WhatsApp draft for review.';
    })}/>
    </>}
    </Sheet>}
  </SafeAreaView>;
}
const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:ink},header:{height:56,paddingHorizontal:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  bottom:{paddingHorizontal:12,paddingTop:4,paddingBottom:9,gap:6},composeRow:{flexDirection:'row',alignItems:'flex-end',gap:8},
  composer:{flex:1,flexDirection:'row',alignItems:'center',minHeight:54,backgroundColor:'#191b24',borderWidth:1,borderColor:'#39313f',borderRadius:29,padding:3,gap:3},
  composerInput:{flex:1,maxHeight:108,color:'white',fontSize:16,paddingVertical:8,paddingHorizontal:1},
  feed:{paddingHorizontal:19,paddingVertical:14,gap:16},mine:{alignSelf:'flex-end',maxWidth:'88%',borderRadius:21,borderBottomRightRadius:6,paddingHorizontal:16,paddingVertical:11,backgroundColor:'#29253c'},
  theirs:{alignSelf:'stretch',paddingVertical:4,paddingRight:12,gap:4},byline:{color:'#c1b5ff',fontSize:12,fontWeight:'600'},
  message:{color:'#efeaf4',fontSize:16,lineHeight:24},input:{backgroundColor:'#191b24',color:'white',padding:13,borderRadius:14,fontSize:16},
  voicePage:{flex:1,alignItems:'center',justifyContent:'space-between'},voiceArt:{flex:2,justifyContent:'flex-end',alignItems:'center'},
  voiceTitle:{color:'#fcf6ff',fontWeight:'500',fontSize:26,marginTop:12},voiceReply:{flexGrow:0,maxHeight:'30%',marginHorizontal:18},
  voiceCopy:{color:'#d6c8db',fontSize:16,textAlign:'center',lineHeight:23},voiceControls:{flexDirection:'row',gap:20,alignItems:'center',paddingVertical:30},
});
