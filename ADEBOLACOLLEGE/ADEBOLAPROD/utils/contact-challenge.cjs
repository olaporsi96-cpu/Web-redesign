const crypto = require('node:crypto');

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

function sign(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}

function createMathChallenge(secret, now = Date.now(), first, second) {
  if (typeof secret !== 'string' || secret.length < 16) {
    throw new Error('A contact challenge signing secret is required.');
  }
  const left = first ?? crypto.randomInt(1, 10);
  const right = second ?? crypto.randomInt(1, 10);
  const payload = {
    answer: left + right,
    expiresAt: now + CHALLENGE_TTL_MS,
    nonce: crypto.randomBytes(16).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return {
    question: `What is ${left} + ${right}?`,
    token: `${encoded}.${sign(encoded, secret)}`,
    expiresAt: payload.expiresAt,
  };
}

function verifyMathChallenge(token, answer, secret, now = Date.now()) {
  if (typeof token !== 'string' || typeof secret !== 'string' || secret.length < 16) return false;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const expected = sign(parts[0], secret);
  const suppliedBuffer = Buffer.from(parts[1]);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length
    || !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) return false;

  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    return Number.isInteger(payload.answer)
      && Number(answer) === payload.answer
      && Number.isFinite(payload.expiresAt)
      && payload.expiresAt >= now
      && typeof payload.nonce === 'string';
  } catch {
    return false;
  }
}

module.exports = { CHALLENGE_TTL_MS, createMathChallenge, verifyMathChallenge };
