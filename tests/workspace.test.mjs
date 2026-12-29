import test from 'node:test';
import assert from 'node:assert/strict';
import { groupApplications, mergedSchedules, orderedFaculty, reportCsv } from '../components/common/faculty/workspaceData.ts';

test('shared defense appears once and cancelled or unpublished records stay out', () => {
  const common = { schedule_id: 8, published: true, date: '2027-01-01', start_time: '09:00' };
  const rows = mergedSchedules([common, { ...common, schedule_id: 9, status: 'cancelled' }], [
    { schedule: common }, { schedule: { ...common, schedule_id: 10, published: false } },
  ]);
  assert.deepEqual(rows, [common]);
});

test('progress uses linked defense stages and keeps unlinked applications separate', () => {
  const groups = groupApplications([
    { nomination_id: 7, application_id: 6, stage: 'concept' },
    { nomination_id: 7, application_id: 5, stage: 'proposal' },
    { application_id: 3, stage: 'concept' },
    { application_id: 4, stage: 'concept' },
  ]);
  assert.equal(groups.length, 3);
  assert.equal(groups[0][0].stage, 'proposal');
});

test('workload ordering leaves cached response intact; CSV quotes cells and neutralizes formulas', () => {
  const rows = [{ adviser: 1, member: 0, chair: 0 }, { adviser: 0, member: 2, chair: 1 }];
  assert.equal(orderedFaculty(rows)[0].member, 2);
  assert.equal(rows[0].adviser, 1);
  assert.equal(reportCsv([['=1+1', 'Smith, "A"']]), `"'=1+1","Smith, ""A"""`);
});
