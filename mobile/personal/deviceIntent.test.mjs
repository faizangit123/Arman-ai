import assert from 'node:assert/strict';
import test from 'node:test';
import {deviceIntent} from './deviceIntent.ts';

test('route the reported requests and preserve the actual search terms',()=>{
  for(const text of ['Open youtube and d search game','Can you open YouTube and search for game?', 'Search game on YouTube','Search YouTube for game'])
    assert.deepEqual(deviceIntent(text),{kind:'youtube',value:'game'});
  assert.deepEqual(deviceIntent('Find coffee shops in Maps'),{kind:'maps',value:'coffee shops'});
  assert.deepEqual(deviceIntent('Search the web for a train timetable'),{kind:'web',value:'a train timetable'});
  assert.deepEqual(deviceIntent('check my email'),{kind:'inbox',value:''});
  assert.deepEqual(deviceIntent('Open calendar'),{kind:'calendar',value:''});
  assert.deepEqual(deviceIntent('launch Clock'),{kind:'app',value:'Clock'});
});
test('discussion, drafts and ordinary conversation do not launch external apps',()=>{
  for(const text of ['Draft an email to my sister','What is YouTube?','I want to remember to open Calendar','How do I check my email?'])
    assert.equal(deviceIntent(text),undefined);
});
test('separates store listings and compound commands from app names',()=>{
  assert.deepEqual(deviceIntent('Open Play Store and download Excel'),{kind:'store',value:'com.microsoft.office.excel'});
  assert.deepEqual(deviceIntent('Open Excel and write my meeting schedule'),{kind:'scheduleWorkbook',value:'today'});
  assert.deepEqual(deviceIntent('Export my meetings to Excel for tomorrow'),{kind:'scheduleWorkbook',value:'tomorrow'});
  assert.equal(deviceIntent('Open Docs and write to Alex').kind,'unsupported');
  assert.equal(deviceIntent('Open Photos then send the image').kind,'unsupported');
  assert.deepEqual(deviceIntent('Open Arts and Culture'),{kind:'app',value:'Arts and Culture'});
});
