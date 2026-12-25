import test from 'node:test';
import assert from 'node:assert/strict';
import {search, calendar, dateLabel, escape, stageName} from '../public/catalogue.js';

test('all three service catalogues can be found from everyday descriptions',()=>{
  assert.equal(search('kitchen faucet')[0].task,'Leaking tap');
  assert.equal(search('switch')[0].trade,'Electrical');
  assert.equal(search('fix my cupboard')[0].trade,'Carpentry');
  assert.equal(search(' PLUMBER ')[0].trade,'Plumbing');
  assert.equal(search('electrician')[0].trade,'Electrical');
  assert.equal(search('carpenter')[0].trade,'Carpentry');
  assert.equal(search('dripping')[0].task,'Leaking tap');
  assert.equal(search('pelican').length,0);
});
test('user text stays plain text in template attributes and labels',()=>{
  assert.equal(escape('<b>"&\'</b>'),'&lt;b&gt;&quot;&amp;&#39;&lt;/b&gt;');
});
test('use India time across month and year boundaries',()=>{
  const dates=calendar(Date.parse('2026-12-31T18:31:00Z'));
  assert.equal(dates[0].value,'2027-01-01');
  assert.equal(dates[1].value,'2027-01-02');
  assert.equal(dates[0].windows.length,3);
  assert.ok(dateLabel(dates[0].value).includes('Jan'));
  assert.deepEqual(calendar(Date.parse('2026-12-31T06:30Z'))[0].windows,['12:00','15:00']);
  assert.deepEqual(calendar(Date.parse('2026-12-31T05:00:00Z'))[0].windows,['09:00','12:00','15:00'],'9–11 still takes work at 10:30');
  assert.deepEqual(calendar(Date.parse('2026-12-31T05:00:01Z'))[0].windows,['12:00','15:00']);
  assert.equal(calendar(Date.parse('2026-12-31T12:31Z'))[0].value,'2027-01-01');
});
test('hold takes precedence over stage for the booking list',()=>{
  assert.equal(stageName({stage:'APPROVED',paused:true}),'Paused');
  assert.equal(stageName({stage:'WORK_REPORTED'}),'Awaiting confirmation');
});
