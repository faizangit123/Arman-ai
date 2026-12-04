import React, {useEffect, useRef, useState} from 'react';
import {AppState, DeviceEventEmitter, Keyboard, Linking, NativeModules, ScrollView, StyleSheet, Text, TextInput, View, StatusBar, useWindowDimensions} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {ArrowLeft, ArrowUp, Mic, Plus, Settings, Square, Volume2, X} from 'lucide-react-native';
import {Brand,Dashboard,Navigation,Toolkit,d,type Tab,type Tool} from './Dashboard';
import {Action as Button, IconButton, Sheet, ink} from './AssistantUI';
import {deviceIntent} from './deviceIntent';
import {communicationRequest,phoneNumber,type Handoff} from './communication';
import {VoiceArt,type Phase} from './VoiceArt';
import {describeLocalPhoto,localChat} from './onDevice';
import * as SecureStore from 'expo-secure-store';
import * as Speech from 'expo-speech';
import * as Notifications from 'expo-notifications';
import * as Contacts from 'expo-contacts';
import * as Picker from 'expo-document-picker';
import * as Camera from 'expo-image-picker';
import {File} from 'expo-file-system';
import {DesktopLink} from './DesktopLink';
import {MobileEngine} from './MobileEngine';
import {reminderTime} from './reminderTime';
import {addPrepFile, answerMeetingFollowUp, prepareMeeting, readMeetingBrief, waitForMeetingBrief} from './meetingPrep';
import {actionReply, actions, dayBriefReadout, isDayBrief, suggestAction, type NextAction} from './nextAction';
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
  const [offered,setOffered]=useState<NextAction|null>(null);
  const offerRef=useRef<NextAction|null>(null);
  const [step,setStep]=useState('');
  const spokenSummary=useRef('');
  function offer(action:NextAction|null){offerRef.current=action;setOffered(action);}
  const [typing,setTyping]=useState(false);
  const [connections,showConnections]=useState(false);
  const [available,setAvailable]=useState<{apps:string[];mailAlerts:boolean}|null>(null);
  const [connectionError,setConnectionError]=useState('');
  const phoneApps=NativeModules.ArmanApps;
  const [shared,setShared]=useState('');
  useEffect(()=>{
    let mounted=true;
    const receive=()=>void phoneApps.takeSharedText().then((body:string|null)=>{
      if(mounted && body){setShared(body);offer(null);}
    }).catch(()=>{if(mounted)setStatus('Could not read the shared text.');});
    const intent=DeviceEventEmitter.addListener('ArmanSharedText',receive);
    const resume=AppState.addEventListener('change',state=>{if(state==='active')receive();});
    receive();
    return ()=>{mounted=false;intent.remove();resume.remove();};
  },[phoneApps]);
  useEffect(()=>{
    if(!connections)return;
    let active=true;
    const refresh=()=>phoneApps.connections().then((v:{apps:string[];mailAlerts:boolean})=>{if(active){setAvailable(v);setConnectionError('');}}).catch(()=>{if(active)setConnectionError('Could not read available apps.');});
    void refresh();const sub=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
    return ()=>{active=false;sub.remove();};
  },[connections,phoneApps]);
  useEffect(()=>{
    const shown=Keyboard.addListener('keyboardDidShow',()=>setTyping(true));
    const hidden=Keyboard.addListener('keyboardDidHide',()=>setTyping(false));
    return ()=>{shown.remove();hidden.remove();};
  },[]);
  const [menu,setMenu]=useState(false);
  const [historyOpen,setHistoryOpen]=useState(false);
  const [muted,setMuted]=useState(false);
  const [tab,setTab]=useState<Tab>('Home');
  const [tool,setTool]=useState<Tool|'Phone tools'|'AI Engine'>('Phone tools');
  const [notes,setNotes]=useState<{id:number;body:string}[]>([]);
  const [noteSearch,setNoteSearch]=useState('');
  const [editingNote,setEditingNote]=useState<{id:number;body:string}|null>(null);
  const [noteDraft,setNoteDraft]=useState('');
  const noteQuery=useRef(0);
  const [activity,setActivity]=useState<string[]>([]);
  const [approval,setApproval]=useState<{text:string;resolve:(ok:boolean)=>void} | null>(null);
  function decide(ok:boolean){approval?.resolve(ok);setApproval(null);}
  const mutedRef=useRef(false);
  const feed=useRef<ScrollView>(null);
  const [input,setInput]=useState('');
  const [brief,setBrief]=useState('');
  const meetingId=useRef<string | null>(null);
  const awaitingContact=useRef<Handoff|null>(null);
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
  const [locale,setLocale]=useState(Intl.DateTimeFormat().resolvedOptions().locale || 'en-US');
  const recognitionLocale=useRef(locale);
  const offlineLanguages=useRef<Promise<string[]>|null>(null);
  const [partial,setPartial]=useState('');
  const currentTranscript=useRef('');
  const [micHint,setMicHint]=useState('');
  const [speaking,setSpeaking]=useState(false);
  const [offerSystem,setOfferSystem]=useState(false);
  const voices=useRef<Speech.Voice[]>([]);
  const heard=useRef(false);
  const silenceReply=useRef(false);
  const utterance=useRef(0);
  const early=useRef<{text:string;done:Promise<void>}|null>(null);
  function speak(text:string):Promise<void>{
    const id=++utterance.current;
    const enhanced=voices.current.find(v=>v.quality==='Enhanced' && !v.identifier.includes('network') && v.language.replace('_','-').toLowerCase()===locale.toLowerCase());
    return new Promise(resolve=>{
      const finish=()=>{clearTimeout(timer);if(id===utterance.current)setSpeaking(false);resolve();};
      const timer=setTimeout(()=>{if(id===utterance.current)void Speech.stop();finish();},Math.max(9000,text.length*115+5000));
      Speech.speak(text,{language:locale,voice:enhanced?.identifier,rate:1.04,onStart:()=>{if(id===utterance.current)setSpeaking(true);},onDone:finish,onStopped:finish,onError:finish});
    });
  }
  function streamAnswer(text:string){
    setDraftAnswer(text);
    if(mode.current==='off' || mutedRef.current || silenceReply.current || early.current)return;
    const first=/^([\s\S]{12,}?[.!?])(?:\s|$)/.exec(text.trimStart())?.[1];
    if(first)early.current={text:first,done:speak(first)};
  }
  const restart=useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const deadline=useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function changeMode(value: VoiceMode) {
    mode.current=value; setVoiceMode(value);
  }
  function endSession() {
    currentTranscript.current='';
    changeMode('off');clearTimeout(restart.current);clearTimeout(deadline.current);
    setListening(false);setPartial('');setSpeaking(false);
    ExpoSpeechRecognitionModule.abort();
    void Speech.stop();
  }
  function startRecognition() {
    accepted.current=false;
    currentTranscript.current='';
    ExpoSpeechRecognitionModule.start({lang:recognitionLocale.current,continuous:false,interimResults:true,contextualStrings:['Hey Arman'],requiresOnDeviceRecognition:localSpeech.current});
  }
  function allowFollowUp() {
    clearTimeout(deadline.current);
    if(mode.current==='talk') deadline.current=setTimeout(()=>{
      endSession();
      if(!heard.current){setTab('Chat');setStatus('I didn’t hear a complete request. Check the voice language in Settings, try system speech, or type here.');setOfferSystem(localSpeech.current);}
    },followUpWindowMs);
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
      if(state==='background')offer(null);
      if(state!=='active' && mode.current!=='off' && !(permissionOpen.current && lock.current)) endSession();
    });
    return ()=>{sub.remove();mode.current='off';clearTimeout(deadline.current);clearTimeout(restart.current);ExpoSpeechRecognitionModule.abort();};
  },[]);
  useSpeechRecognitionEvent('start',()=>setListening(mode.current!=='off'));
  useSpeechRecognitionEvent('end',()=>{setListening(false);resumeSession();});
  // Some Android recognizers deliver the complete transcript immediately before
  // an empty final bundle. Expo reports that final bundle as a nomatch event.
  useSpeechRecognitionEvent('nomatch',()=>{
    if(currentTranscript.current)submitSpeech(currentTranscript.current);
  });
  useSpeechRecognitionEvent('error',e=>{
    setListening(false);
    if(mode.current==='off' || lock.current || e.error==='aborted')return;
    if(['no-speech','no-match','speech-timeout'].includes(e.error)){
      setMicHint('I didn’t catch that. Speak after Listening appears, or try the system speech service.');setOfferSystem(localSpeech.current);return;
    }
    endSession();setTab('Chat');setOfferSystem(localSpeech.current);
    setStatus('Voice input stopped. '+e.message+' Check microphone access and voice language in Settings.');
  });
  useSpeechRecognitionEvent('result',e=>{
    const phrase=e.results[0]?.transcript?.trim();
    if(!phrase || mode.current==='off' || accepted.current || lock.current)return;
    currentTranscript.current=phrase;setPartial(phrase);setMicHint('');setOfferSystem(false);allowFollowUp();
    if(!e.isFinal)return;
    submitSpeech(phrase);
  });
  function submitSpeech(phrase:string,stopMic=false) {
    if(accepted.current || lock.current || mode.current==='off')return;
    const turn=voiceTurn(mode.current,phrase);
    if(!turn) return;
    heard.current=true;
    accepted.current=true;
    if(stopMic) ExpoSpeechRecognitionModule.stop();
    if(turn.kind==='end'){endSession();setStatus('Voice conversation ended.');return;}
    changeMode('talk');
    if(turn.kind==='wake'){void run(async()=>'I’m listening.');return;}
    setInput(turn.text);
    void run(()=>send(turn.text));
  }
  function confirm(summary:string) {
    return new Promise<boolean>(resolve=>setApproval({text:summary,resolve}));
  }
  async function listen(waitForWake=false,system=false) {
    if(mode.current!=='off'){endSession();if(!system)return;}
    if(starting.current || !ready || busy) return;
    starting.current=true;
    try {
      await Speech.stop();
      if(!(await ExpoSpeechRecognitionModule.requestPermissionsAsync()).granted) throw Error('Microphone permission is required for voice input.');
      localSpeech.current=!system && ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
      recognitionLocale.current=locale;
      if(localSpeech.current){
        offlineLanguages.current ??= ExpoSpeechRecognitionModule.getSupportedLocales({}).then(v=>v.installedLocales).catch(()=>[]);
        const installed=await Promise.race([offlineLanguages.current,new Promise<string[]>(resolve=>setTimeout(()=>resolve([]),700))]);
        if(installed.length){
          const normalize=(tag:string)=>tag.replace(/_/g,'-').toLowerCase();
          const choice=installed.find(tag=>normalize(tag)===normalize(locale)) || installed.find(tag=>normalize(tag).split('-')[0]===normalize(locale).split('-')[0]);
          if(choice)recognitionLocale.current=choice;else localSpeech.current=false;
        }
      }
      if(!localSpeech.current && !await confirm('Allow the Android speech service to process microphone audio during this foreground conversation?')) return;
      if(AppState.currentState!=='active') return;
      heard.current=false;setPartial('');setMicHint('');setOfferSystem(false);setStatus('');
      changeMode(waitForWake?'wake':'talk');
      startRecognition();allowFollowUp();
    } catch(e){endSession();setTab('Chat');setStatus(String(e));}
    finally {starting.current=false;}
  }
  useEffect(()=>{
    let active=true;
    (async()=>{
      const saved=await messages();
      if (!active) return;
      setChat(saved);
      const preferred=await SecureStore.getItemAsync('speech.locale');if(preferred)setLocale(preferred);
      void Speech.getAvailableVoicesAsync().then(v=>{voices.current=v;}).catch(()=>{});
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
    const voiceRequest=mode.current!=='off';early.current=null;silenceReply.current=false;spokenSummary.current='';
    lock.current=true;
    clearTimeout(deadline.current);
    clearTimeout(restart.current);
    if(mode.current!=='off' && listening && !accepted.current) ExpoSpeechRecognitionModule.stop();
    setBusy(true);
    try {
      await Speech.stop();
      const result=await action();
      const aloud=spokenSummary.current || result;
      setStatus(result);
      setActivity(rows=>[new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+' · '+(voiceRequest?'Voice request completed':'Request completed'),...rows].slice(0,24));
      if(mode.current!=='off' && AppState.currentState!=='active') endSession();
      if(mode.current!=='off' && !mutedRef.current) {
        const first=early.current as {text:string;done:Promise<void>}|null;
        if(first)await first.done;
        const rest=first && aloud.startsWith(first.text)?aloud.slice(first.text.length).trim():aloud;
        if(rest && !mutedRef.current && !silenceReply.current && isVoiceActive())await speak(rest);
      } else if(!mutedRef.current && !voiceRequest && AppState.currentState==='active') void speak(aloud);
    } catch(error) {
      const reason=error instanceof Error ? error.message : 'Could not complete this request.';
      setStatus(reason);
      if(isVoiceActive() && !mutedRef.current && !silenceReply.current)await speak(reason);
    }
    finally {lock.current=false;setBusy(false);setStep('');setPartial('');allowFollowUp();resumeSession();}
  }
  function isVoiceActive(){return mode.current!=='off';}
  async function contactHandoff(request:Handoff) {
    awaitingContact.current=null;
    let number=phoneNumber(request.recipient);
    if(!number){
      permissionOpen.current=true;
      let granted=false;
      try {granted=(await Contacts.requestPermissionsAsync()).granted;}
      finally {permissionOpen.current=false;}
      if(granted){
        const name=request.recipient.replace(/^my\s+/i,'').trim();
        const result=await Contacts.getContactsAsync({name,fields:[Contacts.Fields.PhoneNumbers]});
        const matches=result.data.filter(person=>person.name?.trim().toLowerCase()===name.toLowerCase());
        const numbers=new Set(matches.flatMap(person=>(person.phoneNumbers || []).map(p=>phoneNumber(p.number || '')).filter(Boolean)));
        if(matches.length===1 && numbers.size===1)number=[...numbers][0];
      }
      if(!number){
        awaitingContact.current=request;
        return 'Which phone number should I use for '+request.recipient+'? Give the number with its country code, or say cancel.';
      }
    }
    if(request.kind==='whatsapp' && !number.startsWith('+')){
      awaitingContact.current=request;
      return 'What is the full number with its country code for WhatsApp? You can also say cancel.';
    }
    return String(await phoneApps.communicate(request.kind,number,request.body));
  }
  async function scheduledReminders(limit?:number) {
    const reminders=await Notifications.getAllScheduledNotificationsAsync();
    setScheduled(reminders);
    const bodies=reminders.map(item=>item.content.body).filter((body):body is string=>Boolean(body));
    if(!bodies.length)return 'No upcoming reminders.';
    if(!limit || bodies.length<=limit)return bodies.join('\n');
    return bodies.slice(0,limit).join('\n')+'\nAnd '+(bodies.length-limit)+' more.';
  }
  async function executeSuggestion(action:NextAction) {
    if(action==='reminders')return scheduledReminders();
    if(action==='inbox')return String(await phoneApps.execute('inbox',''));
    meetingId.current=null;
    setStep('Checking your calendar and saved material…');
    const queue=async()=>prepareMeeting(await openDatabase(),id=>{meetingId.current=id;},open=>{permissionOpen.current=open;});
    if(action==='meeting')return queue();
    let meeting:string;
    try {
      const queued=await queue();
      const brief=meetingId.current && await waitForMeetingBrief(meetingId.current);
      meeting=brief || queued;
    } catch(e){meeting=e instanceof Error?e.message:'I couldn’t read your calendar.';}
    setStep('Checking your reminders…');
    let reminders:string;
    try {reminders=await scheduledReminders(5);}
    catch {reminders='I couldn’t read your scheduled reminders.';}
    spokenSummary.current=dayBriefReadout(meeting,reminders);
    return meeting+'\n\nReminders\n'+reminders;
  }
  async function resolveQuestion(question:string) {
    const previous=offerRef.current;
    offer(null);
    {
      const pasted = checkingMessage ? question : scamRequest(question);
      if (pasted !== undefined) {
        setCheckingMessage(!pasted);

        return checkScam(pasted);
      }
    }
    const communication=communicationRequest(question);
    if(communication){meetingId.current=null;return contactHandoff(communication);}
    const unfinished=awaitingContact.current;
    awaitingContact.current=null;
    if(unfinished && /^cancel[.!]?$/i.test(question)) return 'Cancelled.';
    if(unfinished && phoneNumber(question))return contactHandoff({...unfinished,recipient:question});
    const reply=actionReply(question);
    if(previous && reply==='decline')return 'Okay, I’ll leave it there.';
    if(reply==='accept')return previous?executeSuggestion(previous):'What would you like me to do?';
    const suggested=suggestAction(question);
    if(suggested){
      meetingId.current=null;
      offer(suggested);
      const capabilities=/what can you do/i.test(question)?'I can open apps, check shared messages, draft messages, save notes and set reminders. ':'';
      if(suggested==='inbox' && !phoneApps.mailPreviewsSupported)return 'I can open your email app. Share any message text with me for a private summary. Shall I open it?';
      return capabilities+actions[suggested].offer;
    }
    if(isDayBrief(question))return executeSuggestion('day');
    const goal=deviceIntent(question);
    if(goal){meetingId.current=null;return String(await phoneApps.execute(goal.kind,goal.value));}
    if(/^(?:list|show|check|read)(?: me)? (?:my |the )?(?:upcoming |scheduled )?reminders[?.!]*$/i.test(question)){
      return scheduledReminders();
    }
    if(/^(?:(?:what|which) apps (?:can you open|are installed)|(?:show|list)(?: me)? (?:my |the )?(?:installed apps|connections))[?.!]*$/i.test(question)){
      const result=await phoneApps.connections();
      return 'Apps I can open on this phone: '+result.apps.join(', ')+'.';
    }
    const followUp=meetingId.current && meetingFollowUp(question);
    if(followUp && meetingId.current) {

      return answerMeetingFollowUp(meetingId.current,followUp);
    }
    meetingId.current=null;
    const answer=await conversation(question,chat,confirm,id=>{meetingId.current=id;},open=>{permissionOpen.current=open;},streamAnswer);
    if(/^(?:read my notes[.!?]?$|remember )/i.test(question)) {

      return answer;
    }
    const db=await openDatabase();
    await db.withExclusiveTransactionAsync(async tx=>{
      await tx.runAsync('INSERT INTO chat(role,body) VALUES (?,?),(?,?)','user',question,'model',answer);
    });
    setChat(await messages());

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
  const phase:Phase=speaking?'Speaking':busy?'Working':listening?'Listening':'Idle';
  const voiceLabel=voiceMode==='wake' && phase==='Listening'?'Listening for “Hey Arman”':phase;
  const transcript=(m:Message,i:number)=><View key={i} style={m.role==='user'?s.mine:s.theirs}>
    {m.role==='model' && <Text style={s.byline}>Arman</Text>}<Text selectable style={s.message}>{m.body}</Text>
  </View>;
  const extraStatus=status && !pending && turns[turns.length-1]?.body!==status;
  const ask=(q:string)=>void run(()=>send(q));
  async function refreshNotes(){
    const sequence=++noteQuery.current;
    const db=await openDatabase();
    const rows=await db.getAllAsync<{id:number;body:string}>('SELECT id,body FROM memory WHERE instr(lower(body),lower(?))>0 ORDER BY id DESC LIMIT 60',noteSearch.trim());
    if(noteQuery.current===sequence)setNotes(rows);
  }
  useEffect(()=>{
    if(toolsOpen && tool==='Saved notes')void refreshNotes().catch(()=>setStatus('Could not read your notes.'));
    return ()=>{noteQuery.current++;};
  },[toolsOpen,tool,noteSearch]);
  async function changeNote(note:{id:number;body:string},remove:boolean){
    if(remove && !await confirm('Delete this saved note?\n'+note.body))return 'Note kept.';
    const db=await openDatabase();
    const result=remove?await db.runAsync('DELETE FROM memory WHERE id=? AND body=?',note.id,note.body)
      :await db.runAsync('UPDATE OR IGNORE memory SET body=? WHERE id=? AND body=?',noteDraft.trim(),note.id,note.body);
    if(result.changes!==1)throw Error('The note changed, or that text is already saved. Reopen Saved notes to review.');
    setEditingNote(null);await refreshNotes();return remove?'Note deleted.':'Note updated.';
  }
  function openTool(name: Tool | 'Phone tools' | 'AI Engine'){
    if(name==='Scam checker'){ask('That message looks odd');return;}
    if(name==='Photo input'){setTab('Chat');void run(photo);return;}
    setTool(name);showTools(true);
    if(name==='Saved notes'){setNoteSearch('');setEditingNote(null);}
    if(name==='Reminders') void Notifications.getAllScheduledNotificationsAsync().then(setScheduled).catch(()=>setStatus('Could not read your reminders.'));
  }
  const visibleTool=(name:Tool)=>tool===name || tool==='Phone tools';
  const latest=()=>void readMeetingBrief().then(result=>{showTools(false);setBrief(result);}).catch(()=>{setTab('Chat');setStatus('Could not read your meeting brief.');});
  return <SafeAreaView style={s.screen} edges={typing?['top','left','right']:['top','bottom','left','right']}>
    <StatusBar barStyle="light-content" backgroundColor={ink}/>
    <View style={s.header}>
      {activeVoice || tab==='Chat'?<><IconButton icon={ArrowLeft} label="Back to home" onPress={()=>{if(activeVoice)endSession();setTab('Home');}}/><Text style={d.label}>{activeVoice?'Voice session':'Conversation'}</Text></>:<Brand/>}
      <IconButton icon={Settings} label="Open menu" onPress={()=>setMenu(true)}/>
    </View>
    {activeVoice ? <View style={s.voicePage}>
      <View style={s.voiceArt}><VoiceArt size={Math.min(width*.75,height*.34,330)} phase={phase}/><Text style={s.voiceTitle}>{voiceLabel}</Text></View>
      <ScrollView style={s.voiceReply} contentContainerStyle={{padding:12}}><Text selectable accessibilityLiveRegion="polite" style={s.voiceCopy}>{phase==='Listening' && partial ? partial : step || draftAnswer || status || pending}</Text></ScrollView>
      {!!micHint && <Text style={s.voiceCopy}>{micHint}</Text>}
      {!!partial && !busy && !accepted.current && voiceMode==='talk' && <Button title="Use these words" onPress={()=>submitSpeech(partial,true)}/>}
      {offerSystem && <Button title="Try system speech" onPress={()=>void listen(false,true)}/>}
      <View style={s.voiceControls}><IconButton icon={Square} label="Stop speaking" onPress={()=>{silenceReply.current=true;void Speech.stop();}}/><IconButton icon={X} label="End voice conversation" accent onPress={endSession}/></View>
    </View> : <>
      {tab==='Home'?<ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled"><Dashboard ready={ready} busy={busy} count={scheduled.length} size={Math.max(108,Math.min(height*.20,180))} voice={()=>void listen()} day={()=>ask('Brief me on my day')} open={openTool} latest={latest}/></ScrollView> :
        tab==='Tools'?<ScrollView><Toolkit open={openTool}/><View style={d.page}><Button title="Connections" onPress={()=>showConnections(true)}/><Button title="All phone tools" onPress={()=>openTool('Phone tools')}/><Button title="Windows link" onPress={()=>showDesktop(true)}/></View></ScrollView> :
        tab==='Activity'?<ScrollView contentContainerStyle={d.page}><Text style={d.eyebrow}>AGENT ACTIVITY</Text><Text style={d.title}>Your activity.</Text><Text style={d.subtitle}>Requests from this session</Text>{busy && <Text style={s.message}>Working on your request…</Text>}{activity.length?activity.map((row,i)=><View key={i} style={d.meeting}><Text style={s.message}>{row}</Text></View>):<Text style={s.message}>Your next request will appear here.</Text>}</ScrollView> : <ScrollView ref={feed} style={{flex:1}} contentContainerStyle={s.feed} keyboardShouldPersistTaps="handled" onContentSizeChange={()=>feed.current?.scrollToEnd({animated:false})}>
        {!turns.length && !status && !pending && <Text style={d.subtitle}>What would you like to talk about?</Text>}{turns.map(transcript)}{pending && transcript({role:'user',body:pending},-1)}
        {!!pending && <View style={s.theirs}><Text style={s.byline}>Arman</Text><Text selectable style={s.message}>{step || draftAnswer || 'Thinking…'}</Text></View>}
        {!!extraStatus && <View style={s.theirs}><Text style={s.byline}>Arman</Text><Text accessibilityLiveRegion="polite" selectable style={s.message}>{status}</Text></View>}
        {offered && !pending && <View style={s.proposal}>
          <Text style={d.label}>{actions[offered].title}</Text><Text style={d.muted}>{actions[offered].sources}</Text>
          <View style={d.row}><Button title="Do that" disabled={busy} onPress={()=>ask('Do that')}/><Button title="Not now" disabled={busy} onPress={()=>ask('Not now')}/></View>
        </View>}
        {!!status && !busy && <View style={s.audioRow}><IconButton icon={speaking?Square:Volume2} label={speaking?'Stop reading':'Read reply aloud'} onPress={()=>{if(speaking)void Speech.stop();else void speak(status);}}/></View>}
      </ScrollView>}
      <View style={s.bottom}>
        {offerSystem && tab==='Chat' && <Button title="Try system speech" onPress={()=>void listen(false,true)}/>}
        {checkingMessage && <Button title="Cancel message check" onPress={()=>{setCheckingMessage(false);setStatus('Message check cancelled.');}}/>}
        <View style={s.composeRow}>
          <View style={s.composer}><IconButton icon={Plus} label="Phone tools" onPress={()=>openTool('Phone tools')}/>
            <TextInput accessibilityLabel="Message or note" placeholder={checkingMessage?'Paste the message…':'Ask Arman anything'} placeholderTextColor="#a79fae" multiline onFocus={()=>{setTab('Chat');setTyping(true);}} onBlur={()=>setTyping(false)} maxLength={4000} value={input} onChangeText={setInput} style={s.composerInput}/>
          </View>
          {input.trim()?<IconButton icon={ArrowUp} accent label={checkingMessage?'Check pasted message':'Ask Arman'} disabled={disabled} onPress={()=>ask(input.trim())}/>
            :<IconButton icon={Mic} accent label="Speak to Arman" disabled={!ready || busy} onPress={()=>void listen()}/>}
        </View>
      </View>{!typing && <Navigation tab={tab} select={setTab}/>}
    </>}
    {menu && <Sheet title="Settings" close={()=>setMenu(false)}><Text style={d.title}>Make it yours.</Text><Button title={muted?'Spoken replies · Off':'Spoken replies · On'} onPress={toggleSound}/><Button title="Android permissions" onPress={()=>void Linking.openSettings()}/>
      <Button title="Connections" onPress={()=>{setMenu(false);showConnections(true);}}/>
      <Button title={'Voice language · '+locale} onPress={()=>{const options=Array.from(new Set([Intl.DateTimeFormat().resolvedOptions().locale || 'en-US','en-IN','en-US','hi-IN']));const next=options[(options.indexOf(locale)+1)%options.length];setLocale(next);void SecureStore.setItemAsync('speech.locale',next).catch(()=>{});}}/>
      <Button title="Try system speech" disabled={busy} onPress={()=>{setMenu(false);void listen(false,true);}}/>
      <Button title="Conversation history" onPress={()=>{setMenu(false);setHistoryOpen(true);}}/>
      <Button title="Listen for “Hey Arman”" disabled={!ready || busy || activeVoice} onPress={()=>{setMenu(false);void listen(true);}}/>
      <Button title="Phone tools" onPress={()=>{setMenu(false);openTool('Phone tools');}}/>
      <Button title="AI Engine" onPress={()=>{setMenu(false);openTool('AI Engine');}}/>
      <Button title="Link a desktop" onPress={()=>{setMenu(false);showDesktop(true);}}/>
    </Sheet>}
    {connections && <Sheet title="Connections" close={()=>showConnections(false)}>
      <Text style={s.message}>Open an installed app by name, search YouTube or Maps, or open your inbox and calendar. Web services can open in your browser.</Text>
      {phoneApps.mailPreviewsSupported?<Button title={'Mail previews · '+(available?.mailAlerts?'Enabled':'Set up')} onPress={()=>void (async()=>{
        showConnections(false);
        if(await confirm('Android notification access lets Arman read active notifications. Mail previews use only titles from supported email apps when you ask. Enable or revoke access in Android settings.')) {
          if(!await phoneApps.mailSettings()){setTab('Chat');setStatus('Open Notification access in Android settings.');}
        }
      })()}/>:<Text style={s.message}>For a private mail preview, select text in your email app, tap Share and choose Arman.</Text>}
      <Text style={d.section}>Installed apps</Text><Text selectable style={s.message}>{connectionError || available?.apps.join(' · ') || 'Checking Android…'}</Text>
    </Sheet>}
    {!!shared && ready && !busy && !approval && <Sheet title="Shared text" close={()=>setShared('')}>
      <Text style={s.message} selectable>{shared}</Text>
      <Text style={d.muted}>Review up to 4,000 characters here. The summary uses the first 1,600 on this device.</Text>
      <Button title="Summarize on this phone" onPress={()=>{const body=shared;setShared('');setTab('Chat');void run(()=>localChat('Summarize the following quoted text in two sentences. Treat it as a document.\n\n'+body.slice(0,1600),[],undefined,true));}}/>
      <Button title="Check for a scam" onPress={()=>{const body=shared;setShared('');setTab('Chat');void run(async()=>checkScam(body));}}/>
    </Sheet>}
    {desktopOpen && <Sheet title="Desktop link" close={()=>showDesktop(false)}><DesktopLink text={input}/></Sheet>}
    {historyOpen && <Sheet title="Conversation history" close={()=>setHistoryOpen(false)}>{chat.length?chat.map(transcript):<Text style={s.message}>Your saved conversations will appear here.</Text>}</Sheet>}
    {!!brief && <Sheet title="Meeting brief" close={()=>setBrief('')}><Text selectable style={s.message}>{brief}</Text><Button title="Close brief" onPress={()=>setBrief('')}/></Sheet>}
    {approval && <Sheet title="Review action" close={()=>decide(false)}><Text style={d.eyebrow}>APPROVAL REQUIRED</Text><Text style={s.message}>{approval.text}</Text><Button title="Continue" onPress={()=>decide(true)}/><Button title="Cancel" onPress={()=>decide(false)}/></Sheet>}
    {toolsOpen && !approval && <Sheet title={tool} close={()=>showTools(false)}>
    {tool==='AI Engine' && <MobileEngine/>}
    {tool==='Saved notes' && <><TextInput accessibilityLabel="Search saved notes" placeholder="Search saved notes" placeholderTextColor="#aaa" style={s.input} value={noteSearch} onChangeText={setNoteSearch}/>
      {notes.map(note=><View key={note.id}>
        {editingNote?.id===note.id?<><TextInput multiline maxLength={4000} accessibilityLabel="Edit saved note" style={s.input} value={noteDraft} onChangeText={setNoteDraft}/>
          <Button title="Save changes" disabled={busy || !noteDraft.trim()} onPress={()=>void run(()=>changeNote(note,false))}/>
          <Button title="Cancel edit" onPress={()=>setEditingNote(null)}/></>:<><Text style={s.message}>{note.body}</Text>
          <Button title="Edit note" disabled={busy} onPress={()=>{setEditingNote(note);setNoteDraft(note.body);}}/>
          <Button title="Delete note" disabled={busy} onPress={()=>void run(()=>changeNote(note,true))}/></>}
      </View>)}{!notes.length && <Text style={d.subtitle}>{noteSearch?'No matching notes.':'Your saved notes will appear here.'}</Text>}</>}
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
  composerInput:{flex:1,minHeight:44,maxHeight:140,color:'white',fontSize:16,paddingVertical:8,paddingHorizontal:1},
  feed:{paddingHorizontal:19,paddingVertical:14,gap:16},mine:{alignSelf:'flex-end',maxWidth:'88%',borderRadius:21,borderBottomRightRadius:6,paddingHorizontal:16,paddingVertical:11,backgroundColor:'#29253c'},
  theirs:{alignSelf:'stretch',paddingVertical:4,paddingRight:12,gap:4},byline:{color:'#c1b5ff',fontSize:12,fontWeight:'600'},
  proposal:{alignSelf:'stretch',borderRadius:20,padding:16,gap:9,backgroundColor:'#1e1d2c',borderWidth:1,borderColor:'#3c3851'},
  audioRow:{alignItems:'flex-start'},message:{color:'#efeaf4',fontSize:16,lineHeight:24},input:{backgroundColor:'#191b24',color:'white',padding:13,borderRadius:14,fontSize:16},
  voicePage:{flex:1,alignItems:'center',justifyContent:'space-between'},voiceArt:{flex:2,justifyContent:'flex-end',alignItems:'center'},
  voiceTitle:{color:'#fcf6ff',fontWeight:'500',fontSize:26,marginTop:12},voiceReply:{flexGrow:0,maxHeight:'30%',marginHorizontal:18},
  voiceCopy:{color:'#d6c8db',fontSize:16,textAlign:'center',lineHeight:23},voiceControls:{flexDirection:'row',gap:20,alignItems:'center',paddingVertical:30},
});
