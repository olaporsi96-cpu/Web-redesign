const MAX_COURSE_VIDEO_BYTES = 250 * 1024 * 1024;

function isMp4Signature(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value || []);
  if (bytes.length < 12) return false;
  return String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp';
}

function validateCourseVideo({ fileName, mimeType, size, signature }) {
  if (typeof fileName !== 'string' || !fileName.trim() || fileName.length > 255) {
    return { ok: false, error: 'Choose a video with a valid filename.' };
  }
  if (!fileName.toLowerCase().endsWith('.mp4') || mimeType !== 'video/mp4') {
    return { ok: false, error: 'Course videos must be MP4 files.' };
  }
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_COURSE_VIDEO_BYTES) {
    return { ok: false, error: 'Course videos must be smaller than or equal to 250 MB.' };
  }
  if (signature && !isMp4Signature(signature)) {
    return { ok: false, error: 'The selected file does not have a valid MP4 signature.' };
  }
  return { ok: true };
}

function buildCourseVideoPath(courseId, uniqueName) {
  if (!/^[0-9a-f-]{36}$/i.test(courseId || '')
    || typeof uniqueName !== 'string'
    || !/^[A-Za-z0-9._-]{1,180}$/.test(uniqueName)) {
    throw new Error('Invalid course video storage path.');
  }
  return `${courseId}/${uniqueName}`;
}

module.exports = {
  MAX_COURSE_VIDEO_BYTES,
  buildCourseVideoPath,
  isMp4Signature,
  validateCourseVideo,
};
