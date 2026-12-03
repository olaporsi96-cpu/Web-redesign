const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_COURSE_VIDEO_BYTES,
  buildCourseVideoPath,
  isMp4Signature,
  validateCourseVideo,
} = require('../utils/course-video.cjs');

const courseId = '2fd22e63-32c2-4e86-a9a0-9f8d98bd7b81';

test('course video accepts a valid MP4 at or below the 50 MB limit', () => {
  const signature = new Uint8Array(12);
  signature.set([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109]);
  assert.equal(MAX_COURSE_VIDEO_BYTES, 50 * 1024 * 1024);
  assert.equal(isMp4Signature(signature), true);
  assert.deepEqual(validateCourseVideo({
    fileName: 'course-introduction.mp4',
    mimeType: 'video/mp4',
    size: 20 * 1024 * 1024,
    signature,
  }), { ok: true });
  assert.deepEqual(validateCourseVideo({
    fileName: 'maximum-size.mp4',
    mimeType: 'video/mp4',
    size: MAX_COURSE_VIDEO_BYTES,
    signature,
  }), { ok: true });
});

test('course video rejects non-MP4 files and files larger than 50 MB', () => {
  assert.equal(validateCourseVideo({
    fileName: 'course.mov',
    mimeType: 'video/quicktime',
    size: 1024,
  }).ok, false);
  assert.equal(validateCourseVideo({
    fileName: 'large.mp4',
    mimeType: 'video/mp4',
    size: MAX_COURSE_VIDEO_BYTES + 1,
  }).ok, false);
  assert.equal(validateCourseVideo({
    fileName: 'fake.mp4',
    mimeType: 'video/mp4',
    size: 1024,
    signature: new Uint8Array(16),
  }).ok, false);
});

test('course video paths are scoped to a valid course UUID', () => {
  assert.equal(
    buildCourseVideoPath(courseId, 'a1b2-demo.mp4'),
    `${courseId}/a1b2-demo.mp4`,
  );
  assert.throws(() => buildCourseVideoPath('../unsafe', 'video.mp4'));
});
