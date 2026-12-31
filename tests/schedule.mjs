import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarExport } from '../components/common/workflow/calendarExport.ts';
import { defenseWeek, upcomingDefenses, scheduleWarning, scheduleSummary } from '../components/common/workflow/schedule.ts';

const slot = { date: '2030-01-12', start_time: '09:00', venue_or_link: ' Hall A ' };
test('staff export preserves local time, tentative status and escaped text', () => {
  const row = { ...slot, application_id: 1, attempt: 2, revision_number: 1, published: false,
    stage_label: 'Proposal', research_title: 'A, B\r\nEND:VEVENT' + 'ñ'.repeat(60) };
  const file = calendarExport([row, { ...row, status: 'cancelled' }, { ...row, superseded: true }]);
  assert.equal(file.match(/BEGIN:VEVENT/g).length, 1);
  assert.ok(file.includes('DTSTART:20300112T090000\r\nSTATUS:TENTATIVE'));
  assert.ok(file.includes('A\\, B\\nEND:VEVENT'));
  assert.ok(file.split('\r\n').every(line => Buffer.byteLength(line) <= 75));
});
test('endorsement requires only date, start and venue', () => {
  for (const key of Object.keys(slot)) assert.ok(scheduleWarning({ ...slot, [key]: '' }));
  assert.ok(scheduleWarning({ ...slot, venue_or_link: '   ' }));
  assert.equal(scheduleWarning(slot), '');
});
test('optional end time protects the whole interval and must follow the start', () => {
  assert.equal(scheduleWarning({ ...slot, end_time: '10:00' }), '');
  assert.equal(scheduleWarning({ ...slot, end_time: '' }), '');
  for (const end_time of ['08:59', '09:00']) {
    assert.match(scheduleWarning({ ...slot, end_time }), /after start/);
  }
});
test('confirmation shows only the start even for older schedules', () => {
  assert.equal(scheduleSummary(slot), 'JANUARY 12, 2030 @ 9AM · Hall A');
  assert.equal(scheduleSummary({ ...slot, date: '2024-11-20', start_time: '12:00:00', end_time: '14:05' }),
    'NOVEMBER 20, 2024 @ 12NN · Hall A');
  assert.equal(scheduleSummary({ ...slot, start_time: '00:00', end_time: '12:30' }),
    'JANUARY 12, 2030 @ 12AM · Hall A');
});

test('seven local calendar days exclude past starts and roll over years', () => {
  const now = new Date(2026, 11, 28, 10, 30);
  assert.deepEqual(defenseWeek(now), { from: '2026-12-28', to: '2027-01-03' });
  const rows = [
    { date: '2026-12-28', start_time: '10:29' },
    { date: '2026-12-28', start_time: '10:30' },
    { date: '2027-01-03', start_time: '16:00' },
    { date: '2027-01-04', start_time: '09:00' },
  ];
  assert.deepEqual(upcomingDefenses(rows, now), rows.slice(1, 3));
});
