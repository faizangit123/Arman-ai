import type {Observation} from './semanticReply';
import {NativeModules} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as FS from 'expo-file-system/legacy';
import {travelBudget,travelBudgetEmpty,saveInNewFolder} from './travelBudget';
import {newFile,editDraft,webTarget,revision,type Creation} from './companionLogic';

const api=NativeModules.ArmanApps;
const scope='voice.workspace.v1';
type State={uncertainFolder?:string;uncertain?:Creation;saved?:{id:string;tree:string;name:string;checksum:string};last?:Creation;pending?:Creation;until?:number;folder?:string;busy?:boolean};
type Result={fact:Observation;details?:string[]};
const problem=(state:'unverified'|'permission required'|'interrupted'='unverified',task='Workspace'):Result=>({fact:{kind:'failure',task,state}});
const missing=(field:string,details?:string[]):Result=>({fact:{kind:'clarification',field},details});
const status=(state:string,details?:string[]):Result=>({fact:{kind:'status',task:'Workspace',state},details});
export async function companionTurn(s:State,input:string|{workspace:'choose'|'forget'},hinglish:boolean,current:()=>boolean):Promise<Result|undefined>{
  const q=typeof input==='string'?input.trim():'',cmd=q.replace(/[.!?]+$/,'');
  if(s.busy||!current())return problem('interrupted');
  if((s.until??0)<Date.now()){s.uncertainFolder=undefined;s.pending=undefined;s.last=undefined;s.folder=undefined;s.saved=undefined;s.uncertain=undefined}

  const rule=/^(?:when |next time )(.{1,60}?) (?:next )?(?:messages|texts)(?: me)?(?: on whatsapp)?[, ]+(?:auto[- ]?reply|reply automatically)(?: with)?[, ]+(.{1,500})$/i.exec(q);
  const act=rule?'review':/^enable this auto reply$/i.test(cmd)?'enable':/^(?:stop|cancel|disable) auto ?repl(?:y|ies)$/i.test(cmd)?'stop':/^auto ?reply status$/i.test(cmd)?'status':null;
  if(act){
    try{
      // Native review and status text may contain message content. Keep it
      // visible as a private receipt and out of the generation context.
      const detail=await api.automaticReply(act,rule?.[1].trim()||'',rule?.[2].trim()||'');
      if(typeof detail!=='string'||!detail.trim())return problem('unverified','WhatsApp rule');
      return {fact:{kind:'status',task:'WhatsApp rule',state:act==='review'?'review required':'status available'},details:[detail]};
    }catch{return problem('unverified','WhatsApp rule');}
  }
  const forget=typeof input==='object'?input.workspace==='forget':/^forget (?:my )?workspace$/i.test(cmd);
  const choose=typeof input==='object'?input.workspace==='choose':/^choose (?:a |my |the )?(?:workspace|working folder|save folder)$/i.test(cmd);
  if(forget||choose){
    s.busy=true;
    try{
      const prior=await SecureStore.getItemAsync(scope);
      if(!current())return problem('interrupted');
      if(forget){
        if(prior)await api.releaseWorkspace(prior);
        await SecureStore.deleteItemAsync(scope);
        s.pending=s.last=undefined;s.folder=undefined;s.saved=undefined;s.uncertainFolder=undefined;
        if(await SecureStore.getItemAsync(scope))return problem();
        return status('disconnected');
      }
      const r=await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if(!r.granted)return problem('interrupted');
      try{await SecureStore.setItemAsync(scope,r.directoryUri);}
      catch(error){
        if(prior!==r.directoryUri)await api.releaseWorkspace(r.directoryUri).catch(()=>{});
        throw error;
      }
      if(await SecureStore.getItemAsync(scope)!==r.directoryUri)return problem();
      if(prior!==r.directoryUri){
        s.saved=undefined;s.last=undefined;s.folder=undefined;s.uncertainFolder=undefined;
        if(prior)await api.releaseWorkspace(prior).catch(()=>{});
        // A same-named source in another tree is a different document.
        if(prior&&s.pending?.source){
          s.pending=undefined;
          return missing('document name');
        }
      }
      if(s.pending&&(s.until??0)<Date.now())s.pending=undefined;
      return s.pending?missing('destination folder',[s.pending.name]):status('connected');
    }finally{s.busy=false}
  }
  if(s.pending&&/^(?:cancel|discard draft|never mind)$/i.test(cmd)){s.pending=undefined;return status('draft discarded');}
  const createFolder=saveInNewFolder(cmd);
  const budget=createFolder?undefined:travelBudget(cmd,s.pending??s.last,hinglish);
  if(budget){
    if(budget.draft){
      s.pending=budget.draft;s.until=Date.now()+600000;
      if(travelBudgetEmpty(budget.draft))s.folder=undefined;
    }
    if(!budget.draft||travelBudgetEmpty(budget.draft))return missing('budget amount in rupees');
    return missing('destination folder',[budget.draft.name,budget.draft.body]);
  }
  const next=revision(q)??newFile(q);
  if(next){
    s.pending=next;s.until=Date.now()+600000;s.folder=undefined;
    return missing('destination folder',[next.name,next.type]);
  }
  const draft=s.pending??s.last;
  if(draft&&draft.kind!=='travel'){
    const edit=editDraft(draft,q);
    if(edit){
      s.pending=s.pending?edit:{...edit,name:edit.name.replace(/ \(revision \d+\)$/,'')+' (revision '+Date.now().toString().slice(-6)+')'};
      s.until=Date.now()+600000;
      return missing('destination folder',[s.pending.name]);
    }
  }
  const open=/^(?:find|open|show me)(?: my| the)? (folder|file|document|pdf|workbook) (.{1,120})$/i.exec(cmd);
  const make=/^(?:create|make)(?: a| new)* folder(?: named| called)? (.{1,90})$/i.exec(cmd);
  if(createFolder&&!s.pending)return missing('document name');
  const save=s.pending&&/^(?:save(?: it)? (?:here|in (?:the folder )?(.+))|yahin save kar do|(.+?) mein save kar do)$/i.exec(cmd);
  const reopen=s.saved&&/^(?:open|reopen) (?:it|the saved file|that file|the workbook|the saved copy)$/i.test(cmd);
  if((save||createFolder)&&s.pending&&travelBudgetEmpty(s.pending))
    return missing('budget amount in rupees');
  if(open||save||make||reopen||createFolder){
    s.busy=true;
    try{
      const tree=await SecureStore.getItemAsync(scope);
      if(!tree)return problem('permission required');
      if(!current())return problem('interrupted');
      if((s.until??0)<Date.now()&&(reopen||save||createFolder))
        return problem('interrupted');
      if(reopen&&s.saved){
        if(s.saved.tree!==tree)return problem('interrupted');
        try{
          const opened=await api.voiceFile(tree,'reopen',s.saved.name,s.saved.checksum,s.saved.id);
          if(opened?.kind!=='reopen'||opened.name!==s.saved.name||opened.accepted!==true)return problem('unverified','Android viewer');
          return {fact:{kind:'handoff',destination:s.saved.name,state:'Android handoff'}};
        }catch(error:any){
          if(error?.code!=='OPEN'||s.last?.kind!=='travel')throw error;
          // Android checked every byte of the saved copy before requesting a viewer.
          const rows=s.last.body.split('\n').slice(1).flatMap(row=>{
            const [label,value]=row.split('\t');
            return value?[label+' ₹'+value]:[];
          });
          return {...problem('unverified','Android viewer'),details:[s.saved.name,...rows]};
        }
      }
      if(open){
        const suffix=({pdf:'.pdf',workbook:'.xlsx',document:'.docx'} as Record<string,string>)[open?.[1].toLowerCase()??'']||'';
        const name=open[2]+(open[2].toLowerCase().endsWith(suffix)?'':suffix);
        const folder=!!open&&open[1].toLowerCase()==='folder';
        const kind=folder?'folder':'file';
        const opened=await api.voiceFile(tree,kind,name,'Workspace','');
        if(opened?.kind!==kind||typeof opened.name!=='string'||opened.name.toLowerCase()!==name.toLowerCase()||
            opened.accepted!==true)return problem('unverified','Android viewer');
        return {fact:{kind:'handoff',destination:opened.name,state:'Android handoff'}};
      }
      if(make&&!createFolder){
        if(s.uncertainFolder)return problem('unverified','Folder creation');
        s.uncertainFolder=make[1];s.until=Date.now()+600000;
        const result=await api.voiceFile(tree,'mkdir',make[1],'Workspace','').catch((error:any)=>{
          if(error?.code==='ACCESS')s.uncertainFolder=undefined;
          throw error;
        });
        if(result?.kind!=='mkdir'||typeof result.id!=='string'||!result.id.trim()||
           typeof result.name!=='string'||result.name.toLowerCase()!==make[1].toLowerCase())
          return problem('unverified','Folder creation');
        s.uncertainFolder=undefined;
        if(!current())return problem('interrupted');
        s.folder=result.name;
        return status('folder created',[result.name]);
      }
      if((save||createFolder)&&s.pending){
        const d=s.pending,destination=createFolder||save?.[1]||save?.[2]||s.folder||'Workspace';
        const action=(createFolder?'create-and-save:':'verified:')+(d.source?'revise:'+d.source:'save');
        if(s.uncertain===d)return problem('unverified','File write');
        // Once Android starts a write, a lost callback is ambiguous. Retain
        // the draft for inspection, but do not submit this revision again.
        s.uncertain=d;
        const result=await api.voiceFile(tree,action,d.name+'.'+d.type,destination,d.body).catch((error:any)=>{
          if(error?.code==='ACCESS')s.uncertain=undefined;
          throw error;
        });
        if(!result||![result.name,result.folder,result.id].every(x=>typeof x==='string'&&x.trim())||
          !result.name.toLowerCase().endsWith('.'+d.type.toLowerCase())||typeof result.checksum!=='string'||
          !/^[a-zA-Z0-9+/]{43}=$/.test(result.checksum))return problem('unverified','File write');
        s.uncertain=undefined;
        const {name:saved,folder,id,checksum}=result;
        s.saved={tree,id,name:saved,checksum};s.last=d;
        s.pending=undefined;s.folder=destination;s.until=Date.now()+600000;
        return {fact:{kind:'fileCopy',name:saved,folder,receipt:checksum},details:[folder,saved]};
      }
    }catch(error:any){
      if(error?.code==='ACCESS')return problem('permission required');
      throw error;
    }finally{s.busy=false}
  }
  // Route requests with travel details through the persisted review, even
  // when a legacy shortcut could also construct a web query.
  if(/^(?:open|check|find|search for) (?:train|railway|flight) tickets? (?:from|to)\b/i.test(cmd))return;
  const target=webTarget(q);
  if(target){
    await api.openWebsite(target.url);
    return {fact:{kind:'handoff',destination:target.title,state:'Android handoff'}};
  }
}
