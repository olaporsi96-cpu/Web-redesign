const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('the invite landing page presents confirmation UI and does not consume a token on page load', () => {
  const page = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'page.js'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'invite-confirmation.js'), 'utf8');
  assert.match(page, /InviteConfirmation/);
  assert.match(client, /onClick=\{confirm\}/);
  assert.match(client, /confirmInvitationAfterUserClick/);
  assert.doesNotMatch(page + client, /verifyOtp/);
});

test('the server action validates invite type and destination before exchanging token hash', () => {
  const action = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'actions.js'), 'utf8');
  assert.match(action, /\['invite', 'magiclink'\]\.includes\(type\)/);
  assert.match(action, /accept-student/);
  assert.match(action, /accept-subadmin/);
  assert.match(action, /verifyOtp\(\{[\s\S]*token_hash: tokenHash[\s\S]*type,/);
  assert.match(action, /httpOnly:\s*true/);
  assert.match(action, /createInviteActivationToken/);
});

test('the explicit confirmation screen accepts normal invitations and reissued magic links', () => {\n  const client = fs.readFileSync(path.join(root, 'app', 'auth', 'confirm', 'invite-confirmation.js'), 'utf8');\n  assert.match(client, /\['invite', 'magiclink'\]\.includes\(type\)/);\n});\n\ntest('legacy automatic GET callback is removed to stop prefetches consuming invitation links', () => {
  assert.equal(fs.existsSync(path.join(root, 'app', 'auth', 'confirm', 'route.js')), false);
});
