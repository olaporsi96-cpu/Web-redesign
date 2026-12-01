const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'components', 'learning-catalogue.js'),
  'utf8',
);

test('guest receipt upload and order submission execute before any student Auth lookup', () => {
  const guestBranch = source.indexOf("if (checkoutMode === 'guest')");
  const authLookup = source.indexOf('await supabase.auth.getUser()', guestBranch);
  const guestReturn = source.indexOf('return;', guestBranch);
  assert.notEqual(guestBranch, -1);
  assert.notEqual(guestReturn, -1);
  assert.ok(authLookup > guestReturn, 'student Auth lookup must be after guest checkout returns');
  assert.match(source, /createGuestProofUpload\(proof\.name, mimeType, proof\.size\)/);
  assert.match(source, /submitGuestCourseOrder\(/);
});

test('student checkout still verifies the signed-in student session', () => {
  const guestReturn = source.indexOf('return;', source.indexOf("if (checkoutMode === 'guest')"));
  const authLookup = source.indexOf('await supabase.auth.getUser()', guestReturn);
  assert.ok(authLookup > guestReturn);
  assert.match(source, /if \(!user\) throw new Error\('Sign in with an active student account/);
  assert.match(source, /submitCourseOrder\(selectedCourse, reference\.trim\(\), path\)/);
});

test('an absent Auth session does not block guest checkout mode selection', () => {
  const effect = source.slice(source.indexOf('async function checkSession'), source.indexOf('checkSession();'));
  assert.match(effect, /setCheckoutMode\('guest'\)/);
  assert.doesNotMatch(effect, /setMessage\(.*sign-in status/i);
});
