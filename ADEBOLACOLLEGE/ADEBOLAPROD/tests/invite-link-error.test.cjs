const { test } = require('node:test');
const assert = require('node:assert/strict');
const { invitationLinkErrorMessage } = require('../utils/invite-link-error.cjs');

test('activation-unavailable guidance points to the configured Auth provider', () => {
  const message = invitationLinkErrorMessage('activation-unavailable');
  assert.match(message, /Auth email provider/);
  assert.match(message, /invitation status/);
  assert.doesNotMatch(message, /TEST/i);
});

test('invalid, expired, and already-used invitation links show a useful recovery message', () => {
  for (const code of ['invalid-invite', 'invite-verification']) {
    const message = invitationLinkErrorMessage(code);
    assert.match(message, /invalid, expired, or has already been used/);
    assert.match(message, /pending account/);
    assert.doesNotMatch(message, /TEST/i);
  }
});

test('unknown invitation error codes do not display a misleading error', () => {
  assert.equal(invitationLinkErrorMessage(null), '');
});
