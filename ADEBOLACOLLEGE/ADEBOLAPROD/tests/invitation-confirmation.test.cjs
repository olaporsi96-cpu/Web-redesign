const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('the invitation landing page waits for an explicit user click before verifying the one-time token', () => {
  const page = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'page.js'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'invite-confirmation.js'), 'utf8');
  assert.match(page, /InviteConfirmation/);
  assert.match(client, /onClick=\{confirm\}/);
  assert.match(client, /confirmInvitationAfterUserClick/);
  assert.doesNotMatch(page + client, /verifyOtp/);
});

test('the invitation server action accepts invite and magiclink token hashes after the click', () => {
  const action = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'actions.js'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'invite-confirmation.js'), 'utf8');
  assert.match(action, /\['invite', 'magiclink'\]\.includes\(type\)/);
  assert.match(action, /accept-student/);
  assert.match(action, /accept-subadmin/);
  assert.match(action, /verifyOtp\(\{[\s\S]*token_hash: tokenHash[\s\S]*type,/);
  assert.match(action, /createInviteActivationToken/);
  assert.match(client, /\['invite', 'magiclink'\]\.includes\(type\)/);
});

test('password-recovery confirmation waits for an explicit click and checks the expected account role', () => {
  const page = fs.readFileSync(path.join(root, 'app', 'auth', 'recovery', 'confirm', 'page.js'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'app', 'auth', 'recovery', 'confirm', 'recovery-confirmation.js'), 'utf8');
  const action = fs.readFileSync(path.join(root, 'app', 'auth', 'recovery', 'confirm', 'actions.js'), 'utf8');
  assert.match(page, /RecoveryConfirmation/);
  assert.match(client, /onClick=\{confirm\}/);
  assert.match(client, /confirmPasswordRecoveryAfterUserClick/);
  assert.match(action, /type !== 'recovery'/);
  assert.match(action, /verifyOtp\(\{[\s\S]*token_hash: tokenHash[\s\S]*type: 'recovery'/);
  assert.match(action, /profile\?\.role !== allowedRoles\[next\]/);
});

test('password page only opens the new-password form after a valid recovery session is confirmed', () => {
  const page = fs.readFileSync(path.join(root, 'app', 'admin', 'password-recovery', 'page.js'), 'utf8');
  assert.match(page, /mode/);
  assert.match(page, /supabase\.auth\.getUser\(\)/);
  assert.match(page, /Your password-reset session is missing or expired/);
  assert.match(page, /supabase\.auth\.updateUser\(\{ password \}\)/);
});

test('legacy automatic GET invitation callback is not present', () => {
  assert.equal(fs.existsSync(path.join(root, 'app', 'auth', 'confirm', 'route.js')), false);
});
