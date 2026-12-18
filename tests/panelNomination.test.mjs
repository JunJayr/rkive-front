import test from 'node:test';
import assert from 'node:assert/strict';
import { completedSteps, stages, submissionEvents } from '../app/user/panel-nomination/progress.ts';

test('the four nomination stages follow the current attempt and reset on revision', () => {
  assert.equal(stages.length, 4);
  assert.equal(completedSteps(null), 0);
  for (const status of ['draft', 'revision_required', 'rejected']) {
    assert.equal(completedSteps({ status, ready_for_department_head: true }), 0);
  }
  for (const status of ['submitted', 'pending']) {
    assert.equal(completedSteps({ status, attempt: 2, ready_for_department_head: true }), 1);
  }
  assert.equal(completedSteps({ status: 'replacement_required' }), 2);
  assert.equal(completedSteps({ status: 'panel_invited', ready_for_department_head: false }), 2);
  assert.equal(completedSteps({ status: 'panel_invited', ready_for_department_head: true }), 3);
  assert.equal(completedSteps({ status: 'approved', ready_for_department_head: false }), 4);
});

test('history orders prior decisions, current approvals, responses and legacy reviews without mutating records', () => {
  const history = [
    { attempt: 2, decided_at: '2026-03-02', role: 'panel_chair', decision: 'declined', comments: 'Unavailable' },
    { attempt: 1, decided_at: '2026-03-01', role: 'adviser', decision: 'revision_required', has_signature: true },
  ];
  const events = submissionEvents({
    attempt: 3, submission_history: history, submitted_at: '2026-03-03',
    adviser_approved_at: '2026-03-04', adviser_approved_by: 'Adviser',
    panel_invitations: [
      { responded_at: '2026-03-06', position_label: 'Chair', response: 'accepted' },
      { responded_at: '2026-03-05', position_label: 'Member', response: 'accepted' },
    ],
    approved_at: '2026-03-07', department_head_approved_at: '2026-03-07',
    reviews: [{ reviewer: 'Reviewer', status: 'pending' }],
  });
  assert.deepEqual(events.map(event => event.time), [
    '2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '',
  ]);
  assert.equal(history[0].attempt, 2);
  assert.equal(events[0].detail, 'Signed');
  assert.equal(events[1].detail, 'Unavailable');
  assert.equal(events[3].detail, 'Adviser');
  assert.deepEqual(submissionEvents({ attempt: 1 }), []);
});
