import React,{useEffect,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import {listFacts,type StoredFact} from './factStore';
import {Action} from './AssistantUI';
import {d} from './Dashboard';
import {design} from './design';

export function MemoryLibrary({ask}:{ask:(request:string)=>void}){
  const [items,setItems]=useState<StoredFact[]>([]),[query,search]=useState('');
  const [error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [editing,edit]=useState<number|null>(null),[draft,setDraft]=useState('');
  useEffect(()=>{
    let mounted=true;setLoading(true);
    void listFacts(query).then(rows=>{if(mounted){setItems(rows);setError('');}}).catch(()=>{if(mounted)setError('Could not read your saved memories.');}).finally(()=>{if(mounted)setLoading(false);});
    return ()=>{mounted=false;};
  },[query]);
  const field={minHeight:48,fontSize:16,borderRadius:16,padding:12,color:design.color.text,backgroundColor:design.color.raised};
  return <View style={{gap:12}}>
    <TextInput accessibilityLabel="Search memories" placeholder="Search your memories" placeholderTextColor={design.color.secondary} style={field} value={query} onChangeText={search}/>
    {error || loading || !items.length?<Text style={d.subtitle}>{error || (loading?'Reading memories…':query?'No matching memories.':'Preferences, places and commitments you choose to remember appear here.')}</Text>:null}
    {items.map(item=><View key={item.id} style={{backgroundColor:design.color.raised,borderRadius:20,padding:16,gap:8}}>
      <Text style={d.muted}>{item.kind} · {new Date(item.created).toLocaleDateString()}</Text>
      <Text selectable style={d.subtitle}>{item.source}</Text>
      {!!item.due && <Text style={d.muted}>Due {new Date(item.due).toLocaleString()}</Text>}
      {editing===item.id?<><TextInput accessibilityLabel="Revised memory" multiline style={field} maxLength={480} value={draft} onChangeText={setDraft}/>
        <Action title="Review change" disabled={!draft.trim()} onPress={()=>ask('Edit memory '+item.id+' to '+draft.trim())}/><Action title="Keep original" onPress={()=>edit(null)}/></>:
        <><Action title="Edit memory" onPress={()=>{edit(item.id);setDraft(item.source);}}/><Action title="Forget memory" onPress={()=>ask('Forget memory '+item.id)}/></>}
    </View>)}
  </View>;
}
