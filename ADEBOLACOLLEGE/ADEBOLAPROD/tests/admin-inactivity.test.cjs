const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const shell = fs.readFileSync(path.join(__dirname, '..', 'app', 'admin', 'admin-shell.js'), 'utf8');

test('Admin workspace signs out after 30 minutes without activity', () => {
  assert.match(shell, /30 \* 60 \* 1000/);
  assert.match(shell, /pointerdown/);
  assert.match(shell, /keydown/);
  assert.match(shell, /scroll/);
  assert.match(shell, /touchstart/);
  assert.match(shell, /mousemove/);
  assert.match(shell, /auth\.signOut\(\)/);
  assert.match(shell, /admin\/login\/main\?reason=inactivity/);
});

test('Admin activity is synchronized between tabs and cleared on manual logout', () => {
  assert.match(shell, /addEventListener\('storage'/);
  assert.match(shell, /ADMIN_ACTIVITY_STORAGE_KEY/);
  assert.match(shell, /removeItem\(ADMIN_ACTIVITY_STORAGE_KEY\)/);
});
