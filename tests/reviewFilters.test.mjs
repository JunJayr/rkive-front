import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defenseOutcome, endorsementOutcome, filterReviews, invitationItem, nominationOutcome, researchFields,
} from '../components/common/workflow/reviewFilters.ts';

test('defense queues separate department recommendations from Dean decisions', () => {
  const app = { status: 'panel_review', permissions: { can_recommend: true } };
  assert.equal(defenseOutcome(app, false), 'Needs Review');
  assert.equal(defenseOutcome(app, true), 'Waiting');
  const recommended = { status: 'recommended', permissions: { can_final_approve: true } };
  assert.equal(defenseOutcome(recommended, false), 'Approved');
  assert.equal(defenseOutcome(recommended, true), 'Needs Review');
  assert.equal(defenseOutcome({status:'recommended'}, true), 'Waiting');
  assert.equal(defenseOutcome({status:'revision_required'}, true), 'Declined');
});

test('search and department scope counts before sorting and pagination', () => {
  const items = Array.from({ length: 52 }, (_, i) => ({
    ...researchFields({
      research_title: `Solar study ${i}`, lead_researcher: 'Sam Lee',
      department: i === 51 ? 'Arts' : 'IT', proponents: [{ name: 'Jo', email: 'jo@example.com' }],
      submitted_at: new Date(2026, 0, i + 1).toISOString(),
    }),
    id: i, outcome: ['Approved', 'Declined', 'Needs Review'][i % 3],
  }));
  for (const query of ['JO@example.com', 'sam lee', 'solar']) {
    for (const size of [10, 25, 50]) {
      const result = filterReviews(items, 'All Submissions', query, 'IT', true, 1, size);
      assert.deepEqual(result.counts, { Approved: 17, Declined: 17, 'Needs Review': 17, 'All Submissions': 51 });
      assert.equal(result.rows.length, size);
      assert.equal(result.rows[0].id, 50);
      assert.equal(result.pages, Math.ceil(51 / size));
    }
  }
  const last = filterReviews(items, 'Needs Review', '', 'IT', false, 4, 10);
  assert.equal(last.current, 2);
  assert.equal(last.rows.length, 7);
  assert.equal(last.rows[0].id, 32);
  assert.equal(filterReviews(items, 'Declined', 'missing', '', true, 1, 10).rows.length, 0);
});

test('adviser and department head retain separate decisions until resubmission', () => {
  const row = { status: 'rejected', adviser_approved_at: '2026-01-01',
    my_reviews: [{ decision: 'rejected', date: '2026-01-02' }] };
  assert.equal(nominationOutcome(row, false), 'Approved');
  assert.equal(nominationOutcome(row, true), 'Declined');
  assert.equal(nominationOutcome({ ...row, my_reviews: [] }, true), 'Waiting');
  assert.equal(nominationOutcome({ ...row, status: 'submitted' }, false), 'Needs Review');
  assert.equal(nominationOutcome({ ...row, status: 'submitted' }, true), 'Waiting');
  assert.equal(nominationOutcome({ ...row, status: 'replacement_required' }, true), 'Waiting');
  assert.equal(nominationOutcome({ ...row, status: 'panel_invited', ready_for_department_head: false }, true), 'Waiting');
  assert.equal(nominationOutcome({ ...row, status: 'panel_invited', ready_for_department_head: true }, true), 'Needs Review');
  assert.equal(nominationOutcome({ ...row, status: 'panel_invited', ready_for_department_head: true,
    permissions: { can_review_as_head: false } }, true), 'Waiting');
});

test('panel responses and endorsements use the personal decision and attempt', () => {
  const app = { status: 'rejected', attempt: 1, my_reviews: [{ attempt: 1, decision: 'approved' }] };
  assert.equal(endorsementOutcome(app), 'Approved');
  assert.equal(endorsementOutcome({ ...app, attempt: 2 }), 'Waiting');
  assert.equal(endorsementOutcome({ ...app, attempt: 2, action: 'adviser_endorse' }), 'Needs Review');
  const response = (value, can_respond) => invitationItem({ application: app, response: value, can_respond }).outcome;
  assert.equal(response('pending', true), 'Needs Review');
  assert.equal(response('pending', false), 'Waiting');
  assert.equal(response('accepted', false), 'Approved');
  assert.equal(response('declined', false), 'Declined');
});
