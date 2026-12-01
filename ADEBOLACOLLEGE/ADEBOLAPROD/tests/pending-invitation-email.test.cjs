const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('Admin-issued invitations, pending-account activation, and recovery use one first-party email helper', () => {
  const helper = fs.readFileSync(path.join(root, 'utils', 'account-action-email.js'), 'utf8');
  assert.match(helper, /authAdmin\.auth\.admin\.generateLink/);
  assert.match(helper, /invite:\s*\{[\s\S]*type:\s*'invite'/);
  assert.match(helper, /magiclink:\s*\{[\s\S]*type:\s*'magiclink'/);
  assert.match(helper, /recovery:\s*\{[\s\S]*type:\s*'recovery'/);
  assert.match(helper, /properties\?\.hashed_token/);
  assert.match(helper, /APP_SITE_URL/);
  assert.match(helper, /sendResendEmail/);
  assert.match(helper, /token_hash/);
  assert.doesNotMatch(helper, /inviteUserByEmail|deleteUser|createUser/);
});

test('Student and Sub-Admin invites persist profile records before sending the custom invitation email', () => {
  const student = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'students', 'actions.js'), 'utf8');
  const subAdmin = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'users', 'actions.js'), 'utf8');
  assert.match(student, /sendAccountActionEmail/);
  assert.match(student, /flow:\s*'invite'/);
  assert.match(student, /create_invited_student/);
  assert.match(student, /next:\s*'accept-student'/);
  assert.match(subAdmin, /sendAccountActionEmail/);
  assert.match(subAdmin, /flow:\s*'invite'/);
  assert.match(subAdmin, /assign_sub_admin/);
  assert.match(subAdmin, /next:\s*'accept-subadmin'/);
});

test('existing pending and confirmed accounts receive explicit activation or recovery emails without account deletion', () => {
  const student = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'students', 'actions.js'), 'utf8');
  const subAdmin = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'users', 'actions.js'), 'utf8');
  for (const source of [student, subAdmin]) {
    assert.match(source, /flow = emailAction === 'pending-invitation' \|\| emailAction === 'unconfirmed'[\s\S]*?'magiclink'[\s\S]*?'recovery'/);
    assert.match(source, /sendAccountActionEmail/);
    assert.doesNotMatch(source, /resetPasswordForEmail|resendPendingAccountActivation|deleteUser/);
  }
});
