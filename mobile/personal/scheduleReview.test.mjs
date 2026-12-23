// Exercise production SQL on a disposable local database. No Android jobs,
// permissions, device data, network or mailbox access.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as clocks from './routineTime.ts';

const source=readFileSync(new URL('./routines.ts',import.meta.url),'utf8');
const compiled=ts.transpile(source,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS});
async function sandbox(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  const state={active:true,jobs:[],runs:[],mailbox:'reviewed',granted:true,history:[]};
  const db={
    execAsync:async query=>sql.exec(query),
    getFirstAsync:async(query,...values)=>sql.prepare(query).get(...values),
    getAllAsync:async(query,...values)=>sql.prepare(query).all(...values),
    runAsync:async(query,...values)=>{
      state.beforeWrite?.();
      return sql.prepare(query).run(...values);
    },
  };
  const calls={setRoutines:async value=>{state.jobs.push(value);state.onRegister?.();return true;}};
  const modules={
    'react-native':{AppRegistry:{registerHeadlessTask(){}},NativeModules:{ArmanMailWork:calls},
      PermissionsAndroid:{PERMISSIONS:{READ_CALENDAR:'calendar'},RESULTS:{GRANTED:'yes'},check:async()=>state.granted,request:async()=>'no'}},
    './assistant':{openDatabase:async()=>db},'./routineTime':clocks,
    './goalPlan':{stateOf:()=> 'review'},
    './goalRunner':{goalHistory:async()=>state.history,createRoutineGoal:async id=>({id}),executeGoal:async id=>{
      state.runs.push(id);const result={id};state.history.push(result);return result;
    }},
    './mailbox':{selectedMailbox:async()=>state.mailbox,accountKey:key=>key},
    './onDevice':{},'./deskAlerts':{},
  };
  const api={};
  runInNewContext(compiled,{exports:api,require:name=>{assert.ok(name in modules);return modules[name];}});
  await api.routines();
  sql.prepare("INSERT INTO personal_routines(id,request,cadence,minute,plan,mailbox,state,due) VALUES(1,'Example','daily',530,?,'reviewed','review',?)")
    .run(JSON.stringify({sources:['agenda','mail']}),Date.now()+60000);
  const view=async()=>({row:(await api.routines())[0],active:()=>state.active});
  return {sql,api,view,state};
}
test('reviewed schedule, changed time, duplicate run and pause preserve their exact SQLite receipts',async t=>{
  const {api,view,state}=await sandbox(t);
  const first=await view();
  const enabled=await api.changeRoutine(first,'enable');
  assert.equal(enabled.state,'on');
  await assert.rejects(api.changeRoutine(first,'enable'),/changed/);
  const edited=await api.retimeRoutine(await view(),'weekdays at 17:35');
  assert.equal(edited.minute,1055);
  assert.equal(edited.cadence,'weekdays');
  const shown=await view();
  const [firstRun,repeat]=await Promise.allSettled([api.runRoutine(shown),api.runRoutine(shown)]);
  assert.equal(firstRun.status,'fulfilled');
  assert.equal(repeat.status,'rejected');
  assert.equal((await api.runRoutine(await view())).id,firstRun.value.id);
  assert.equal(state.runs.length,1);
  await assert.rejects(api.changeRoutine(await view(),'remove'),/Pause/);
  assert.equal((await api.changeRoutine(await view(),'pause')).state,'paused');
  assert.equal(await api.changeRoutine(await view(),'remove'),undefined);
  assert.equal((await api.routines()).length,0);
  assert.equal(state.jobs.at(-1),false);
});
test('registration cannot enable a changed, interrupted or unauthorized schedule',async t=>{
  for(const fault of ['mailbox','permission','hidden','plan','time','id']){
    const {api,sql,state,view}=await sandbox(t);
    const shown=await view();
    if(fault==='mailbox')state.mailbox='another';
    if(fault==='permission')state.granted=false;
    if(fault==='hidden')state.onRegister=()=>{state.active=false;};
    if(fault==='plan')state.beforeWrite=()=>sql.exec("UPDATE personal_routines SET plan='{}'");
    if(fault==='time')state.onRegister=()=>sql.exec('UPDATE personal_routines SET minute=901');
    if(fault==='id')sql.exec('UPDATE personal_routines SET id=2');
    await assert.rejects(api.changeRoutine(shown,'enable'));
    assert.equal((await api.routines())[0].state,'review',fault);
    assert.notEqual(state.jobs.at(-1),true,fault);
    assert.equal(state.runs.length,0);
  }
});
