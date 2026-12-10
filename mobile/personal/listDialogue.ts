import {currentList,describeList,listDetail,listSummaries,saveList,selectList,setItemDone,type PersonalList} from './checklists';

type Reply={text:string;spoken?:string;id?:number;outcome:string};
const result=(list:PersonalList,outcome:string):Reply=>({text:describeList(list),id:list.id,outcome});
function splitItems(text:string){return text.split(/\s*[,;\n]\s*|\s+(?:and then|and|aur)\s+/i).map(s=>s.trim()).filter(Boolean);}
export async function checklistReply(raw:string,focusId?:number):Promise<Reply|undefined>{
  const focused=!!focusId;
  const text=raw.trim().replace(/^(?:please |can you |could you )/i,'').replace(/[.!?।]+$/,'');
  if(/^(?:(?:show|open|read|list)(?: me)? (?:all |my )?checklists|meri checklists? dikhao)$/i.test(text)){
    const lists=await listSummaries();return {text:lists.length?'Your checklists:\n'+lists.map(l=>l.name+' · '+l.finished+'/'+l.total).join('\n'):'You have no checklists yet. What would you like to make?',outcome:'Checklists read'};
  }
  const make=/^(?:make|create|start|build) (?:me )?(?:a |an? )?(?:(.{1,100}?) checklist|checklist (?:called |named |for )?(.{1,100}?))(?:\s+(?:with|containing|including)\s+|:\s*)(.+)$/is.exec(text);
  const empty=/^(?:make|create|start) (?:a |an? )?(?:(.{1,100}?) checklist|checklist (?:called |named |for )(.{1,100}))$/i.exec(text);
  if(make||empty){const m=(make??empty)!;return result(await saveList(m[1]||m[2],make?splitItems(make[3]):[]),'Checklist saved');}
  const named=/^(?:open|show|read)(?: me)? (?:my |the )?(.+?) checklist$/i.exec(text);
  if(named&&!/^(?:current|last|active)$/i.test(named[1])){
    const match=(await listSummaries()).find(l=>l.name.toLowerCase()===named[1].toLowerCase());
    return match?result(await selectList(match.id),'Checklist read'):{text:'I couldn’t find a checklist named '+named[1]+'. Say “show my checklists” to see the saved names.',outcome:'List unavailable'};
  }
  const read=/^(?:read|open|show|resume)(?: me)? (?:my |the )?(?:(?:current|last|active) )?checklist$|^checklist (?:dikhao|padho)$/i.test(text);
  const add=/^add (.+?) to (?:my |the |this )?(?:(.+?) )?checklist$/i.exec(text)??(focused?/^add (.+?) to (?:it|the list|this list)$/i.exec(text)??/^add (?:an? |another )?item (.+)$/i.exec(text):null);
  const mark=/^(?:(check off|uncheck|complete|reopen) (?:checklist )?(?:item )?(.+)|mark (?:checklist )?(?:item )?(.+?) (?:as )?(done|complete|unfinished)|(?:item )?(\d+) (?:ho gaya|ho gayi))$/i.exec(text);
  const next=focused&&/^(?:what(?:'s| is) (?:left|next)|what remains|kya baaki hai)$/i.test(text);
  if(!read&&!add&&!next&&!(mark&&(focused||/\bchecklist\b/i.test(text))))return;
  let list:PersonalList|null;
  if(add?.[2]){
    const found=(await listSummaries()).find(l=>l.name.toLowerCase()===add[2].toLowerCase());
    list=found?await selectList(found.id):null;
  }else list=focusId?await listDetail(focusId):await currentList();
  if(!list)return {text:'Choose a saved checklist or tell me a name for a new checklist.',outcome:'Needs checklist'};
  if(add){
    const updated=await saveList(list.name,[add[1]],list.id);
    return {...result(updated,'Item saved'),spoken:add[1]+' is on your '+list.name+' checklist.'};
  }
  if(mark){
    const target=(mark[2]||mark[3]||mark[5]).trim(),words=['one','two','three','four','five','six','seven','eight','nine','ten'];
    const number=/^\d+$/.test(target)?Number(target):words.indexOf(target.toLowerCase())+1;
    const item=number?list.items[number-1]:list.items.find(i=>i.body.toLowerCase()===target.toLowerCase());
    if(!item)return {...result(list,'Needs item'),text:'Which item? Use its number or full wording.\n'+describeList(list)};
    const done=!/^(uncheck|reopen|unfinished)$/i.test(mark[1]||mark[4]||'');
    return {...result(await setItemDone(list.id,item.id,done),'Item updated'),spoken:item.body+(done?' is complete.':' is back on your list.')};
  }
  if(next)return {...result(list,'Remaining items read'),text:list.items.some(i=>!i.done)?list.name+' · remaining:\n'+list.items.flatMap((i,n)=>i.done?[]:[(n+1)+'. '+i.body]).join('\n'):'Everything on '+list.name+' is complete.'};
  return result(list,'Checklist read');
}
