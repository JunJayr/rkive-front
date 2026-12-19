import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduleWarning, scheduleSummary } from '../components/common/workflow/schedule.ts';

const slot = { date: '2030-01-12', start_time: '09:00', end_time: '10:30', venue_or_link: ' Hall A ' };
test('endorsement requires all fields and an increasing interval', () => {
  for (const key of Object.keys(slot)) assert.ok(scheduleWarning({ ...slot, [key]: '' }));
  assert.ok(scheduleWarning({ ...slot, venue_or_link: '   ' }));
  for (const end_time of ['08:59', '09:00']) assert.ok(scheduleWarning({ ...slot, end_time }));
  assert.equal(scheduleWarning(slot), '');
});
test('confirmation retains local calendar date and both times', () => {
  assert.equal(scheduleSummary(slot), '2030-01-12 · 09:00–10:30 · Hall A');
});
