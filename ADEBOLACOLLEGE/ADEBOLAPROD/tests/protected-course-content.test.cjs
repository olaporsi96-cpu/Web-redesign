const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

test('course video and PDF resources use server routes with per-request student or guest entitlement checks', () => {
  const helper = read('utils', 'protected-course-content.js');
  const route = read('app', 'api', 'course-content', '[...resource]', 'route.js');
  const studentCourse = read('app', 'e-learning', 'course', '[courseId]', 'page.js');
  const guestCourse = read('app', 'e-learning', 'guest', '[courseId]', 'page.js');
  const viewer = read('components', 'course-material-viewer.js');

  assert.match(helper, /rpc\('has_course_access'/);
  assert.match(helper, /getGuestCourseAccess/);
  assert.match(helper, /Range/);
  assert.match(helper, /no-store/);
  assert.match(route, /getCourseContentAuthorization\(courseId\)/);
  assert.match(route, /getCourseContentAuthorization\(material\.course_id\)/);
  assert.match(route, /resource\[0\] === 'sample'/);
  assert.match(studentCourse, /\/api\/course-content\/course\//);
  assert.match(guestCourse, /\/api\/course-content\/course\//);
  assert.doesNotMatch(studentCourse + guestCourse, /createSignedUrl/);
  assert.match(viewer, /ReadOnlyPdfViewer/);
  assert.match(viewer, /\/api\/course-content\/material/);
  assert.doesNotMatch(viewer, /signedUrl/);
});

test('video controls suppress ordinary browser download and PiP affordances and show a watermark', () => {
  const player = read('components', 'protected-video-player.js');
  assert.match(player, /controlsList="nodownload noplaybackrate noremoteplayback"/);
  assert.match(player, /disablePictureInPicture/);
  assert.match(player, /disableRemotePlayback/);
  assert.match(player, /onContextMenu/);
  assert.match(player, /ADEBOLA COLLEGE/);
});

test('emailed curriculum links open a protected viewer and do not disclose Storage signed URLs', () => {
  const actions = read('app', 'admin', '(protected)', 'catalogue-actions.js');
  const protectedPage = read('app', 'e-learning', 'material', '[materialId]', 'page.js');
  assert.match(actions, /e-learning\/material/);
  assert.match(actions, /does not grant course access/);
  assert.doesNotMatch(actions, /createSignedUrl\(material\.storage_path/);
  assert.match(protectedPage, /getCourseContentAuthorization/);
});

test('featured video Storage bucket is changed from public to private and served by app route', () => {
  const sql = read('supabase', 'migrations', '20261130000200_protect_public_learning_media.sql');
  const route = read('app', 'api', 'course-content', '[...resource]', 'route.js');
  const page = read('app', 'e-learning', 'page.js');
  assert.match(sql, /set public = false/i);
  assert.match(sql, /drop policy if exists elearning_public_video_read/i);
  assert.match(route, /elearning_feature_settings/);
  assert.match(page, /\/api\/course-content\/featured/);
  assert.doesNotMatch(page, /getPublicUrl/);
});

test('Admissions PDFs are moved out of public static files into a view-only application reader', () => {
  const admissions = read('app', 'admissions', 'page.js');
  const viewerPage = read('app', 'admissions', 'sample-paper', '[filename]', 'page.js');
  const route = read('app', 'api', 'course-content', '[...resource]', 'route.js');
  assert.match(admissions, /admissions\/sample-paper/);
  assert.match(viewerPage, /ReadOnlyPdfViewer/);
  assert.match(route, /private', 'admissions'/);
  assert.match(route, /Content-Disposition/);
  assert.match(route, /no-store/);
  assert.equal(fs.existsSync(path.join(root, 'public', 'downloads', 'admissions', 'JSS1-EntranceExam-English.pdf')), false);
});
