const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('the invite landing page does not consume a one-time token on page load', () => {
  const page = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'page.js'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'invite-confirmation.js'), 'utf8');
  assert.match(page, /InviteConfirmation/);
  assert.match(client, /onClick=\{confirm\}/);
  assert.match(client, /confirmInvitationAfterUserClick/);
  assert.doesNotMatch(page + client, /verifyOtp/);
});

test('the server exchanges only supported invite and magic-link token types after the button click', () => {
  const action = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'actions.js'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'invite-confirmation.js'), 'utf8');
  assert.match(action, /\['invite', 'magiclink'\]\.includes\(type\)/);
  assert.match(action, /accept-student/);
  assert.match(action, /accept-subadmin/);
  assert.match(action, /verifyOtp\(\{[\s\S]*token_hash: tokenHash[\s\S]*type,/);
  assert.match(action, /httpOnly:\s*true/);
  assert.match(action, /createInviteActivationToken/);
  assert.match(client, /\['invite', 'magiclink'\]\.includes\(type\)/);
});

test('legacy automatic GET callback is removed to stop prefetches consuming invitation links', () => {
  assert.equal(fs.existsSync(path.join(root, 'app', 'auth', 'confirm', 'route.js')), false);
});
