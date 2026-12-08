const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const auth = require('../utils/admin-authorization.cjs');

const root = path.join(__dirname, '..');
function source(...parts) {
  return fs.readFileSync(path.join(root, ...parts), 'utf8');
}

test('payment proof remains optional in the public standardized examination form', () => {
  const form = source('components', 'standardized-exam-forms.js');
  assert.match(form, /name="payment_proof"/);
  assert.match(form, /Proof of payment \(optional\)/);
  assert.doesNotMatch(form.match(/<input name="payment_proof"[^>]*>/)?.[0] || '', /required/);
});

test('applications and both uploaded files are stored through the private server-side bucket', () => {
  const action = source('app', 'admissions', 'actions.js');
  assert.match(action, /createAdminClient\(\)/);
  assert.match(action, /\.from\(UPLOAD_BUCKET\)\.upload\(/);
  assert.match(action, /passportPhotoPath/);
  assert.match(action, /paymentProofPath/);
  assert.match(action, /from\('standardized_exam_applications'\)/);
});

test('admissions dashboard actions are Main Admin-only and issue short-lived signed file links', () => {
  const actions = source('app', 'admin', '(protected)', 'admissions', 'actions.js');
  assert.match(actions, /isMainAdminProfile\(profile\)/);
  assert.match(actions, /SIGNED_URL_TTL_SECONDS = 5 \* 60/);
  assert.match(actions, /createSignedUrl/);
  assert.match(actions, /standardized_exam_applications/);
});

test('Sub-Admins cannot access the new admissions dashboard route even with unrelated permissions', () => {
  const main = { role: 'main_admin', admin_enabled: true };
  const sub = { role: 'sub_admin', admin_enabled: true };
  assert.equal(auth.hasAdminRouteAccess(main, '/admin/admissions', []), true);
  assert.equal(auth.hasAdminRouteAccess(sub, '/admin/admissions', ['manage_admin_users', 'view_students', 'view_dashboard']), false);
});

test('database migration denies browser-role access and enables RLS', () => {
  const migration = source('supabase', 'migrations', '20261208000100_standardized_exam_applications.sql');
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.standardized_exam_applications from public, anon, authenticated/i);
  assert.match(migration, /grant all on table public\.standardized_exam_applications to service_role/i);
});
