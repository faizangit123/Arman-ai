import test from 'node:test';
import assert from 'node:assert/strict';
import {reminderTime,clockReminder} from './reminderTime.ts';
import {repeatingReminder} from './repeatingReminder.ts';
import {checkScam} from './scam.ts';
test('calendar validation before Android scheduling',()=>{
  const now=new Date(2026,11,5,16);
  assert.equal(clockReminder('Remind me at 9 tonight to check the oven',now).due.getHours(),21);
  assert.equal(clockReminder('Remind me to read at 9 PM',now).body,'read');
  assert.equal(clockReminder('Remind me at 25:30 to read',now),undefined);
  for(const value of ['2028-02-31 09:30','2027-02-29 09:30','2028-04-31T10:00Z','2028-01-01 24:01'])
    assert.throws(()=>reminderTime(value,false,0));
  assert.equal(reminderTime('2028-02-29T09:30:00+05:30',true,0).toISOString(),'2028-02-29T04:00:00.000Z');
  assert.throws(()=>reminderTime('2028-02-29T09:30',true,0));
  assert.throws(()=>reminderTime('2000-01-01 09:30'));
  assert.equal(reminderTime('2028-02-29 09:30',false,0).getHours(),9);
});
test('indirect code requests and benign numeric messages',()=>{
  assert.match(checkScam('Please send me the six digits we just texted you.'),/warning signs/);
  for(const text of ['The ticket number has six digits','Never share your code','Do not send the six digits we just texted you'])
    assert.doesNotMatch(checkScam(text),/has warning signs/);
});

test('daily and weekly reminders keep local clock time and validate ranges',()=>{
  assert.deepEqual(repeatingReminder('Remind me every Friday at 12:05 AM to pack'),{weekday:6,hour:0,minute:5,body:'pack',label:'every friday at 12:05 AM'});
  assert.equal(repeatingReminder('Remind me daily at 23:59 to read').hour,23);
  for(const t of ['24:00','9:60','13 PM'])assert.equal(repeatingReminder('Remind me every day at '+t+' to read'),undefined);
});
