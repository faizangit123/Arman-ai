import React,{useRef,useState} from 'react';
import {Keyboard,NativeModules,Platform,Text,TextInput,View} from 'react-native';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {design} from './design';
import {openDatabase} from './assistant';
import {packNotes,unpackNotes} from './noteArchive';

export function NoteTransfer({busyChanged}:{busyChanged:(b:boolean)=>void}){
  const [mode,setMode]=useState<'export'|'import'|null>(null);
  const [rows,setRows]=useState<string[]>([]),[limit,show]=useState(5);
  const [password,write]=useState(''),[repeat,confirm]=useState('');
  const [busy,setBusy]=useState(false),[message,report]=useState('');
  const lock=useRef(false);
  function reset(){
    setMode(null);write('');confirm('');setRows([]);show(5);report('');
  }
  async function run(task:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);busyChanged(true);report('');Keyboard.dismiss();
    try{await task();}
    catch{report('Unable to complete this step. Check the file, passphrase and storage access.');}
    finally{setBusy(false);busyChanged(false);lock.current=false;}
  }
  async function startExport(){
    reset();
    const data=await (await openDatabase()).getAllAsync<{body:string}>('SELECT body FROM memory ORDER BY id LIMIT 501');
    if(!data.length){report('There are no saved notes to export.');return;}
    if(data.length>500){report('The file limit is 500 notes. No file was created.');return;}
    setRows(data.map(row=>row.body));setMode('export');
  }
  async function pick(){
    const files=NativeModules.ArmanNotesFile;
    const secret=password;write('');confirm('');
    if(mode==='export'){
      const done=await files.write(packNotes(rows),secret);
      reset();report(done?'Encrypted notes file written. Keep the passphrase separately.':'Export cancelled.');
    }else{
      const result=await files.read(secret);
      if(result===null){reset();report('Import cancelled.');return;}
      setRows(unpackNotes(result));
    }
  }
  async function merge(){
    const db=await openDatabase();
    let added=0;
    await db.withExclusiveTransactionAsync(async tx=>{
      for(const note of rows){
        const result=await tx.runAsync('INSERT OR IGNORE INTO memory(body) VALUES (?)',note);
        added+=result.changes;
      }
    });
    const skipped=rows.length-added;
    reset();report('Added '+added+(added===1?' note.':' notes.')+' Skipped '+skipped+(skipped===1?' existing note.':' existing notes.'));
  }
  const importing=mode==='import',preview=importing&&rows.length>0;
  if(Platform.OS!=='android'||Number(Platform.Version)<26||!NativeModules.ArmanNotesFile)
    return <Text style={d.muted}>Protected note files require the Android 8 or newer app with file support.</Text>;
  const field={minHeight:50,padding:14,borderRadius:16,color:design.color.text,fontSize:16,backgroundColor:design.color.raised};
  return <View style={{gap:10}}>
    <Text accessibilityRole="header" style={d.section}>Protected notes file</Text>
    <Text style={d.subtitle}>Includes saved notes only. Chat, travel settings, accounts and other memories stay separate. Choose a local folder in Android.</Text>
    {!mode?<><Action title="Export saved notes" disabled={busy} onPress={()=>void run(startExport)}/>
      <Action title="Import notes" disabled={busy} onPress={()=>{reset();setMode('import');}}/></>:<>
      {!!rows.length&&<View style={{gap:8,padding:14,borderRadius:18,backgroundColor:design.color.surface}}>
        <Text style={d.label}>{rows.length} {rows.length===1?'note':'notes'} to {preview?'review':'export'}</Text>
        {rows.slice(0,limit).map((note,i)=><Text key={i} selectable style={d.subtitle}>{i+1}. {note}</Text>)}
        {rows.length>limit&&<Action title="Show more notes" onPress={()=>show(n=>n+10)}/>}
      </View>}
      {preview?<><Text style={d.muted}>New notes will be added. Identical notes will be skipped. Existing notes will stay unchanged.</Text>
        <Action primary title="Add notes to this phone" disabled={busy} onPress={()=>void run(merge)}/></>:<>
        <Text style={d.muted}>{importing?'Enter the file passphrase. You will see a preview before anything is added.':'Use at least 12 characters. A lost passphrase cannot be recovered.'}</Text>
        <TextInput style={field} secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!busy} accessibilityLabel="File passphrase" placeholder="File passphrase" placeholderTextColor={design.color.secondary} maxLength={128} value={password} onChangeText={write}/>
        {!importing&&<TextInput style={field} secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!busy} accessibilityLabel="Repeat passphrase" placeholder="Repeat passphrase" placeholderTextColor={design.color.secondary} maxLength={128} value={repeat} onChangeText={confirm}/>}
        <Action primary title={importing?'Choose file to preview':'Choose where to save'} disabled={busy||password.trim().length<12||(!importing&&password!==repeat)} onPress={()=>void run(pick)}/>
      </>}
      <Action title="Cancel" disabled={busy} onPress={reset}/>
    </>}
    {(busy||!!message)&&<Text style={d.subtitle} accessibilityLiveRegion="polite">{busy?'Working on this phone…':message}</Text>}
  </View>;
}
