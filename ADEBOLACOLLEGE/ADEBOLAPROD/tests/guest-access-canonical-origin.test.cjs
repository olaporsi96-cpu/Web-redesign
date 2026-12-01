const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createInvitationRedirect } = require('../utils/invitation-redirect.cjs');

const root = path.join(__dirname, '..');

test('guest course redirect URLs use the configured public application origin', () => {
  const route = fs.readFileSync(
    path.join(root, 'app', 'e-learning', 'access', 'route.js'),
    'utf8',
  );
  const oldInternalHost = 'https://localhost:3000/e-learning/access?token=sample-token';

  const expected = createInvitationRedirect(
    'https://adebolacollege.org',
    '/e-learning/guest/bee23098-8964-45ee-8065-992eaaadcfe0',
    'production',
  );

  assert.equal(
    expected,
    'https://adebolacollege.org/e-learning/guest/bee23098-8964-45ee-8065-992eaaadcfe0',
  );
  assert.match(route, /process\.env\.APP_SITE_URL/);
  assert.match(route, /const courseUrl = publicUrl\(/);
  assert.match(route, /NextResponse\.redirect\(courseUrl/);
  assert.doesNotMatch(route, /NextResponse\.redirect\(\s*new URL\([^\n]*request\.url/);
  assert.notEqual(new URL(expected).origin, new URL(oldInternalHost).origin);
});

test('invalid or expired guest links also return to the public website, not the Passenger host', () => {
  const route = fs.readFileSync(
    path.join(root, 'app', 'e-learning', 'access', 'route.js'),
    'utf8',
  );
  assert.match(route, /invalidUrl = publicUrl\('\/e-learning\?access=invalid'\)/);
  assert.match(route, /NextResponse\.redirect\(invalidUrl/);
});
