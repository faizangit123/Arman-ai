import {NativeModules} from 'react-native';
import * as Notifications from 'expo-notifications';
import {openDatabase} from './assistant';

/** Use one hourly alert budget across background overviews and scheduled results. */
export async function notifyFollowUp(key:string,goal?:string){
  const jobs=NativeModules.ArmanMailWork;
  if(!await jobs.watchEnabled()||!(await Notifications.getPermissionsAsync()).granted||
      !(await NativeModules.ArmanApps.presenceStatus()).eligible)return false;
  const db=await openDatabase(),now=Date.now();
  await db.execAsync('CREATE TABLE IF NOT EXISTS desk_alerts(item TEXT PRIMARY KEY,issued INTEGER NOT NULL)');
  await db.runAsync('DELETE FROM desk_alerts WHERE issued<?',now-7*86400000);
  const claim=await db.runAsync('INSERT OR IGNORE INTO desk_alerts(item,issued) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM desk_alerts WHERE issued>?)',key,now,now-3600000);
  if(!claim.changes)return false;
  try{
    if(!await jobs.watchEnabled()){await db.runAsync('DELETE FROM desk_alerts WHERE item=?',key);return false;}
    await Notifications.scheduleNotificationAsync({identifier:'arman-watch-'+key,
      content:{title:'Arman follow-up',body:goal?'A scheduled briefing has a result to review.':'Your personal overview has an item to review.',
        data:{armanDesk:true,...(goal?{goalId:goal}:{})}},trigger:null});
    return true;
  }catch(e){await db.runAsync('DELETE FROM desk_alerts WHERE item=?',key);throw e;}
}
