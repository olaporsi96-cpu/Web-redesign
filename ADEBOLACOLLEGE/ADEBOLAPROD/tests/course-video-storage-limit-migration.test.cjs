const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('the database migration aligns the private course-videos bucket with the 50 MiB upload limit', () => {
  const sql = fs.readFileSync(
    path.join(root, 'supabase', 'migrations', '20261201000100_course_video_50mb_limit.sql'),
    'utf8',
  );
  const helper = fs.readFileSync(path.join(root, 'utils', 'course-video.cjs'), 'utf8');
  const actions = fs.readFileSync(path.join(root, 'app', 'admin', '(protected)', 'catalogue-actions.js'), 'utf8');
  assert.match(sql, /file_size_limit\s*=\s*52428800/);
  assert.match(sql, /bucket_id|course-videos/);
  assert.match(sql, /public\s*=\s*false/);
  assert.match(helper, /50 \* 1024 \* 1024/);
  assert.match(actions, /size > MAX_COURSE_VIDEO_BYTES/);
  assert.doesNotMatch(actions, /size > 250 \* 1000 \* 1000/);
});
