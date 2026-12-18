import {NativeModules,Linking} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as FS from 'expo-file-system/legacy';
import {newFile,editDraft,readOffer,webTarget,revision,type Creation} from './companionLogic';

const api=NativeModules.ArmanApps;
const scope='voice.workspace.v1';
type State={last?:Creation;pending?:Creation;until?:number;folder?:string;busy?:boolean;product?:{url:string;time:number}};
export async function companionTurn(s:State,input:string,hinglish:boolean):Promise<string|undefined>{
  const q=input.trim(),cmd=q.replace(/[.!?]+$/,'');
  if((s.until??0)<Date.now()){s.pending=undefined;s.last=undefined;s.folder=undefined}
  const pick=(a:string,b:string)=>hinglish?b:a;
  const rule=/^(?:when |next time )(.{1,60}?) (?:next )?(?:messages|texts)(?: me)?(?: on whatsapp)?[, ]+(?:auto[- ]?reply|reply automatically)(?: with)?[, ]+(.{1,500})$/i.exec(q);
  const act=rule?'review':/^enable this auto reply$/i.test(cmd)?'enable':/^(?:stop|cancel|disable) auto ?repl(?:y|ies)$/i.test(cmd)?'stop':/^auto ?reply status$/i.test(cmd)?'status':null;
  if(act){
    try{return await api.automaticReply(act,rule?.[1].trim()||'',rule?.[2].trim()||'')}
    catch(e:any){return e?.message||'Check WhatsApp reply permissions.'}
  }
  if(/^forget (?:my )?workspace$/i.test(cmd)){
    const value=await SecureStore.getItemAsync(scope);
    if(value)await api.releaseWorkspace(value);
    await SecureStore.deleteItemAsync(scope);
    s.pending=s.last=undefined;s.folder=undefined;
    return 'I disconnected this workspace.';
  }
  if(/^choose (?:a |my |the )?(?:workspace|working folder|save folder)$/i.test(cmd)){
    const r=await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if(!r.granted)return 'Folder selection cancelled. No new access was saved.';
    const prior=await SecureStore.getItemAsync(scope);
    await SecureStore.setItemAsync(scope,r.directoryUri);
    if(prior&&prior!==r.directoryUri)await api.releaseWorkspace(prior).catch(()=>{});
    return s.pending?'Folder connected. Say “save here” or name a folder inside it.':'Workspace connected. You can open a folder or create a document here.';
  }
  if(s.pending&&/^(?:cancel|discard draft|never mind)$/i.test(cmd)){s.pending=undefined;return 'I discarded the unsaved draft.'}
  const next=revision(q)??newFile(q);
  if(next){
    s.pending=next;s.until=Date.now()+600000;s.folder=undefined;
    if(next.source)return pick('I’ll edit a copy of '+next.source+'. Where should I save it? Say “save here” or “save in” and a folder name.',next.source+' ki nayi copy banaunga. Kahan save karun?');
    return pick('I prepared '+next.name+'. Where should I save it? Say “save here”, “save in” and a folder name, or “create folder” and a name.',next.name+' ready hai. Kahan save karun? Naya folder bhi bana sakta hoon.');
  }
  const current=s.pending??s.last;
  if(current){
    const edit=editDraft(current,q);
    if(edit){
      s.pending=s.pending?edit:{...edit,name:edit.name.replace(/ \(revision \d+\)$/,'')+' (revision '+Date.now().toString().slice(-6)+')'};
      s.until=Date.now()+600000;
      return pick('Draft updated. Where should I save the new copy?','Draft update ho gaya. Nayi copy kahan save karun?');
    }
  }
  const open=/^(?:find|open|show me)(?: my| the)? (folder|file|document|pdf|workbook) (.{1,120})$/i.exec(cmd);
  const make=/^(?:create|make)(?: a| new)* folder(?: named| called)? (.{1,90})$/i.exec(cmd);
  const save=s.pending&&/^(?:save(?: it)? (?:here|in (?:the folder )?(.+))|yahin save kar do|(.+?) mein save kar do)$/i.exec(cmd);
  const reopen=s.last&&/^open (?:it|the saved file|that file)$/i.test(cmd);
  if(open||save||make||reopen){
    const tree=await SecureStore.getItemAsync(scope);
    if(!tree)return pick('Say “choose workspace” and select a folder once. I can search and save inside it.','Pehle “choose workspace” bolo aur folder select karo. Phir main uske andar kaam kar sakta hoon.');
    if(s.busy)return 'I’m still working on the previous file.';
    s.busy=true;
    try{
      if(open||reopen){
        const suffix=({pdf:'.pdf',workbook:'.xlsx',document:'.docx'} as Record<string,string>)[open?.[1].toLowerCase()??'']||'';
        const name=open?open[2]+(open[2].toLowerCase().endsWith(suffix)?'':suffix):s.last!.name+'.'+s.last!.type;
        const folder=!!open&&open[1].toLowerCase()==='folder';
        await api.prepareHandoff();
        return await api.voiceFile(tree,folder?'folder':'file',name,'Workspace','');
      }
      if(make){
        const name=await api.voiceFile(tree,'mkdir',make[1],'Workspace','');
        s.folder=name;s.until=Date.now()+600000;
        return 'Created '+name+'.'+(s.pending?' Say “save here” to use it.':'');
      }
      if(save&&s.pending){
        const d=s.pending,folder=save[1]||save[2]||s.folder||'Workspace';
        const saved:string=await api.voiceFile(tree,d.source?'revise:'+d.source:'save',d.name+'.'+d.type,folder,d.body);
        s.last={...d,name:saved.slice(0,saved.lastIndexOf('.'))};s.pending=undefined;s.folder=folder;s.until=Date.now()+600000;
        return pick('Saved and checked '+saved+' in '+folder+'.',saved+' ko '+folder+' mein save karke check kar liya.');
      }
    }finally{s.busy=false}
  }
  const product=/^check (?:the )?(?:offer|price) (https:\/\/(?:www\.)?(?:amazon\.in|flipkart\.com)\/[^\s\\]+)$/i.exec(q);
  if(product){
    s.product=undefined;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try{
      const res=await fetch(product[1],{credentials:'omit',redirect:'error',signal:controller.signal});
      if(!res.ok||Number(res.headers.get('content-length')??0)>3500000||!res.headers.get('content-type')?.includes('text/html')||res.url&&new URL(res.url).hostname!==new URL(product[1]).hostname)throw Error();
      const value=readOffer((await res.text()).slice(0,3500000));
      if(!value)throw Error();
      s.product={url:product[1],time:Date.now()};
      return 'At '+new Date().toLocaleTimeString()+' the product page listed '+value.name+' at ₹'+value.price.toLocaleString('en-IN')+'. Checkout may differ. Shall I show you the offer?';
    }catch{return 'I couldn’t verify a current price from that page. I won’t guess.'}finally{clearTimeout(timer)}
  }
  if(s.product&&Date.now()-s.product.time<120000&&/^(?:yes|show (?:me|it)(?: to me)?|open (?:the )?offer|dikhao|haan dikhao)$/i.test(cmd)){
    const link=s.product.url;s.product=undefined;await api.prepareHandoff();await Linking.openURL(link);
    return pick('I opened the product page.','Product page khol diya.');
  }
  s.product=undefined;
  const target=webTarget(q);
  if(target){
    await api.prepareHandoff();await Linking.openURL(target.url);
    return pick('Opened '+target.title+'. I haven’t verified prices or availability.',target.title+' khol diya. Price aur availability abhi verify nahi hui.');
  }
}
