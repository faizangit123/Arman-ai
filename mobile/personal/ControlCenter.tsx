import React,{useEffect,useState} from 'react';
import {AppState,Linking,Platform,Pressable,StyleSheet,Switch,Text,View,useWindowDimensions} from 'react-native';
import * as Notifications from 'expo-notifications';
import {Action,Sheet} from './AssistantUI';
import {d} from './Dashboard';
import {design} from './design';
import {Activity,AudioLines,Bell,FileText,History,MessageCircle,NotebookPen,Settings,ShieldCheck} from './icons';
import {PhonePermissions} from './PhonePermissions';
import {NoteTransfer} from './NoteTransfer';
import {useReducedMotion,useStillPoses,saveStillPoses} from './useReducedMotion';

export type Panel='Quick settings'|'Privacy and data'|'Action approvals'|'Notifications'|'Android permissions'|'Data on this phone'|'External services';
type Props={panel:Panel;open:(panel:Panel)=>void;close:()=>void;spoken:boolean;toggle:()=>void;blocked:boolean;
  replay:()=>void;all:()=>void;accounts:()=>void;history:()=>void;memory:()=>void;notes:()=>void;temporary:()=>void;
  engine:()=>void;voice:()=>void;previews:()=>void;hasPreviews:boolean;turns:number};
const c=design.color;

function Choice({title,detail,value,change,disabled=false}:{title:string;detail:string;value:boolean;change:()=>void;disabled?:boolean}){
  return <Pressable accessibilityRole="switch" accessibilityLabel={title} accessibilityHint={detail}
    accessibilityState={{checked:value,disabled}} disabled={disabled} onPress={change} style={s.choice}>
    <View style={{flex:1,gap:3}}><Text style={d.label}>{title}</Text><Text style={d.muted}>{detail}</Text></View>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants"><Switch value={value}
      trackColor={{false:'#A99E92',true:c.interaction}} thumbColor="white"/></View>
  </Pressable>;
}
function NotificationOptions({p}:{p:Props}){
  const [state,set]=useState('Checking Android settings…');
  const [channels,show]=useState<string[]>([]);
  useEffect(()=>{
    let generation=0;
    async function read(){
      const call=++generation;
      try{
        const access=await Notifications.getPermissionsAsync();
        const rows=Platform.OS==='android'&&Number(Platform.Version)>=26?await Notifications.getNotificationChannelsAsync():[];
        if(call!==generation)return;
        set(access.granted?'Android allows notifications. Individual categories can still be off.':'Notifications are off in Android.');
        show(rows.map(row=>row.name+' · '+(row.importance===Notifications.AndroidImportance.NONE?'Off':'Enabled')));
      }catch{if(call===generation){set('Could not read notification settings. Check Android directly.');show([]);}}
    }
    void read();
    const sub=AppState.addEventListener('change',state=>{if(state==='active')void read();});
    return ()=>{generation++;sub.remove();};
  },[]);
  return <>
    <Text accessibilityLiveRegion="polite" style={d.subtitle}>{state}</Text>
    {channels.map((label,i)=><Text key={i} style={d.label}>{label}</Text>)}
    <Action title="Notification settings" icon={Bell} detail="Choose alert categories and lock screen visibility in Android."
      onPress={()=>void Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS',[{key:'android.provider.extra.APP_PACKAGE',value:'ai.arman.personal'}])
        .catch(()=>Linking.openSettings()).catch(()=>set('Open Settings, then Apps, Arman and Notifications.'))}/>
    {p.hasPreviews&&<Action title="Message previews" detail="Review notification access and priority sources." icon={MessageCircle} onPress={p.previews}/>}
    <Text style={d.muted}>Android controls which details appear on a locked screen. A scheduled alert can be silenced by device settings.</Text>
  </>;
}
export function ControlCenter(p:Props){
  const {fontScale}=useWindowDimensions();
  const reduced=useReducedMotion(),still=useStillPoses();
  const [error,report]=useState(''),[saving,save]=useState(false);
  async function changeMotion(){
    if(saving)return;
    save(true);report('');
    try{await saveStillPoses(!still);}
    catch{report('The motion preference could not be saved. Try again.');}
    finally{save(false);}
  }
  function settings(screen:string){
    void Linking.sendIntent('android.settings.'+screen).catch(()=>Linking.openSettings()).catch(()=>report('Open Android settings to make this change.'));
  }
  const privacy=p.panel==='Privacy and data';
  const nested=p.panel==='Data on this phone'||p.panel==='External services';
  const [fileBusy,setFileBusy]=useState(false);
  return <Sheet title={p.panel} fullHeight={p.panel!=='Quick settings'} close={fileBusy?()=>{}:nested?()=>p.open('Privacy and data'):p.close}>
    {!!error&&<Text accessibilityLiveRegion="polite" style={d.subtitle}>{error}</Text>}
    {p.panel==='Quick settings'&&<>
      <Choice title="Spoken replies" detail="Read answers aloud." value={p.spoken} change={p.toggle}/>
      <Choice title="Use still poses" detail={reduced&&!still?'Android is already reducing motion.':'Skip the opening and use still character poses.'}
        value={still} change={()=>void changeMotion()} disabled={saving}/>
      <Action title="Text size" detail={'Android text scale · '+Math.round(fontScale*100)+'%'} icon={Settings} onPress={()=>settings('DISPLAY_SETTINGS')}/>
      <Action title="Connected accounts" icon={ShieldCheck} onPress={p.accounts}/>
      <Action title="Replay ribbon opening" icon={History} onPress={p.replay}/>
      <Action primary title="All settings" onPress={p.all}/>
    </>}
    {p.panel==='Android permissions'&&<>
      <PhonePermissions/>
      <Action title="Manage all permissions" icon={Settings} onPress={()=>void Linking.openSettings().catch(()=>report('Open Android settings and choose Apps, then Arman.'))}/>
    </>}
    {p.panel==='Notifications'&&<NotificationOptions p={p}/>}
    {privacy&&<>
      <Text style={d.subtitle}>Review what Arman remembers on this phone and which services can receive requests.</Text>
      <Action title="Personal memory" icon={NotebookPen} detail="Review or correct saved preferences and relationships." onPress={p.memory}/>
      <Action title="Temporary chat" icon={MessageCircle} detail="Local text only. Leaving clears this session." disabled={p.blocked} onPress={p.temporary}/>
      <Action title="Data on this phone" icon={History} onPress={()=>p.open('Data on this phone')}/>
      <Action title="External services" icon={ShieldCheck} onPress={()=>p.open('External services')}/>
      <Action title="Connected accounts" detail="Manage connections and sign out of supported accounts." icon={Settings} onPress={p.accounts}/>
    </>}
    {p.panel==='Data on this phone'&&<>
      <Text style={d.subtitle}>Chat, notes and preferences are stored separately. Forgetting a preference leaves the original conversation intact.</Text>
      <Action title="Conversation history" disabled={fileBusy} icon={History} detail={p.turns+' messages in the current history'} onPress={p.history}/>
      <Action title="Saved notes" disabled={fileBusy} icon={FileText} detail="Read, edit or delete an individual note." onPress={p.notes}/>
      <Action title="Personal memory" disabled={fileBusy} icon={NotebookPen} detail="Inspect a saved fact before changing it." onPress={p.memory}/>
      <NoteTransfer busyChanged={setFileBusy}/>
    </>}
    {p.panel==='External services'&&<>
      <Text style={d.section}>Chat and speech</Text>
      <Text style={d.subtitle}>A configured online service can receive your message and recent context. Android speech recognition may send audio to its provider. Use Temporary chat for local text only.</Text>
      <Action title="Online help and privacy" icon={Activity} onPress={p.engine}/>
      <Action title="Voice and language" icon={AudioLines} onPress={p.voice}/>
      <Text style={d.section}>Search and travel</Text>
      <Text style={d.subtitle}>Public questions send search terms to Mwmbl and, if needed, Wiby. Arman reads public pages directly. Explicit Wikipedia requests go to Wikipedia. Headlines check BBC News and The Guardian together. Topic filtering happens on this phone. Spoken web and flight searches can open Google with your query, cities, dates, times and traveller count. You can interrupt the spoken summary to stop the handoff. Typed searches wait for review.</Text>
      <Text style={d.subtitle}>With overlay access, the Full edition can keep the floating shortcut available. Arman does not read payment details or confirm a purchase from the browser.</Text>
      <Text style={d.section}>Mail and accounts</Text>
      <Text style={d.subtitle}>Connecting a mailbox lets Arman request messages. A sent message can remain with the provider after you disconnect.</Text>
      <Action title="Manage accounts" icon={ShieldCheck} onPress={p.accounts}/>
    </>}
    {p.panel==='Action approvals'&&<>
      <Text style={d.section}>Calls and messages</Text>
      <Text style={d.subtitle}>Check the recipient and the draft before you continue. An app opening does not prove a message arrived.</Text>
      <Text style={d.section}>Meeting reminders</Text>
      <Text style={d.subtitle}>Check the meeting and alert time. Changing an event can invalidate a pending reminder. Review earlier alerts in Reminders.</Text>
      <Text style={d.section}>Payment and tickets</Text>
      <Text style={d.subtitle}>Arman cannot charge a payment method or issue tickets in this build.</Text>
      <Action title="Review notification privacy" icon={Bell} onPress={()=>p.open('Notifications')}/>
    </>}
  </Sheet>;
}
const s=StyleSheet.create({
  choice:{minHeight:68,padding:14,borderRadius:18,backgroundColor:c.surface,borderColor:c.line,borderWidth:1,flexDirection:'row',alignItems:'center',gap:12}
});
