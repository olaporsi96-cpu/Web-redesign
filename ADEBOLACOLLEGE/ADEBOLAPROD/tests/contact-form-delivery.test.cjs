const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const api = fs.readFileSync(path.join(root, 'app', 'api', 'contact', 'route.js'), 'utf8');
const page = fs.readFileSync(path.join(root, 'app', 'contact-us', 'page.js'), 'utf8');
const resend = fs.readFileSync(path.join(root, 'utils', 'resend-email.js'), 'utf8');

test('Contact Us sends to the College recipient through the server-side Resend helper', () => {
  assert.match(api, /const RECIPIENT = 'contactus@adebolacollege\.org'/);
  assert.match(api, /sendResendEmail\(/);
  assert.match(api, /replyTo: email/);
  assert.match(api, /verifyMathChallenge/);
  assert.match(api, /rateLimited\(/);
  assert.match(resend, /reply_to: replyTo/);
});

test('Contact Us form submits to the API and displays Send Email', () => {
  assert.match(page, /fetch\('\/api\/contact'/);
  assert.match(page, /Send Email/);
  assert.doesNotMatch(page, /Prepare Email|mailto:\$\{settings\.contactEmail\}/);
  assert.match(page, /captchaAnswer/);
  assert.match(page, /challengeToken/);
});
