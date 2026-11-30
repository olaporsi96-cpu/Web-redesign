import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createAdminClient } from '../../../../utils/supabase/admin';
import {
  getCourseContentAuthorization,
  protectedContentError,
  streamPrivateStorageObject,
} from '../../../../utils/protected-course-content';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const samplePapers = new Set([
  'JSS1-EntranceExam-English.pdf',
  'JSS1-EntranceExam-Maths.pdf',
  'SSS1-EntranceExam-English.pdf',
  'SSS1-EntranceExam-Maths.pdf',
]);

function parseRange(value, size) {
  if (!value) return { start: 0, end: size - 1, status: 200 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return null;
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) return null;
  return { start, end: Math.min(end, size - 1), status: 206 };
}

function inlinePdfHeaders(filename, range, totalSize) {
  const headers = {
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'inline; filename="' + filename + '"',
    'Accept-Ranges': 'bytes',
    'Content-Length': String(range.end - range.start + 1),
    'Cache-Control': 'private, no-store, no-cache, must-revalidate',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
  };
  if (range.status === 206) {
    headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + totalSize;
  }
  return headers;
}

async function serveSamplePdf(request, filename) {
  if (!samplePapers.has(filename)) return protectedContentError(404, 'Sample paper was not found.');
  try {
    const bytes = await readFile(path.join(process.cwd(), 'private', 'admissions', filename));
    const range = parseRange(request.headers.get('range'), bytes.length);
    if (!range) {
      return new Response(null, {
        status: 416,
        headers: {
          'Accept-Ranges': 'bytes',
          'Content-Range': 'bytes */' + bytes.length,
          'Cache-Control': 'private, no-store, no-cache, must-revalidate',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    return new Response(request.method === 'HEAD' ? null : bytes.subarray(range.start, range.end + 1), {
      status: range.status,
      headers: inlinePdfHeaders(filename, range, bytes.length),
    });
  } catch {
    return protectedContentError(404, 'Sample paper was not found.');
  }
}

async function handle(request, context) {
  try {
    const { resource = [] } = await context.params;

    if (resource.length === 2 && resource[0] === 'sample') {
      return serveSamplePdf(request, resource[1]);
    }

    if (resource.length === 1 && resource[0] === 'featured') {
      const admin = createAdminClient();
      const { data: feature, error } = await admin.from('elearning_feature_settings')
        .select('video_path,video_file_name,published')
        .eq('id', true)
        .maybeSingle();
      if (error) return protectedContentError(503, 'The featured learning video is temporarily unavailable.');
      if (!feature?.published || !feature.video_path || !feature.video_file_name) {
        return protectedContentError(404, 'No featured learning video is currently available.');
      }
      return streamPrivateStorageObject({
        request,
        bucket: 'elearning-public-media',
        storagePath: feature.video_path,
        fileName: feature.video_file_name,
        mimeType: 'video/mp4',
      });
    }

    if (resource.length === 3 && resource[0] === 'course' && resource[2] === 'video') {
      const courseId = resource[1];
      const admin = createAdminClient();
      const { data: course, error } = await admin.from('courses')
        .select('id,video_path,video_file_name')
        .eq('id', courseId)
        .eq('status', 'published')
        .maybeSingle();
      if (error) return protectedContentError(503, 'Course video is temporarily unavailable.');
      if (!course?.video_path || !course.video_file_name) {
        return protectedContentError(404, 'Course video was not found.');
      }
      const access = await getCourseContentAuthorization(courseId);
      if (!access) return protectedContentError(403, 'Active course access is required.');
      return streamPrivateStorageObject({
        request,
        bucket: 'course-videos',
        storagePath: course.video_path,
        fileName: course.video_file_name,
        mimeType: 'video/mp4',
      });
    }

    if (resource.length === 2 && resource[0] === 'material') {
      const materialId = resource[1];
      const admin = createAdminClient();
      const { data: material, error: materialError } = await admin.from('course_materials')
        .select('id,course_id,lesson_id,storage_path,file_name,mime_type')
        .eq('id', materialId)
        .maybeSingle();
      if (materialError) return protectedContentError(503, 'Course material is temporarily unavailable.');
      if (!material || !['application/pdf', 'video/mp4'].includes(material.mime_type)) {
        return protectedContentError(404, 'Course material was not found.');
      }

      const { data: course, error: courseError } = await admin.from('courses')
        .select('id,status')
        .eq('id', material.course_id)
        .maybeSingle();
      if (courseError) return protectedContentError(503, 'Course material is temporarily unavailable.');
      if (!course || course.status !== 'published') return protectedContentError(404, 'Course material was not found.');

      if (material.lesson_id) {
        const { data: lesson, error: lessonError } = await admin.from('lessons')
          .select('id,status')
          .eq('id', material.lesson_id)
          .eq('course_id', material.course_id)
          .maybeSingle();
        if (lessonError) return protectedContentError(503, 'Course material is temporarily unavailable.');
        if (!lesson || lesson.status !== 'published') return protectedContentError(404, 'Course material was not found.');
      }

      const access = await getCourseContentAuthorization(material.course_id);
      if (!access) return protectedContentError(403, 'Active course access is required.');
      return streamPrivateStorageObject({
        request,
        bucket: 'course-materials',
        storagePath: material.storage_path,
        fileName: material.file_name,
        mimeType: material.mime_type,
      });
    }

    return protectedContentError(404, 'Learning content was not found.');
  } catch {
    return protectedContentError(503, 'Learning content is temporarily unavailable.');
  }
}

export const GET = handle;
export const HEAD = handle;
