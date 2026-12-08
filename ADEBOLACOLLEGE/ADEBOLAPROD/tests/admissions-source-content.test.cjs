const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('Admissions page uses standardized-test wording, current fees and the corrected GTB account', () => {
  const page = fs.readFileSync(path.join(root, 'app', 'admissions', 'page.js'), 'utf8');

  for (const text of [
    'What is the expected age for admission?',
    'Which year groups are listed for admission?',
    'Which sample entrance examination papers are available?',
    'Which standardized tests does the College facilitate?',
    'JAMB Enrollment (Independent Registration)',
    'waec_neco_internal_price, waec_neco_external_price, kwara_bece_price',
    'WAEC/NECO Enrollment Form — Internal Candidate Registration Fee',
    'WAEC/NECO Enrollment Form — External Candidate Registration Fee',
    'Kwara State Basic Education Certificate Examination (BECE)',
    'Guaranty Trust Bank (GTB)',
    '0035028241',
    'contactus@adebolacollege.org',
    'For additional information about standardized examination registration, contact the College at contactus@adebolacollege.org.',
    'Frequently asked questions',
    'StandardizedExamForms',
  ]) assert.ok(page.includes(text), `Admissions content must include: ${text}`);
  assert.doesNotMatch(page, /computer-based testing|\bCBT\b/i, 'Admissions must not retain CBT wording.');
  assert.doesNotMatch(page, /0008456903|contactus@adebola\.org/i, 'Admissions must not retain the superseded bank details or email.');
});

test('standardized registration form validates and collects applicant email, 11-digit NIN, passport and optional receipt', () => {
  const form = fs.readFileSync(path.join(root, 'components', 'standardized-exam-forms.js'), 'utf8');
  const action = fs.readFileSync(path.join(root, 'app', 'admissions', 'actions.js'), 'utf8');

  assert.match(form, /name="applicant_email" type="email"/);
  assert.match(form, /name="nin"[^>]*pattern="\[0-9\]\{11\}"/);
  assert.match(form, /name="passport_photo" type="file"/);
  assert.match(form, /name="payment_proof"/);
  assert.match(form, /Proof of payment \(optional\)/);
  assert.match(form, /name="maiden_name"/);
  assert.match(form, /name="serial_number"/);
  assert.match(form, /name="jamb_subjects"/);
  assert.match(form, /headshot[\s\S]*not a full-body picture/i);
  assert.match(action, /!\/\^\\d\{11\}\$\//);
  assert.match(action, /contactus@adebolacollege\.org/);
  assert.match(action, /adebolacollege@gmail\.com/);
  assert.match(action, /validPassportPhoto/);
  assert.match(action, /const attachments = \[/);
  assert.match(action, /filename: `Adebola-\$\{exam\}-application\.pdf`/);
  assert.match(action, /filename: `Adebola-passport-photo\./);
  assert.match(action, /attachments,\s*replyTo: applicantEmail/);
  assert.match(action, /MAX_PAYMENT_PROOF_SIZE = 10 \* 1024 \* 1024/);
});

test('Admin price settings use current Supabase fee bands and secure Main Admin RPC', () => {
  const adminAction = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'settings', 'exam-pricing-actions.js'), 'utf8');
  const migration = fs.readFileSync(path.join(root, 'supabase', 'migrations', '20261204000100_final_december_release.sql'), 'utf8');
  assert.match(adminAction, /waec_neco_internal_price,waec_neco_external_price,kwara_bece_price/);
  assert.match(adminAction, /save_standardized_exam_prices_v2/);
  assert.match(migration, /public\.is_main_admin\(\)/);
  assert.match(migration, /0035028241/);
  assert.match(migration, /Guaranty Trust Bank \(GTB\)/);
  assert.match(migration, /waec_neco_internal_price numeric\(12,0\) not null default 50000/i);
  assert.match(migration, /waec_neco_external_price numeric\(12,0\) not null default 65000/i);
});

test('Student checkout uses server-issued signed proofs, active student checks, and duplicate feedback', () => {
  const actions = fs.readFileSync(path.join(root, 'app', 'e-learning', 'actions.js'), 'utf8');
  const catalogue = fs.readFileSync(path.join(root, 'components', 'learning-catalogue.js'), 'utf8');
  assert.match(actions, /createStudentProofUpload/);
  assert.match(actions, /profile\?\.role !== 'student'/);
  assert.match(actions, /!student\?\.is_active/);
  assert.match(actions, /createSignedUploadUrl\(path, \{ upsert: false \}\)/);
  assert.match(actions, /already awaiting Admin review/);
  assert.match(catalogue, /uploadToSignedUrl/);
  assert.match(catalogue, /catalogue-checkout-success/);
});

test('Admissions server action body limit accommodates the 2 MB passport and optional 10 MB receipt', () => {
  const config = fs.readFileSync(path.join(root, 'next.config.mjs'), 'utf8');
  const action = fs.readFileSync(path.join(root, 'app', 'admissions', 'actions.js'), 'utf8');
  assert.match(config, /bodySizeLimit: '15mb'/);
  assert.match(action, /MAX_PHOTO_SIZE = 2 \* 1024 \* 1024/);
  assert.match(action, /MAX_PAYMENT_PROOF_SIZE = 10 \* 1024 \* 1024/);
});

test('Employment enquiry CTA opens the internal Contact Us form', () => {
  const about = fs.readFileSync(path.join(root, 'app', 'about-us', 'page.js'), 'utf8');
  const contact = fs.readFileSync(path.join(root, 'app', 'contact-us', 'page.js'), 'utf8');
  assert.match(about, /href="\/contact-us#contact-form"/);
  assert.match(contact, /id="contact-form"/);
});
