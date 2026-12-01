const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

test('all custom account and guest course email generators use the server-only public origin helper', () => {
  const sources = [
    read('utils', 'account-action-email.js'),
    read('utils', 'course-email.js'),
    read('app', 'auth', 'confirm', 'actions.js'),
    read('app', 'auth', 'recovery', 'confirm', 'actions.js'),
    read('app', 'e-learning', 'access', 'route.js'),
  ];
  for (const source of sources) {
    assert.match(source, /APP_SITE_URL|createInvitationRedirect/);
    assert.doesNotMatch(source, /NEXT_PUBLIC_SITE_URL/);
  }
});

test('production invitation redirect helper rejects loopback origins', () => {
  const helper = read('utils', 'invitation-redirect.cjs');
  assert.match(helper, /environment === 'production' && isLoopback/);
  assert.match(helper, /must not point to localhost in production/);
});
