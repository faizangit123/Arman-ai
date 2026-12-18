import React,{useEffect,useRef,useState} from 'react';
import {Alert,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action,Sheet} from './AssistantUI';
import {Bell,NotebookPen,Plus} from './icons';
import {design} from './design';
import {d} from './Dashboard';
import {deleteList,describeList,listSummaries,reviseItem,saveList,selectList,setItemDone,type ListItem,type PersonalList,type ListSummary} from './checklists';

export function ChecklistScreen({close,seed,remind,read,initialId}:{close:()=>void;seed?:string;initialId?:number;remind:(body:string)=>void;read:(text:string)=>void}){
  const [rows,setRows]=useState<ListSummary[]>([]),[list,select]=useState<PersonalList|null>(null);
  const [editor,edit]=useState(seed!==undefined),[name,title]=useState(''),[input,write]=useState(seed??''),[extra,add]=useState('');
  const [issue,setIssue]=useState(''),[busy,setBusy]=useState(false),[openOnly,filter]=useState(false);
  const [manage,setManage]=useState(false),[editingItem,setEditingItem]=useState<ListItem|null>(null),[revision,revise]=useState('');
  const locked=useRef(false),live=useRef(true);
  async function work(fn:()=>Promise<void>){
    if(locked.current)return;locked.current=true;setBusy(true);setIssue('');
    try{await fn();}catch(e){if(live.current)setIssue(e instanceof Error?e.message:'Could not update this checklist.');}
    finally{locked.current=false;if(live.current)setBusy(false);}
  }
  useEffect(()=>{live.current=true;void work(async()=>{
    const loaded=await listSummaries();if(live.current)setRows(loaded);
    if(initialId){const selected=await selectList(initialId);if(live.current)select(selected);}
  });return ()=>{live.current=false;};},[]);
  function leaveEditor(){if(seed!==undefined)close();else{edit(false);write('');title('');}}
  function back(){
    if(busy)return;
    if(manage){if(editingItem){setEditingItem(null);revise(list?.name??'');}else setManage(false);return;}
    if(editor){
      if(name.trim()||input.trim())Alert.alert('Discard checklist draft?','Saved checklists will stay on this phone.',[{text:'Keep editing',style:'cancel'},{text:'Discard',onPress:leaveEditor}]);
      else leaveEditor();return;
    }
    if(list){select(null);add('');filter(false);void work(async()=>setRows(await listSummaries()));}else close();
  }
  const done=list?.items.filter(i=>i.done).length??0;
  return <Sheet fullHeight title={editor?'New checklist':manage?(editingItem?'Edit item':'Manage checklist'):list?.name??'My checklists'} close={back}>
    {!!issue&&<Text style={s.error} accessibilityLiveRegion="polite">{issue}</Text>}
    {editor?<><Text style={d.section}>Name</Text><TextInput style={s.field} accessibilityLabel="Checklist name" value={name} onChangeText={title} maxLength={100} placeholder="Trip to Mumbai" placeholderTextColor={design.color.secondary}/>
      <Text style={d.section}>Items</Text><TextInput style={[s.field,s.editor]} multiline accessibilityLabel="Checklist items" placeholder="One item per line" placeholderTextColor={design.color.secondary} value={input} onChangeText={write} maxLength={24000}/>
      <Action primary icon={NotebookPen} title="Save checklist" disabled={busy||!name.trim()} onPress={()=>void work(async()=>{select(await saveList(name,input.split('\n')));edit(false);write('');title('');})}/></>:
      list&&manage?<><Text style={d.section}>{editingItem?'Item wording':'Checklist name'}</Text>
      <TextInput style={s.field} accessibilityLabel={editingItem?'Edit item wording':'Edit checklist name'} value={revision} onChangeText={revise} maxLength={editingItem?300:100}/>
      <Action primary title="Save changes" disabled={busy||!revision.trim()} onPress={()=>void work(async()=>{
        if(editingItem){select(await reviseItem(list.id,editingItem,revision));setEditingItem(null);revise(list.name);}
        else{select(await saveList(revision,[],list.id));setManage(false);}
      })}/>
      {editingItem?<Action title="Remove item" disabled={busy} onPress={()=>Alert.alert('Remove this item?',editingItem.body,[{text:'Keep',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>void work(async()=>{select(await reviseItem(list.id,editingItem,null));setEditingItem(null);revise(list.name);})}])}/>:
        <><Text style={d.section}>Edit items</Text>{list.items.map(item=><Action key={item.id} title={item.body} onPress={()=>{setEditingItem(item);revise(item.body);}}/>)}
        <Action title="Delete checklist" disabled={busy} onPress={()=>Alert.alert('Delete '+list.name+'?', 'This removes its saved items. Previously scheduled reminders keep their own schedule.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void work(async()=>{await deleteList(list);setRows(await listSummaries());select(null);setManage(false);filter(false);add('');})}])}/></>}
      </>:list?<><View style={s.progress}><Text style={d.section}>{done} of {list.items.length} complete</Text><View style={s.track}><View style={[s.fill,{width:(100*done/Math.max(1,list.items.length))+'%' as `${number}%`}]}/></View></View>
      <View style={s.tabs}>{['All items','Remaining'].map((label,i)=><Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:openOnly===!!i}} style={[s.tab,openOnly===!!i&&s.active]} onPress={()=>filter(!!i)}><Text style={d.label}>{label}</Text></Pressable>)}</View>
      {list.items.filter(i=>!openOnly||!i.done).map(item=><View style={s.row} key={item.id}>
        <Pressable accessibilityRole="checkbox" accessibilityLabel={item.body} accessibilityState={{checked:!!item.done,disabled:busy}} disabled={busy}
          style={s.check} onPress={()=>void work(async()=>select(await setItemDone(list.id,item.id,!item.done)))}><Text style={[s.box,item.done?{color:design.color.success}:null]}>{item.done?'☑':'□'}</Text><Text style={[s.body,item.done?{textDecorationLine:'line-through',color:design.color.secondary}:null]}>{item.body}</Text></Pressable>
        {!item.done&&<Pressable accessibilityRole="button" accessibilityLabel={'Remind me about '+item.body} style={s.bell} disabled={busy} onPress={()=>remind(item.body)}><Bell color={design.color.accent} size={18}/></Pressable>}</View>)}
      {openOnly&&done===list.items.length&&<Text style={d.subtitle}>No remaining items.</Text>}
      <TextInput style={s.field} accessibilityLabel="New checklist item" value={extra} onChangeText={add} placeholder="Add an item" placeholderTextColor={design.color.secondary} maxLength={300}/>
      <Action title="Add item" icon={Plus} disabled={busy||!extra.trim()} onPress={()=>void work(async()=>{select(await saveList(list.name,[extra],list.id));add('');})}/>
      <Action title="Read checklist aloud" onPress={()=>read(describeList(list))}/>
      <Action title="Manage checklist" disabled={busy} onPress={()=>{setManage(true);setEditingItem(null);revise(list.name);}}/>
      </>:<><Action primary icon={Plus} title="New checklist" disabled={busy} onPress={()=>edit(true)}/>
        {!rows.length&&<Text style={d.subtitle}>{busy?'Reading your checklists…':'Keep a list here, or ask Arman to make one in conversation.'}</Text>}
        {rows.map(row=><Action key={row.id} icon={NotebookPen} title={row.name} detail={row.finished+' of '+row.total+' complete'} disabled={busy} onPress={()=>void work(async()=>select(await selectList(row.id)))}/>)}</>}
  </Sheet>;
}
const s=StyleSheet.create({field:{minHeight:50,color:design.color.text,fontSize:17,padding:14,borderRadius:16,backgroundColor:design.color.raised},editor:{minHeight:154,textAlignVertical:'top'},error:{color:design.color.warning,fontSize:16},
  progress:{padding:18,gap:12,borderRadius:20,backgroundColor:design.color.raised},track:{height:5,borderRadius:4,backgroundColor:design.color.line},fill:{height:5,borderRadius:4,backgroundColor:design.color.success},
  tabs:{flexDirection:'row',gap:6},tab:{minHeight:48,justifyContent:'center',borderRadius:16,paddingHorizontal:14},active:{backgroundColor:design.color.tint},
  row:{flexDirection:'row',alignItems:'center',borderBottomColor:design.color.line,borderBottomWidth:StyleSheet.hairlineWidth},check:{flex:1,minHeight:58,flexDirection:'row',alignItems:'center',gap:12,padding:6},box:{fontSize:25,color:design.color.secondary},body:{flex:1,color:design.color.text,fontSize:17,lineHeight:24},bell:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'}});
