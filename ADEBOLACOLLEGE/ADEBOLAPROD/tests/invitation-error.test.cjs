const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  invitationFailure,
  recoveryEmailFailure,
} = require('../utils/invitation-error.cjs');

test('rate-limited invitations explain the Auth email-provider restriction without assuming TEST', () => {
  const result = invitationFailure(new Error('email rate limit exceeded'), 'Sub-Admin');
  assert.equal(result.ok, false);
  assert.equal(result.rateLimited, true);
  assert.match(result.error, /Supabase Auth temporarily rate-limited email delivery/);
  assert.match(result.error, /authentication email provider settings and delivery logs/);
  assert.match(result.error, /The Sub-Admin invitation was not sent/);
  assert.doesNotMatch(result.error, /TEST|SMTP is not configured|2 emails per hour/i);
});

test('HTTP 429 Auth failures are classified as rate limited', () => {
  const result = invitationFailure({ status: 429, message: 'Too many requests' }, 'Sub-Admin');
  assert.equal(result.ok, false);
  assert.equal(result.rateLimited, true);
  assert.match(result.error, /The Sub-Admin invitation was not sent/);
});

test('rate-limited recovery emails are never reported as delivered', () => {
  const result = recoveryEmailFailure({ status: 429, message: 'Too many requests' });
  assert.equal(result.ok, false);
  assert.equal(result.rateLimited, true);
  assert.match(result.error, /The password-recovery email was not sent/);
  assert.doesNotMatch(result.error, /TEST|SMTP is not configured|2 emails per hour/i);
});

test('other Auth failures retain their actual diagnostic message', () => {
  assert.deepEqual(
    invitationFailure(new Error('SMTP server unavailable'), 'student'),
    { ok: false, error: 'Unable to send the student invitation: SMTP server unavailable' },
  );
});
