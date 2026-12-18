import {VoiceArt} from './VoiceArt';
import React,{useCallback,useEffect,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,View} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import {CalendarDays,ChevronRight,Activity} from './icons';
import {design} from './design';
import {inspectWatch,lastWatch,readDesk,setWatch,watchEnabled,type Desk,type DeskItem} from './deskSources';
import {subscribeGoals} from './goalRunner';

const c=design.color;
type Props={expanded:boolean;open:()=>void;close:()=>void;select:(row:DeskItem)=>void;routines:()=>void};
export function PersonalDesk({expanded,open,close,select,routines}:Props){
  const [data,setData]=useState<Desk>(),[error,issue]=useState(''),[revision,refresh]=useState(0);
  const [enabled,enable]=useState(false),[saving,busy]=useState(false),[last,setLast]=useState<{checked:number;brief:string}|null>(null);
  const [showAll,expand]=useState<string[]>([]);
  const reload=useCallback(()=>refresh(n=>n+1),[]);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>;
    const unsub=subscribeGoals(()=>{clearTimeout(timer);timer=setTimeout(reload,850);});
    const active=AppState.addEventListener('change',state=>{if(state==='active')reload();});
    const clock=setInterval(()=>{if(AppState.currentState==='active')reload();},60000);
    return ()=>{clearInterval(clock);clearTimeout(timer);active.remove();unsub();};
  },[reload]);
  useEffect(()=>{
    let live=true;
    const handle=requestIdleCallback(()=>{void Promise.all([readDesk(),watchEnabled(),lastWatch()]).then(([desk,watch,prior])=>{
      if(live){setData(desk);enable(watch);setLast(prior);}
    }).catch(()=>{if(live)issue('Could not refresh the overview. Try again.');});},{timeout:1200});
    return ()=>{live=false;cancelIdleCallback(handle);};
  },[revision,expanded]);
  async function toggle(){
    busy(true);issue('');
    try{const active=await setWatch(!enabled);enable(active);if(active)await inspectWatch();reload();}
    catch(e){issue(e instanceof Error?e.message:'Could not update follow-ups.');}finally{busy(false);}
  }
  const featured=data?.items[0];
  if(!expanded)return <Pressable accessibilityRole="button" accessibilityLabel="Open personal overview" onPress={open} style={s.banner}>
    <Activity color={c.success} size={21}/><View style={s.content}><Text style={s.tag}>Personal overview</Text><Text numberOfLines={2} style={s.title}>{featured?.title??(data?'Your day at a glance':'Checking your day…')}</Text>
    {!!featured&&<Text style={s.detail} numberOfLines={2}>{featured.group} · {featured.detail}</Text>}</View><ChevronRight size={18} color={c.accent}/></Pressable>;
  return <Sheet fullHeight title="Personal overview" close={close}>
    <VoiceArt size={144} phase="Welcome"/>
    <View style={s.heading}><Activity color={c.success} size={24}/><Text style={s.hero}>Your day in focus</Text></View>
    {data&&<Text style={s.detail}>Checked {new Date(data.checked).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</Text>}
    {(['Needs attention','In progress','Coming up','Completed'] as const).map(group=>{
      const rows=data?.items.filter(r=>r.group===group)??[];
      return rows.length>0&&<View key={group} style={s.section}><Text accessibilityRole="header" style={s.tag}>{group} · {rows.length}</Text>
        {(showAll.includes(group)?rows:rows.slice(0,3)).map(row=><Pressable accessibilityRole="button" key={row.key} onPress={()=>select(row)} style={s.row}>
          {row.meeting?<CalendarDays color={c.accent} size={20}/>:<View style={[s.dot,{backgroundColor:group==='Needs attention'?c.warning:c.success}]}/>}
          <View style={s.content}><Text style={s.title}>{row.title}</Text><Text style={s.detail}>{row.detail}</Text></View><ChevronRight size={16} color={c.secondary}/></Pressable>)}
        {rows.length>3&&<Action title={showAll.includes(group)?'Show fewer':'Show all '+rows.length} onPress={()=>expand(old=>old.includes(group)?old.filter(g=>g!==group):[...old,group])}/>}</View>;
    })}
    {data&&!data.items.length&&<Text style={s.detail}>No upcoming items or saved goals in the available sources.</Text>}
    {!!data?.issues.length&&<Text style={s.detail}>{data.issues.join(' · ')}</Text>}
    <Text accessibilityRole="header" style={s.tag}>Automatic follow-ups</Text>
    <Action title="Scheduled briefings" detail="Choose what Arman checks and saves each day" onPress={routines}/>
    <Text style={s.detail}>Android can check goals, calendar conflicts, saved commitments, reminders and mail task status about every 30 minutes. Alerts respect quiet hours. Calls and messages keep their approval step.</Text>
    <Action title={enabled?'Turn off automatic follow-ups':'Enable automatic follow-ups'} disabled={saving} onPress={()=>void toggle()}/>
    {last&&<><Text style={s.tag}>Last automatic check · {new Date(last.checked).toLocaleString()}</Text><Text selectable style={s.detail}>{last.brief}</Text></>}
    <Action title="Refresh overview" disabled={saving} onPress={reload}/>
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.detail}>{error}</Text>}
  </Sheet>;
}
const s=StyleSheet.create({banner:{backgroundColor:c.surface,borderRadius:24,padding:16,flexDirection:'row',alignItems:'center',gap:12,marginVertical:8},heading:{flexDirection:'row',alignItems:'center',gap:10},hero:{fontSize:27,color:c.text,fontWeight:'600',flexShrink:1},tag:{fontSize:14,fontWeight:'700',color:c.success},section:{gap:6},row:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:c.surface,borderRadius:18,padding:15,minHeight:62},content:{flex:1,gap:4},title:{color:c.text,fontSize:17,fontWeight:'600'},detail:{color:c.secondary,fontSize:15,lineHeight:21},dot:{width:9,height:9,borderRadius:5}});
