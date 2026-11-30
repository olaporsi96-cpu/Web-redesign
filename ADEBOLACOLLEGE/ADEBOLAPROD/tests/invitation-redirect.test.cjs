const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createInvitationRedirect } = require('../utils/invitation-redirect.cjs');

test('invitation URLs use the configured local origin during development', () => {
  assert.equal(
    createInvitationRedirect('http://localhost:3000', '/auth/confirm?next=accept-student', 'development'),
    'http://localhost:3000/auth/confirm?next=accept-student',
  );
});

test('invitation URLs use the configured HTTPS origin for production', () => {
  assert.equal(
    createInvitationRedirect('https://adebolacollege.org', '/auth/confirm?next=accept-subadmin', 'production'),
    'https://adebolacollege.org/auth/confirm?next=accept-subadmin',
  );
});

test('production invitation URLs reject loopback hosts', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    assert.throws(
      () => createInvitationRedirect(`http://${host}:3000`, '/auth/confirm', 'production'),
      /must not point to localhost in production/,
    );
  }
});

test('invitation origin rejects missing, insecure, or path-bearing configuration', () => {
  assert.throws(() => createInvitationRedirect('', '/auth/confirm'), /APP_SITE_URL must be set/);
  assert.throws(() => createInvitationRedirect('http://example.org', '/auth/confirm', 'production'), /secure origin/);
  assert.throws(() => createInvitationRedirect('https://test.example.org/path', '/auth/confirm'), /secure origin/);
});
