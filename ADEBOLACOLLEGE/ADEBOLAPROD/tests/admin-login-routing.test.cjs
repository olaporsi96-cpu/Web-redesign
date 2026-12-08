const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function source(...parts) {
  return fs.readFileSync(path.join(root, ...parts), 'utf8');
}

test('Admin entry page exposes distinct Main Admin and Sub-Admin sign-in choices', () => {
  const chooser = source('app', 'admin', 'login', 'page.js');
  const mainLogin = source('app', 'admin', 'admin-login-portal.js');

  assert.match(chooser, /Choose your Admin portal/);
  assert.match(chooser, /admin-portal-options/);
  assert.match(chooser, /href="\/admin\/login\/main"/);
  assert.match(chooser, /href="\/admin\/login\/sub-admin"/);
  assert.doesNotMatch(chooser, /redirect\(['"]\/admin\/login\/main/);
  assert.match(mainLogin, /href="\/admin\/login\/sub-admin">Sub-Admin sign in/);
});

test('Sub-Admin sign-in still validates the Sub-Admin role and uses saved permission assignments', () => {
  const subAdminLogin = source('app', 'admin', 'sub-admin-login-portal.js');

  assert.match(subAdminLogin, /profile\.role !== 'sub_admin'/);
  assert.match(subAdminLogin, /from\('admin_permissions'\)/);
  assert.match(subAdminLogin, /getAdminLandingPath\(profile, permissions\)/);
});

test('invitation keeps the existing Sub-Admin profile and permission assignment path', () => {
  const actions = source('app', 'admin', '(protected)', 'users', 'actions.js');
  const migration = source('supabase', 'migrations', '20261107000100_admin_workflows_and_calendar.sql');

  assert.match(actions, /inviteUserByEmail/);
  assert.match(actions, /rpc\('assign_sub_admin'/);
  assert.match(migration, /role = 'sub_admin'/);
  assert.match(migration, /insert into public\.admin_permissions/i);
  assert.doesNotMatch(actions, /deleteUser/);
});

test('generic unauthenticated Admin entry points return to the portal chooser', () => {
  const proxy = source('proxy.js');
  const protectedLayout = source('app', 'admin', '(protected)', 'layout.js');
  const adminShell = source('app', 'admin', 'admin-shell.js');

  assert.match(proxy, /isStudentRoute \? '\/student\/login' : '\/admin\/login'/);
  assert.match(protectedLayout, /if \(!user\) redirect\('\/admin\/login'\)/);
  assert.match(adminShell, /router\.replace\('\/admin\/login'\)/);
  assert.match(adminShell, /window\.location\.replace\('\/admin\/login\?reason=inactivity'\)/);
});
