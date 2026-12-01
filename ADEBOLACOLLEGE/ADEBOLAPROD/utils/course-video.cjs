const MAX_COURSE_VIDEO_BYTES = 50 * 1024 * 1024;

function isMp4Signature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return false;
  return bytes[4] === 0x66
    && bytes[5] === 0x74
    && bytes[6] === 0x79
    && bytes[7] === 0x70
    && ['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V '].some((brand) => (
      bytes[8] === brand.charCodeAt(0)
      && bytes[9] === brand.charCodeAt(1)
      && bytes[10] === brand.charCodeAt(2)
      && bytes[11] === brand.charCodeAt(3)
    ));
}

function validateCourseVideo({ fileName, mimeType, size, signature }) {
  if (typeof fileName !== 'string' || !fileName.toLowerCase().endsWith('.mp4')) {
    return { ok: false, error: 'Choose an MP4 video file.' };
  }
  if (mimeType && mimeType !== 'video/mp4') {
    return { ok: false, error: 'The selected file must be an MP4 video.' };
  }
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_COURSE_VIDEO_BYTES) {
    return { ok: false, error: 'Course videos must be 50 MB or smaller.' };
  }
  if (signature && !isMp4Signature(signature)) {
    return { ok: false, error: 'The selected file does not have a valid MP4 signature.' };
  }
  return { ok: true };
}

function buildCourseVideoPath(courseId, fileName) {
  if (typeof courseId !== 'string' || !/^[0-9a-f-]{36}$/i.test(courseId)) {
    throw new Error('A valid course identifier is required.');
  }
  if (typeof fileName !== 'string' || !/^[A-Za-z0-9._-]{1,180}$/.test(fileName)) {
    throw new Error('The video file name contains unsupported characters.');
  }
  return `${courseId}/${fileName}`;
}

module.exports = {
  MAX_COURSE_VIDEO_BYTES,
  buildCourseVideoPath,
  isMp4Signature,
  validateCourseVideo,
};
