import test from 'node:test';
import assert from 'node:assert/strict';
import { groupApplications, mergedSchedules, orderedFaculty, deanQueue, departmentTotals } from '../components/common/faculty/workspaceData.ts';

test('Dean dashboard ranks actionable recommendations and merges known department aliases', () => {
  const pending = { permissions: { can_final_approve: true }, department: 'IT' };
  const apps = [
    { ...pending, application_id: 1 },
    { ...pending, application_id: 2, dh_recommended_at: '2027-01-05' },
    { ...pending, application_id: 3, dh_recommended_at: '2026-12-31' },
    { application_id: 4, department: 'Information Technology', status: 'approved', dean_approved_at: '2027-01-01' },
    { application_id: 5, department: 'CS', status: 'recommended' },
  ];
  assert.deepEqual(deanQueue(apps).map(row => row.application_id), [3, 2, 1]);
  assert.deepEqual(departmentTotals(apps, label => label === 'IT' ? 'Information Technology' : label), [
    { name: 'Information Technology', applications: 4, pending: 3, approved: 1 },
    { name: 'CS', applications: 1, pending: 0, approved: 0 },
  ]);
  assert.equal(apps[0].application_id, 1);
});

test('shared defense appears once and cancelled or unpublished records stay out', () => {
  const common = { schedule_id: 8, published: true, date: '2027-01-01', start_time: '09:00' };
  const rows = mergedSchedules([common, { ...common, schedule_id: 9, status: 'cancelled' }], [
    { schedule: common }, { schedule: { ...common, schedule_id: 10, published: false } },
  ]);
  assert.deepEqual(rows, [common]);
});

test('calendar combines server-provided actions and conflicts without exposing unpublished assignments', () => {
  const event = { schedule_id: 2, published: true, date: '2026-12-30', start_time: '10:00' };
  const conflicts = [{ group: 'B' }];
  assert.deepEqual(mergedSchedules([{ ...event, conflicts }, { ...event, schedule_id: 3, published: false }],
    [{ schedule: { ...event, can_authorize: true } }]), [{ ...event, can_authorize: true, conflicts }]);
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

test('workload ordering leaves cached response intact', () => {
  const rows = [{ adviser: 1, member: 0, chair: 0 }, { adviser: 0, member: 2, chair: 1 }];
  assert.equal(orderedFaculty(rows)[0].member, 2);
  assert.equal(rows[0].adviser, 1);
});
