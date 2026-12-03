const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('signed-in student payment approval and all rejected payments send the buyer status email', () => {
  const actions = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'catalogue-actions.js'), 'utf8');
  const review = actions.slice(
    actions.indexOf('export async function reviewPaymentOrderAction'),
    actions.indexOf('export async function retryOrderAdminEmailAction'),
  );
  assert.match(actions, /sendPaymentStatusEmail/);
  assert.match(review, /if \(!token\)/);
  assert.match(review, /sendPaymentStatusEmail\(buyerEmail, course\.title, approve, note\)/);
  assert.match(review, /The payment decision was saved, but the buyer status email failed/);
});

test('guest approval continues to send the secure access link rather than a duplicate status email', () => {
  const actions = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'catalogue-actions.js'), 'utf8');
  const review = actions.slice(
    actions.indexOf('export async function reviewPaymentOrderAction'),
    actions.indexOf('export async function retryOrderAdminEmailAction'),
  );
  assert.match(review, /const token = approve && !order\.profile_id/);
  assert.match(review, /sendGuestCourseAccessLink\(entitlement\.buyer_email, course\.title, token\)/);
  assert.match(review, /access_email_sent_at/);
});
