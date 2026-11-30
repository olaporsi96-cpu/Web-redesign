const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

test('all server-side email and invitation link generators use APP_SITE_URL', () => {
  const sources = [
    read('app', 'admin', '(protected)', 'students', 'actions.js'),
    read('app', 'admin', '(protected)', 'users', 'actions.js'),
    read('app', 'admin', '(protected)', 'catalogue-actions.js'),
    read('app', 'auth', 'confirm', 'actions.js'),
    read('utils', 'course-email.js'),
    read('utils', 'pending-invitation-email.js'),
  ];
  for (const source of sources) {
    assert.match(source, /APP_SITE_URL/);
    assert.doesNotMatch(source, /NEXT_PUBLIC_SITE_URL/);
  }
});

test('production invitation redirect helper rejects loopback origins', () => {
  const helper = read('utils', 'invitation-redirect.cjs');
  assert.match(helper, /environment === 'production' && isLoopback/);
  assert.match(helper, /must not point to localhost in production/);
});
