const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

const migration = read('supabase', 'migrations', '20261130000100_course_description_and_private_course_videos.sql');
const courseForm = read('app', 'admin', '_components', 'course-form.js');
const coursesPage = read('app', 'admin', '(protected)', 'courses', 'page.js');
const curriculumManager = read('app', 'admin', '_components', 'course-curriculum-manager.js');
const courseVideoManager = read('app', 'admin', '_components', 'course-video-manager.js');
const materialsPage = read('app', 'admin', '(protected)', 'materials', 'page.js');
const actions = read('app', 'admin', '(protected)', 'catalogue-actions.js');
const legacyLessons = read('app', 'admin', '(protected)', 'lessons', 'page.js');
const learningCatalogue = read('components', 'learning-catalogue.js');
const coursePage = read('app', 'e-learning', 'course', '[courseId]', 'page.js');
const guestCoursePage = read('app', 'e-learning', 'guest', '[courseId]', 'page.js');

test('course descriptions have no UI or database 500-character cap', () => {
  assert.match(migration, /drop constraint/i);
  assert.match(migration, /description stored as PostgreSQL text without an application-defined word or character limit/i);
  assert.doesNotMatch(migration, /length\(btrim\(course_description\)\) > 500/i);
  assert.match(courseForm, /Course description \(no word limit\)/);
  assert.doesNotMatch(courseForm, /textarea[^>]*maxLength=\{500\}/i);
});

test('curriculum administration is contained within the Courses workspace', () => {
  assert.match(coursesPage, /CourseCurriculumManager/);
  assert.match(coursesPage, /Manage curriculum/);
  assert.match(curriculumManager, /saveLessonAction/);
  assert.match(curriculumManager, /setLessonStatusAction/);
  assert.match(legacyLessons, /redirect\('\/admin\/courses'\)/);
});

test('each course can store one private MP4 up to 250 MB and learners receive signed URLs after access checks', () => {
  assert.match(migration, /course-videos/);
  assert.match(migration, /262144000/);
  assert.match(migration, /public = false/);
  assert.match(migration, /save_course_video/);
  assert.match(courseVideoManager, /250 MB/);
  assert.match(actions, /saveCourseVideoAction/);
  assert.match(coursePage, /has_course_access/);
  assert.match(coursePage, /createSignedUrl\(courseResult\.data\.video_path, 3600\)/);
  assert.match(guestCoursePage, /getGuestCourseAccess/);
  assert.match(guestCoursePage, /course-videos/);
});

test('Course Curriculum supports emailed private links', () => {
  assert.match(materialsPage, /Course Curriculum/);
  assert.match(materialsPage, /Email link/);
  assert.match(actions, /sendCourseMaterialLinkAction/);
  assert.match(actions, /createSignedUrl\(material\.storage_path, 24 \* 60 \* 60\)/);
});

test('public E-Learning catalogue uses Available Lessons wording', () => {
  assert.match(learningCatalogue, /Available Lessons/);
  assert.doesNotMatch(learningCatalogue, /<h2>Available courses<\/h2>/i);
});
