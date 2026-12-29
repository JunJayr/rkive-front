import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasRole, hasAnyRole, homeRouteForRoles, normalizeRoles,
  permissionsForRoles,
} from '../constants/rbac.ts';

test('faculty roles resolve explicitly and combine without inheritance', () => {
  assert.deepEqual(normalizeRoles(['panel', 'dean', 'panel']), ['panel', 'dean']);
  assert.deepEqual(normalizeRoles([]), []);
  assert.equal(hasRole(['panel'], 'department_head'), false);
  assert.equal(hasAnyRole(['panel', 'department_head'], ['department_head', 'dean']), true);
  assert.equal(hasAnyRole([], ['panel']), false);
  assert.equal(hasAnyRole(['admin'], ['panel', 'department_head', 'dean']), false);
});

test('permissions are the union of assigned roles only', () => {
  const perms = permissionsForRoles(['panel', 'dean']);
  assert.ok(perms.includes('panel.dashboard'));
  assert.ok(perms.includes('dean.final_approve'));
  assert.equal(perms.includes('department_head.dashboard'), false);
  assert.equal(perms.includes('admin.accounts'), false);
  assert.deepEqual(permissionsForRoles([]), []);
});

test('workspace home routes follow assigned roles', () => {
  for (const roles of [['panel'], ['dean', 'panel'], ['department_head', 'panel'], ['department_head', 'dean'], ['dean'], ['department_head']]) {
    assert.equal(homeRouteForRoles(roles), '/faculty/dashboard');
  }
  assert.equal(homeRouteForRoles(['admin']), '/admin');
  assert.equal(homeRouteForRoles(['student']), '/user');
  assert.equal(homeRouteForRoles([]), '/no-access');
});
