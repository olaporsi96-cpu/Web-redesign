const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  CHALLENGE_TTL_MS,
  createMathChallenge,
  verifyMathChallenge,
} = require('../utils/contact-challenge.cjs');

const secret = 'contact-test-signing-secret-2026';

test('contact arithmetic challenge is signed and accepts only the correct answer', () => {
  const challenge = createMathChallenge(secret, 1_000, 4, 7);
  assert.equal(challenge.question, 'What is 4 + 7?');
  assert.equal(verifyMathChallenge(challenge.token, '11', secret, 1_001), true);
  assert.equal(verifyMathChallenge(challenge.token, '10', secret, 1_001), false);
});

test('contact arithmetic challenge expires and cannot be altered', () => {
  const challenge = createMathChallenge(secret, 1_000, 2, 3);
  assert.equal(verifyMathChallenge(challenge.token, 5, secret, 1_000 + CHALLENGE_TTL_MS + 1), false);
  assert.equal(verifyMathChallenge(`${challenge.token}x`, 5, secret, 1_001), false);
  assert.equal(verifyMathChallenge(challenge.token, 5, 'different-contact-signing-secret', 1_001), false);
});
