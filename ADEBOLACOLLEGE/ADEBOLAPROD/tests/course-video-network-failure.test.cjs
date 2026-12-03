const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'app', 'admin', '_components', 'course-video-manager.js'),
  'utf8',
);

test('Storage network errors are reported as an unknown upload state', () => {
  assert.match(source, /xhr\.onerror = \(\) => reject\(new Error\('The video upload could not reach Supabase Storage\./);
  assert.match(source, /No response was received/);
  assert.match(source, /Check the Storage bucket before retrying/);
});

test('cleanup runs only after a successful HTTP upload response', () => {
  assert.match(source, /let uploadConfirmed = false/);
  assert.match(source, /if \(xhr\.status >= 200 && xhr\.status < 300\)\s*\{\s*uploadConfirmed = true/);
  assert.match(source, /if \(uploadedPath && uploadConfirmed\)/);
});
