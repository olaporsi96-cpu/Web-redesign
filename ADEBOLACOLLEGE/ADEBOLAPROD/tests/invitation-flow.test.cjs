const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appRoot = path.join(__dirname, '..', 'app', 'admin', '(protected)');
const studentActions = fs.readFileSync(path.join(appRoot, 'students', 'actions.js'), 'utf8');
const subAdminActions = fs.readFileSync(path.join(appRoot, 'users', 'actions.js'), 'utf8');

test('invitation actions preflight existing records and never delete Auth users as compensation', () => {
  assert.match(studentActions, /\.from\('profiles'\)[\s\S]*?\.ilike\('email'/);
  assert.match(studentActions, /\.ilike\('student_number'/);
  assert.match(studentActions, /create_invited_student/);
  assert.match(subAdminActions, /\.from\('profiles'\)[\s\S]*?\.ilike\('email'/);
  assert.match(subAdminActions, /assign_sub_admin/);
  assert.doesNotMatch(studentActions, /deleteUser/);
  assert.doesNotMatch(subAdminActions, /deleteUser/);
});

test('partial invite persistence is returned as failure and blocks a second submission', () => {
  const accountEmailHelper = fs.readFileSync(
    path.join(__dirname, '..', 'utils', 'account-action-email.js'),
    'utf8',
  );
  assert.match(accountEmailHelper, /invitationCreated: true/);
  assert.match(accountEmailHelper, /The invitation was created, but the account record could not be saved/);
  assert.match(accountEmailHelper, /if \\(onGenerated\\)/);
  assert.match(studentActions, /onGenerated: async \\(userId\\)/);
  assert.match(subAdminActions, /onGenerated: async \\(userId\\)/);

  const studentForm = fs.readFileSync(path.join(appRoot, 'students', 'page.js'), 'utf8');
  const subAdminForm = fs.readFileSync(path.join(appRoot, 'users', 'page.js'), 'utf8');
  assert.match(studentForm, /response\\.rateLimited \\|\\| response\\.invitationCreated/);
  assert.match(subAdminForm, /response\\.invitationCreated/);
});

test('student and Sub-Admin invitation screens do not display TEST-only email warnings', () => {
  const studentForm = fs.readFileSync(path.join(appRoot, 'students', 'page.js'), 'utf8');
  const subAdminForm = fs.readFileSync(path.join(appRoot, 'users', 'page.js'), 'utf8');

  for (const source of [studentForm, subAdminForm]) {
    assert.doesNotMatch(source, /TEST email delivery is limited/i);
    assert.doesNotMatch(source, /SMTP is disabled/i);
    assert.doesNotMatch(source, /TEST or production SMTP configuration/i);
  }

  assert.doesNotMatch(studentActions, /TEST project email provider|TEST deployment/i);
  assert.doesNotMatch(subAdminActions, /TEST project email provider|TEST deployment/i);
});
