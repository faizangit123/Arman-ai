import React,{useEffect,useRef,useState} from 'react';
import {Alert,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {ChevronRight,FileText} from './icons';
import {Action,Sheet} from './AssistantUI';
import {openDatabase,remember} from './assistant';
import {design} from './design';
import {d} from './Dashboard';

type Note={id:number;body:string};
export function NoteBook({close,speak,canSpeak,remind,makeList}:{makeList:(body:string)=>void;remind:(body:string)=>void;close:()=>void;speak:(text:string)=>void;canSpeak:boolean}){
  const [query,search]=useState(''),[limit,more]=useState(30),[revision,reload]=useState(0);
  const [rows,setRows]=useState<Note[]>([]),[loading,setLoading]=useState(true),[issue,setIssue]=useState('');
  const [selected,select]=useState<Note|null>(null),[editing,edit]=useState(false),[body,write]=useState('');
  const [saving,setSaving]=useState(false),lock=useRef(false);
  useEffect(()=>{
    let active=true;setLoading(true);
    void openDatabase().then(db=>db.getAllAsync<Note>('SELECT id,substr(body,1,180) AS body FROM memory WHERE instr(lower(body),lower(?))>0 ORDER BY id DESC LIMIT ?',query.trim(),limit+1))
      .then(result=>{if(active)setRows(result);}).catch(()=>{if(active)setIssue('Could not read saved notes.');})
      .finally(()=>{if(active)setLoading(false);});return ()=>{active=false;};
  },[query,limit,revision]);
  async function open(id:number){
    try{
      const item=await (await openDatabase()).getFirstAsync<Note>('SELECT id,body FROM memory WHERE id=?',id);
      if(!item)throw Error('This note is no longer available.');
      select(item);write(item.body);edit(false);setIssue('');
    }catch(error){setIssue(error instanceof Error?error.message:'Could not open note.');}
  }
  function back(){
    if(lock.current)return;
    if(editing && body!==(selected?.body??'')){
      Alert.alert('Discard note edits?','Your last saved version stays on this phone.',[
        {text:'Keep editing',style:'cancel'},{text:'Discard edits',onPress:()=>{edit(false);write(selected?.body??'');}}]);return;
    }
    if(editing)edit(false);else if(selected)select(null);else close();
    setIssue('');
  }
  async function save(remove=false){
    if(lock.current)return;lock.current=true;setSaving(true);
    try{
      const db=await openDatabase(),text=body.trim();
      if(!selected){
        if(!text)throw Error('Enter a note first.');
        await remember(text);
        const item=await db.getFirstAsync<Note>('SELECT id,body FROM memory WHERE body=?',text);
        if(!item)throw Error('Could not verify the saved note.');
        select(item);write(item.body);
      }else{
        await db.withExclusiveTransactionAsync(async tx=>{
          const result=remove?await tx.runAsync('DELETE FROM memory WHERE id=? AND body=?',selected.id,selected.body):
            await tx.runAsync('UPDATE OR IGNORE memory SET body=? WHERE id=? AND body=?',text,selected.id,selected.body);
          if(result.changes!==1)throw Error('This note changed or the new text already exists. Reopen it to review.');
          const stored=await tx.getFirstAsync<Note>('SELECT id,body FROM memory WHERE id=?',selected.id);
          if(remove?stored!==null:stored?.body!==text)throw Error('Could not verify the change.');
        });
        select(remove?null:{...selected,body:text});write(remove?'':text);
      }
      edit(false);setIssue(remove?'Note deleted.':selected?'Note updated.':'Note saved.');reload(n=>n+1);
    }catch(error){setIssue(error instanceof Error?error.message:'Could not save this change.');}
    finally{lock.current=false;setSaving(false);}
  }
  return <Sheet fullHeight title={editing?(selected?'Edit note':'New note'):selected?'Note detail':'Saved notes'} close={back}>
    {!!issue&&<Text accessibilityLiveRegion="polite" style={d.subtitle}>{issue}</Text>}
    {editing?<><TextInput accessibilityLabel="Edit saved note" autoFocus multiline maxLength={4000} editable={!saving} value={body} onChangeText={write} placeholder="Write your note" placeholderTextColor={design.color.secondary} style={[s.field,s.editor]}/>
      <Action primary title={selected?'Save changes':'Save note'} disabled={saving||!body.trim()} onPress={()=>void save()}/><Action title="Cancel edit" disabled={saving} onPress={back}/></>:
      selected?<><Text selectable style={s.body}>{selected.body}</Text><Action primary title="Make a reminder" disabled={saving} onPress={()=>remind(selected.body)}/><Action title="Read aloud" disabled={!canSpeak||saving} onPress={()=>speak(selected.body)}/>
        <Action icon={FileText} title="Turn into a checklist" disabled={saving} onPress={()=>makeList(selected.body)}/>
        <Action title="Edit note" disabled={saving} onPress={()=>{edit(true);setIssue('');}}/>
        <Action title="Delete note" disabled={saving} onPress={()=>Alert.alert('Delete this note?',selected.body.slice(0,180),[{text:'Keep note',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void save(true)}])}/></>:
      <><TextInput accessibilityLabel="Search saved notes" placeholder="Search saved notes" placeholderTextColor={design.color.secondary} value={query} onChangeText={value=>{search(value);more(30);setIssue('');}} style={s.field}/>
        <Action primary title="New note" onPress={()=>{write('');edit(true);setIssue('');}}/>
        {loading?<Text style={d.subtitle}>Reading your notes…</Text>:rows.length===0?<Text style={d.subtitle}>{query?'No matching notes.':'Your saved notes will appear here.'}</Text>:rows.slice(0,limit).map(note=><Pressable key={note.id} accessibilityRole="button" accessibilityLabel={note.body} onPress={()=>void open(note.id)} style={s.row}>
          <FileText size={19} color={design.color.accent}/><Text numberOfLines={2} style={[s.body,{flex:1}]}>{note.body}</Text><ChevronRight size={18} color={design.color.secondary}/></Pressable>)}
        {rows.length>limit&&<Action title="Show more notes" onPress={()=>more(n=>n+30)}/>}
      </>}
  </Sheet>;
}
const s=StyleSheet.create({field:{backgroundColor:design.color.raised,color:design.color.text,padding:14,borderRadius:16,minHeight:48,fontSize:16},editor:{minHeight:144,lineHeight:24,textAlignVertical:'top'},body:{color:design.color.text,fontSize:16,lineHeight:24},row:{flexDirection:'row',gap:12,alignItems:'center',minHeight:60,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:design.color.line,paddingVertical:10}});
