import {NativeModules} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as FS from 'expo-file-system/legacy';
import {travelBudget,travelBudgetEmpty,saveInNewFolder} from './travelBudget';
import {checkPage,describePrices,priceRequest,type Evidence} from './marketplace';
import {newFile,editDraft,webTarget,revision,type Creation} from './companionLogic';

const api=NativeModules.ArmanApps;
const scope='voice.workspace.v1';
type State={saved?:{id:string;tree:string;name:string;checksum:string};last?:Creation;pending?:Creation;until?:number;folder?:string;busy?:boolean;products?:Evidence[];checking?:AbortController};
export async function companionTurn(s:State,input:string,hinglish:boolean):Promise<string|undefined>{
  const q=input.trim(),cmd=q.replace(/[.!?]+$/,'');
  if(s.busy)return "I’m still working on the previous file.";
  if((s.until??0)<Date.now()){s.pending=undefined;s.last=undefined;s.folder=undefined;s.saved=undefined}
  const pick=(a:string,b:string)=>hinglish?b:a;
  const previous=s.products;
  s.products=undefined;
  s.checking?.abort();
  s.checking=undefined;
  const pages=priceRequest(q);
  if(pages){
    if(!pages.length)return 'Use one public Amazon India or Flipkart product link, or compare one link from each store.';
    const controller=new AbortController();
    s.checking=controller;
    const timer=setTimeout(()=>controller.abort(),10000);
    try{
      const rows=await Promise.all(pages.map(page=>checkPage(page,controller.signal)));
      if(s.checking!==controller)return 'I stopped the price check.';
      s.products=rows;
      return describePrices(rows);
    }finally{
      if(s.checking===controller)s.checking=undefined;
      clearTimeout(timer);
    }
  }
  if(previous){
    const choice=/^(?:show|open) (?:me )?(?:the )?(amazon|flipkart|first|second|pehla|doosra)(?: one| page| offer)?$/i.exec(cmd)?.[1].toLowerCase();
    const generic=/^(?:yes|show (?:me|it)(?: to me)?|open (?:the )?(?:offer|page)|dikhao|haan dikhao)$/i.test(cmd);
    if(choice||generic){
      if(previous.some(row=>Date.now()<row.time||Date.now()-row.time>=120000))return 'That price check expired. Please check the links again.';
      const selected=generic?(previous.length===1?previous[0]:undefined):
        choice==='first'||choice==='pehla'?previous[0]:choice==='second'||choice==='doosra'?previous[1]:
        previous.find(row=>row.site.toLowerCase()===choice);
      if(!selected){
        s.products=previous;
        return 'Which page? Say '+previous.map(row=>'“show '+row.site+'”').join(' or ')+'.';
      }
      await api.openWebsite(selected.url);
      return pick('Opened the '+selected.site+' page. Confirm the final total and eligibility there.',selected.site+' khol diya. Final price aur eligibility wahin check karein.');
    }
  }
  const rule=/^(?:when |next time )(.{1,60}?) (?:next )?(?:messages|texts)(?: me)?(?: on whatsapp)?[, ]+(?:auto[- ]?reply|reply automatically)(?: with)?[, ]+(.{1,500})$/i.exec(q);
  const act=rule?'review':/^enable this auto reply$/i.test(cmd)?'enable':/^(?:stop|cancel|disable) auto ?repl(?:y|ies)$/i.test(cmd)?'stop':/^auto ?reply status$/i.test(cmd)?'status':null;
  if(act){
    try{return await api.automaticReply(act,rule?.[1].trim()||'',rule?.[2].trim()||'')}
    catch(e:any){return e?.message||'Check WhatsApp reply permissions.'}
  }
  const forget=/^forget (?:my )?workspace$/i.test(cmd);
  const choose=/^choose (?:a |my |the )?(?:workspace|working folder|save folder)$/i.test(cmd);
  if(forget||choose){
    s.busy=true;
    try{
      const prior=await SecureStore.getItemAsync(scope);
      if(forget){
        if(prior)await api.releaseWorkspace(prior);
        await SecureStore.deleteItemAsync(scope);
        s.pending=s.last=undefined;s.folder=undefined;s.saved=undefined;
        return 'I disconnected this workspace.';
      }
      const r=await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if(!r.granted)return 'Folder selection cancelled. No new access was saved.';
      try{await SecureStore.setItemAsync(scope,r.directoryUri);}
      catch(error){
        if(prior!==r.directoryUri)await api.releaseWorkspace(r.directoryUri).catch(()=>{});
        throw error;
      }
      if(prior!==r.directoryUri){
        s.saved=undefined;s.last=undefined;s.folder=undefined;
        if(prior)await api.releaseWorkspace(prior).catch(()=>{});
        // A same-named source in another tree is a different document.
        if(prior&&s.pending?.source){
          s.pending=undefined;
          return 'Workspace changed. Tell me which document to edit in the new folder.';
        }
      }
      if(s.pending&&(s.until??0)<Date.now())s.pending=undefined;
      return s.pending?'Folder connected. Say “save here” or name a folder inside it.':'Workspace connected. You can open a folder or create a document here.';
    }finally{s.busy=false}
  }
  if(s.pending&&/^(?:cancel|discard draft|never mind)$/i.test(cmd)){s.pending=undefined;return 'I discarded the unsaved draft.'}
  const createFolder=saveInNewFolder(cmd);
  const budget=createFolder?undefined:travelBudget(cmd,s.pending??s.last,hinglish);
  if(budget){
    if(budget.draft){
      s.pending=budget.draft;s.until=Date.now()+600000;
      if(travelBudgetEmpty(budget.draft))s.folder=undefined;
    }
    return budget.message;
  }
  const next=revision(q)??newFile(q);
  if(next){
    s.pending=next;s.until=Date.now()+600000;s.folder=undefined;
    if(next.source)return pick('I’ll edit a copy of '+next.source+'. Where should I save it? Say “save here” or “save in” and a folder name.',next.source+' ki nayi copy banaunga. Kahan save karun?');
    return pick('I prepared '+next.name+'. Where should I save it? Say “save here”, “save in” and a folder name, or “create folder” and a name.',next.name+' ready hai. Kahan save karun? Naya folder bhi bana sakta hoon.');
  }
  const current=s.pending??s.last;
  if(current&&current.kind!=='travel'){
    const edit=editDraft(current,q);
    if(edit){
      s.pending=s.pending?edit:{...edit,name:edit.name.replace(/ \(revision \d+\)$/,'')+' (revision '+Date.now().toString().slice(-6)+')'};
      s.until=Date.now()+600000;
      return pick('Draft updated. Where should I save the new copy?','Draft update ho gaya. Nayi copy kahan save karun?');
    }
  }
  const open=/^(?:find|open|show me)(?: my| the)? (folder|file|document|pdf|workbook) (.{1,120})$/i.exec(cmd);
  const make=/^(?:create|make)(?: a| new)* folder(?: named| called)? (.{1,90})$/i.exec(cmd);
  if(createFolder&&!s.pending)return 'There is no unsaved draft. I did not create a folder.';
  const save=s.pending&&/^(?:save(?: it)? (?:here|in (?:the folder )?(.+))|yahin save kar do|(.+?) mein save kar do)$/i.exec(cmd);
  const reopen=s.saved&&/^(?:open|reopen) (?:it|the saved file|that file|the workbook|the saved copy)$/i.test(cmd);
  if((save||createFolder)&&s.pending&&travelBudgetEmpty(s.pending))
    return 'Give me at least one cost in rupees before saving, like “hotel 4800”.';
  if(open||save||make||reopen||createFolder){
    s.busy=true;
    try{
      const tree=await SecureStore.getItemAsync(scope);
      if(!tree)return pick('Say “choose workspace” and select a folder once. I can search and save inside it.','Pehle “choose workspace” bolo aur folder select karo. Phir main uske andar kaam kar sakta hoon.');
      if((s.until??0)<Date.now()&&(reopen||save||createFolder))
        return 'That draft or saved reference expired. Tell me the file name or start a new draft.';
      if(reopen&&s.saved){
        if(s.saved.tree!==tree)return 'That copy belongs to a different workspace.';
        try{
          return await api.voiceFile(tree,'reopen',s.saved.name,s.saved.checksum,s.saved.id);
        }catch(error:any){
          if(error?.code!=='OPEN'||s.last?.kind!=='travel')throw error;
          // Android checked every byte of the saved copy before requesting a viewer.
          const rows=s.last.body.split('\n').slice(1).flatMap(row=>{
            const [label,value]=row.split('\t');
            return value?[label+' ₹'+value]:[];
          });
          return 'I checked '+s.saved.name+' again. Android couldn’t open a viewer. '+rows.join(', ')+'.';
        }
      }
      if(open){
        const suffix=({pdf:'.pdf',workbook:'.xlsx',document:'.docx'} as Record<string,string>)[open?.[1].toLowerCase()??'']||'';
        const name=open[2]+(open[2].toLowerCase().endsWith(suffix)?'':suffix);
        const folder=!!open&&open[1].toLowerCase()==='folder';
        return await api.voiceFile(tree,folder?'folder':'file',name,'Workspace','');
      }
      if(make&&!createFolder){
        const name=await api.voiceFile(tree,'mkdir',make[1],'Workspace','');
        s.folder=name;s.until=Date.now()+600000;
        return 'Created '+name+'.'+(s.pending?' Say “save here” to use it.':'');
      }
      if((save||createFolder)&&s.pending){
        const d=s.pending,destination=createFolder||save?.[1]||save?.[2]||s.folder||'Workspace';
        const action=(createFolder?'create-and-save:':'verified:')+(d.source?'revise:'+d.source:'save');
        const result=await api.voiceFile(tree,action,d.name+'.'+d.type,destination,d.body);
        if(!result?.name||!result.folder||!result.id||!result.checksum)return 'I couldn’t verify that copy. Check your folder before saving again.';
        const {name:saved,folder,id,checksum}=result;
        s.saved={tree,id,name:saved,checksum};s.last=d;
        s.pending=undefined;s.folder=destination;s.until=Date.now()+600000;
        return pick('Saved and checked '+saved+' in '+folder+'.',saved+' ko '+folder+' mein save karke check kar liya.');
      }
    }catch(error:any){
      if(error?.code==='ACCESS'){
        return s.pending?'I need folder access again. Your draft is still here. Say “choose workspace”, then tell me where to save it.'
          :'I need folder access again. Say “choose workspace” and select the folder.';
      }
      throw error;
    }finally{s.busy=false}
  }
  // Route requests with travel details through the persisted review, even
  // when a legacy shortcut could also construct a web query.
  if(/^(?:open|check|find|search for) (?:train|railway|flight) tickets? (?:from|to)\b/i.test(cmd))return;
  const target=webTarget(q);
  if(target){
    await api.openWebsite(target.url);
    return pick('Opened '+target.title+'. I haven’t verified prices or availability.',target.title+' khol diya. Price aur availability abhi verify nahi hui.');
  }
}
