const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('pending-account recovery generates a magic link for the existing Auth user, never a second invite user', () => {
  const helper = fs.readFileSync(path.join(root, 'utils', 'pending-invitation-email.js'), 'utf8');
  assert.match(helper, /authAdmin\.auth\.admin\.generateLink/);
  assert.match(helper, /type:\s*'magiclink'/);
  assert.match(helper, /data\?\.user\?\.id !== expectedUserId/);
  assert.match(helper, /data\?\.properties\?\.hashed_token/);
  assert.match(helper, /APP_SITE_URL/);
  assert.match(helper, /sendResendEmail/);
  assert.doesNotMatch(helper, /inviteUserByEmail|deleteUser|createUser/);
});

test('Student and Sub-Admin recovery actions use the same safe pending-account resend helper', () => {
  const student = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'students', 'actions.js'), 'utf8');
  const subAdmin = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'users', 'actions.js'), 'utf8');
  assert.match(student, /resendPendingAccountActivation/);
  assert.match(student, /next:\s*'accept-student'/);
  assert.match(subAdmin, /resendPendingAccountActivation/);
  assert.match(subAdmin, /next:\s*'accept-subadmin'/);
  assert.doesNotMatch(student.slice(student.indexOf('export async function sendStudentAccessEmail')), /inviteUserByEmail/);
  assert.doesNotMatch(subAdmin.slice(subAdmin.indexOf('export async function sendSubAdminAccessEmail')), /inviteUserByEmail/);
});
