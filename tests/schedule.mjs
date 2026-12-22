import test from 'node:test';
import assert from 'node:assert/strict';
import { defenseWeek, upcomingDefenses, scheduleWarning, scheduleSummary } from '../components/common/workflow/schedule.ts';

const slot = { date: '2030-01-12', start_time: '09:00', end_time: '10:30', venue_or_link: ' Hall A ' };
test('endorsement requires all fields and an increasing interval', () => {
  for (const key of Object.keys(slot)) assert.ok(scheduleWarning({ ...slot, [key]: '' }));
  assert.ok(scheduleWarning({ ...slot, venue_or_link: '   ' }));
  for (const end_time of ['08:59', '09:00']) assert.ok(scheduleWarning({ ...slot, end_time }));
  assert.equal(scheduleWarning(slot), '');
});
test('confirmation retains local calendar date and both times', () => {
  assert.equal(scheduleSummary(slot), 'JANUARY 12, 2030 @ 9AM–10:30AM · Hall A');
  assert.equal(scheduleSummary({ ...slot, date: '2024-11-20', start_time: '12:00:00', end_time: '14:05' }),
    'NOVEMBER 20, 2024 @ 12NN–2:05PM · Hall A');
  assert.equal(scheduleSummary({ ...slot, start_time: '00:00', end_time: '12:30' }),
    'JANUARY 12, 2030 @ 12AM–12:30PM · Hall A');
});

test('seven local calendar days exclude ended sessions and roll over years', () => {
  const now = new Date(2026, 11, 28, 10, 30);
  assert.deepEqual(defenseWeek(now), { from: '2026-12-28', to: '2027-01-03' });
  const rows = [
    { date: '2026-12-28', end_time: '10:30' },
    { date: '2026-12-28', end_time: '11:00' },
    { date: '2027-01-03', end_time: '16:00' },
    { date: '2027-01-04', end_time: '09:00' },
  ];
  assert.deepEqual(upcomingDefenses(rows, now), rows.slice(1, 3));
});
