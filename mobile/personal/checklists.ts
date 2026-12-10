import type {SQLiteDatabase} from 'expo-sqlite';
import {openDatabase} from './assistant';

export type ListItem={id:number;body:string;done:number};
export type PersonalList={id:number;name:string;items:ListItem[]};
export type ListSummary={id:number;name:string;total:number;finished:number};
const tidy=(s:string)=>s.trim().replace(/\s+/g,' ');
export function itemLines(lines:string[]){
  const seen=new Set<string>();
  return lines.map(line=>tidy(line.replace(/^\s*(?:[-*•]|\d+[.)]|\[[ xX]\])\s+/,'').replace(/^\[[ xX]\]\s+/,''))).filter(line=>{
    const key=line.toLowerCase();if(!line||seen.has(key))return false;seen.add(key);return true;
  });
}
async function read(db:SQLiteDatabase,id:number):Promise<PersonalList>{
  const list=await db.getFirstAsync<{id:number;name:string}>('SELECT id,name FROM personal_lists WHERE id=?',id);
  if(!list)throw Error('This checklist is no longer on this phone.');
  return {...list,items:await db.getAllAsync<ListItem>('SELECT id,body,done FROM personal_list_items WHERE list_id=? ORDER BY id',id)};
}
export async function listDetail(id:number){return read(await openDatabase(),id);}
export async function meetingList(event:{id:string;start:number;title:string}){
  const db=await openDatabase();
  let id=0;
  await db.withExclusiveTransactionAsync(async tx=>{
    const previous=await tx.getFirstAsync<{list_id:number}>('SELECT list_id FROM meeting_lists WHERE event_id=? AND starts=?',event.id,event.start);
    if(previous){id=previous.list_id;return;}
    const base=tidy(event.title||'Meeting').slice(0,55)+' · '+new Date(event.start).toLocaleDateString()+' '+new Date(event.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
    let suffix=1;
    while(!id){
      const name=suffix===1?base:base+' ('+suffix+')';
      const insert=await tx.runAsync('INSERT OR IGNORE INTO personal_lists(name,name_key,touched) VALUES(?,?,?)',name,name.toLowerCase(),Date.now());
      if(insert.changes)id=insert.lastInsertRowId;
      suffix++;
    }
    await tx.runAsync('INSERT INTO meeting_lists(event_id,starts,list_id) VALUES(?,?,?)',event.id,event.start,id);
  });
  return id;
}
export async function listSummaries(){
  return (await openDatabase()).getAllAsync<ListSummary>(`SELECT l.id,l.name,COUNT(i.id) AS total,COALESCE(SUM(i.done),0) AS finished
    FROM personal_lists l LEFT JOIN personal_list_items i ON i.list_id=l.id GROUP BY l.id ORDER BY l.touched DESC,l.id DESC`);
}
export async function selectList(id:number){
  const db=await openDatabase();const list=await read(db,id);
  await db.runAsync('INSERT OR REPLACE INTO personal_list_focus(slot,list_id) VALUES(1,?)',id);return list;
}
export async function currentList(){
  const db=await openDatabase(),row=await db.getFirstAsync<{id:number}>('SELECT l.id FROM personal_lists l JOIN personal_list_focus f ON f.list_id=l.id WHERE f.slot=1');
  return row?read(db,row.id):null;
}
export async function saveList(name:string,raw:string[],id?:number):Promise<PersonalList>{
  name=tidy(name);
  const items=itemLines(raw);
  if(!name||name.length>100)throw Error('Use a checklist name of up to 100 characters.');
  if(items.length>80||items.some(item=>item.length>300))throw Error('Use up to 80 items of 300 characters each.');
  const db=await openDatabase();let saved:PersonalList|undefined;
  await db.withExclusiveTransactionAsync(async tx=>{
    const existing=await tx.getFirstAsync<{id:number}>('SELECT id FROM personal_lists WHERE name_key=?',name.toLowerCase());
    if(id!==undefined){
      if(existing&&existing.id!==id)throw Error('Another checklist already has this name.');
      const update=await tx.runAsync('UPDATE personal_lists SET name=?,name_key=?,touched=? WHERE id=?',name,name.toLowerCase(),Date.now(),id);
      if(!update.changes)throw Error('This checklist is no longer available.');
    }else if(existing){id=existing.id;}
    else{id=(await tx.runAsync('INSERT INTO personal_lists(name,name_key,touched) VALUES(?,?,?)',name,name.toLowerCase(),Date.now())).lastInsertRowId;}
    for(const item of items)await tx.runAsync('INSERT OR IGNORE INTO personal_list_items(list_id,body,body_key,done) VALUES(?,?,?,0)',id,item,item.toLowerCase());
    saved=await read(tx,id);
    if(saved.items.length>80)throw Error('This checklist has reached its 80-item limit.');
    await tx.runAsync('UPDATE personal_lists SET touched=? WHERE id=?',Date.now(),id);
    await tx.runAsync('INSERT OR REPLACE INTO personal_list_focus(slot,list_id) VALUES(1,?)',id);
  });
  return saved!;
}
export async function setItemDone(listId:number,itemId:number,done:boolean){
  const db=await openDatabase();let result:PersonalList|undefined;
  await db.withExclusiveTransactionAsync(async tx=>{
    await tx.runAsync('UPDATE personal_list_items SET done=? WHERE list_id=? AND id=?',done?1:0,listId,itemId);
    result=await read(tx,listId);
    if(result.items.find(i=>i.id===itemId)?.done!==(done?1:0))throw Error('The selected item changed. Open the checklist again.');
    await tx.runAsync('UPDATE personal_lists SET touched=? WHERE id=?',Date.now(),listId);
  });
  return result!;
}
export function describeList(list:PersonalList){
  return list.name+' · '+list.items.filter(x=>x.done).length+' of '+list.items.length+' complete.\n'+
    (list.items.length?list.items.map((x,i)=>(i+1)+'. '+x.body+(x.done?' · done':'')).join('\n'):'The checklist is empty. What should I add?');
}

export async function reviseItem(listId:number,item:ListItem,replacement:string|null){
  const db=await openDatabase();
  let saved:PersonalList|undefined;
  await db.withExclusiveTransactionAsync(async tx=>{
    let changes:number;
    if(replacement===null){
      changes=(await tx.runAsync('DELETE FROM personal_list_items WHERE list_id=? AND id=? AND body=?',listId,item.id,item.body)).changes;
    }else{
      const body=tidy(replacement);
      if(!body||body.length>300)throw Error('Use between 1 and 300 characters for the item.');
      const other=await tx.getFirstAsync('SELECT id FROM personal_list_items WHERE list_id=? AND body_key=? AND id<>?',listId,body.toLowerCase(),item.id);
      if(other)throw Error('That item is already on this checklist.');
      changes=(await tx.runAsync('UPDATE personal_list_items SET body=?,body_key=? WHERE list_id=? AND id=? AND body=?',body,body.toLowerCase(),listId,item.id,item.body)).changes;
    }
    if(!changes)throw Error('This item changed. Reopen the checklist and try again.');
    await tx.runAsync('UPDATE personal_lists SET touched=? WHERE id=?',Date.now(),listId);
    saved=await read(tx,listId);
  });
  return saved!;
}

export async function deleteList(list:PersonalList){
  const db=await openDatabase();
  await db.withExclusiveTransactionAsync(async tx=>{
    if(JSON.stringify(await read(tx,list.id))!==JSON.stringify(list))throw Error('This checklist changed. Review its latest items before deleting.');
    await tx.runAsync('DELETE FROM personal_list_items WHERE list_id=?',list.id);
    await tx.runAsync('DELETE FROM meeting_lists WHERE list_id=?',list.id);
    await tx.runAsync('DELETE FROM personal_list_focus WHERE list_id=?',list.id);
    await tx.runAsync('DELETE FROM personal_lists WHERE id=?',list.id);
  });
}
