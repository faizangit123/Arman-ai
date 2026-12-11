import {NativeModules,PermissionsAndroid} from 'react-native';
import * as Notifications from 'expo-notifications';
import {listFacts} from './factStore';
import {openDatabase,recall,remember,scheduleReminder} from './assistant';
import {accountKey,readMail,selectedMailbox} from './mailbox';
import {selectEvidence} from './onDevice';
import type {Appointment} from './DayAgenda';
import {availableSlot,labels,type Goal,type Node} from './goalPlan';
const apps=NativeModules.ArmanApps;
const time=(n:number)=>new Date(n).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
export async function observe(goal:Goal,node:Node):Promise<string>{
  switch(node.tool){
    case 'agenda':{
      if(!await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALENDAR))throw Error('Allow calendar access to read this day.');
      const end=new Date(goal.day);end.setDate(end.getDate()+1);
      const rows:Appointment[]=await apps.dayAgenda(goal.day,+end);
      goal.slot=availableSlot(goal.day,rows);
      const ordered=rows.sort((a,b)=>a.start-b.start);
      const visible=ordered.slice(0,30);
      let previous:Appointment|undefined;
      const lines=visible.map(e=>{
        const overlap=!e.allDay&&previous&&previous.end>e.start?' · overlaps '+previous.title:'';
        if(!e.allDay&&(!previous||e.end>previous.end))previous=e;
        return (e.allDay?'All day':time(e.start)+'–'+time(e.end))+' · '+e.title+(e.place?' · '+e.place:'')+overlap;
      });
      return new Date(goal.day).toLocaleDateString()+'\n'+(lines.join('\n')||'No visible calendar events.')+(ordered.length>30?'\nShowing the first 30 events.':'');
    }
    case 'mail':{
      const account=await selectedMailbox();
      if(!account||accountKey(account)!==goal.mailbox)throw Error('The selected mailbox changed or is disconnected. Start a new goal after selecting the account.');
      const rows=await readMail(account,'',true,false);
      return account.address+'\n'+(rows.map(r=>r.sender+' · '+r.subject).join('\n')||'No important unread messages returned.');
    }
    case 'alerts':case 'whatsapp':{
      if(!apps.mailPreviewsSupported)throw Error('This edition has no notification listener. Share a message into Arman to read it.');
      const status=await apps.connections();
      if(!status.mailAlerts)throw Error('Enable notification access in Android and resume.');
      if(node.tool==='alerts')return String(await apps.notificationAction('list','',''));
      if(status.prioritySources.whatsapp===false)throw Error('Enable WhatsApp previews in Connections.');
      const rows=JSON.parse(await apps.notificationAction('whatsapp','','')) as {name:string;body:string}[];
      return rows.slice(0,12).map(r=>r.name+' · '+(r.body||'Preview hidden')).join('\n')||'No active WhatsApp previews.';
    }
    case 'work':{
      const rows=await (await openDatabase()).getAllAsync<{name:string;body:string}>('SELECT l.name,i.body FROM personal_list_items i JOIN personal_lists l ON l.id=i.list_id WHERE i.done=0 ORDER BY l.touched DESC,i.id LIMIT 25');
      const facts=(await listFacts()).filter(f=>f.kind==='commitment').sort((a,b)=>(a.due||Infinity)-(b.due||Infinity));
      return [...facts.slice(0,12).map(f=>f.value+(f.due?' · '+new Date(f.due).toLocaleString():'')),...rows.map(r=>r.name+' · '+r.body)].join('\n');
    }
    case 'slot':return goal.slot?'Visible calendars have a 30-minute opening at '+time(goal.slot)+' (09:00–17:00). Say “book that time” to review.':'No 30-minute opening between 09:00 and 17:00 in the visible calendars.';
    case 'notes':return recall();
    case 'files':{
      const rows=await (await openDatabase()).getAllAsync<{name:string;excerpt:string}>('SELECT name,substr(body,1,220) AS excerpt FROM prep_files ORDER BY rowid DESC LIMIT 10');
      return rows.map(r=>r.name+' · '+r.excerpt).join('\n')||'No preparation files imported.';
    }
    case 'preferences':return (await listFacts()).filter(f=>f.kind==='preference').map(f=>f.value).join('\n')||'No preferences saved.';
    case 'apps':return (await apps.connections()).apps.join(', ')||'Android returned no launchable apps.';
    case 'reminders':{
      const rows=await Notifications.getAllScheduledNotificationsAsync();
      return rows.filter(r=>r.content.title==='Arman reminder').slice(0,30).map(r=>String(r.content.body)+(typeof r.content.data?.at==='number'?' · '+new Date(r.content.data.at).toLocaleString():'')).join('\n')||'No Arman reminders scheduled.';
    }
    case 'brief':{
      const sections=goal.nodes.filter(n=>node.needs.includes(n.tool));
      if(!sections.some(n=>n.state==='done'))throw Error('No source returned a result yet.');
      const samples=sections.filter(n=>n.state==='done').flatMap(n=>n.text.split('\n').filter(line=>line.trim()&&!/^(?:No |None |Your phone memory is empty|\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}$)/i.test(line)).slice(0,3).map(line=>labels[n.tool]+' · '+line));
      const evidence=samples.slice(0,12);
      const picks=await selectEvidence(goal.request,evidence);
      const focus=picks.length?'First to review\n'+picks.map(i=>'• '+evidence[i]).join('\n')+'\n\n':'';
      return focus+sections.map(n=>labels[n.tool]+'\n'+(n.state==='done'?(n.text||'No unfinished items found.'):'Unavailable · '+n.text)).join('\n\n');
    }
    case 'save':{
      const brief=goal.nodes.find(n=>n.tool==='brief'&&n.state==='done');
      if(!brief)throw Error('Waiting for the briefing.');
      const text=brief.text;
      if(text.length>4000)throw Error('The combined briefing exceeds the 4,000-character note limit.');
      await remember(text);return 'Saved and verified in phone notes.';
    }
    case 'draft':{
      const brief=goal.nodes.find(n=>n.tool==='brief'&&n.state==='done');
      if(!brief||!goal.draft)throw Error('Waiting for a verified brief and recipient.');
      return brief.text.split('\n\n')[0].replace(/^First to review\n/,'').slice(0,4000);
    }
    case 'remind':{
      const items=goal.nodes.find(n=>n.tool==='work')?.text;
      if(!goal.approved||!goal.at||!items)throw Error('Review the reminder wording and time.');
      // The identifier also protects against a process death between Android accepting it and the checkpoint.
      const key='goal-'+goal.id;
      const prior=(await Notifications.getAllScheduledNotificationsAsync()).find(n=>n.content.data?.repeatKey===key);
      if(!prior){
        if(!(await Notifications.getPermissionsAsync()).granted)throw Error('Allow notifications to schedule this reminder.');
        await scheduleReminder({body:reminderBody(items),at:goal.at,key});
      }
      return 'Android scheduled '+reminderBody(items)+' for '+new Date(goal.at).toLocaleString()+'.';
    }
  }
}
export function reminderBody(work:string){return 'Review unfinished work: '+work.split('\n').filter(Boolean).slice(0,4).join('; ').slice(0,420);}
