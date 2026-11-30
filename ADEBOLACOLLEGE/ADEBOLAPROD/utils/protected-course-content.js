import 'server-only';

import { createClient } from './supabase/server';
import { getGuestCourseAccess } from './guest-course-access';

export function maskViewerIdentity(email) {
  if (typeof email !== 'string' || !email.includes('@')) return 'Authorized learner';
  const parts = email.split('@');
  return (parts[0][0] || 'L') + '•••@' + parts.slice(1).join('@');
}

export async function getCourseContentAuthorization(courseId) {
  if (!/^[0-9a-f-]{36}$/i.test(courseId || '')) return null;

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && authError.name !== 'AuthSessionMissingError') {
    throw new Error('Unable to verify learner identity.');
  }

  if (user) {
    const { data: hasAccess, error: accessError } = await supabase.rpc('has_course_access', {
      requested_course_id: courseId,
    });
    if (accessError) throw new Error('Unable to verify course entitlement.');
    if (hasAccess) return { kind: 'student', viewerLabel: maskViewerIdentity(user.email) };
  }

  const guest = await getGuestCourseAccess(courseId);
  if (guest) {
    return { kind: 'guest', viewerLabel: maskViewerIdentity(guest.entitlement.buyer_email) };
  }
  return null;
}

function secureHeaders() {
  return {
    'Cache-Control': 'private, no-store, no-cache, must-revalidate',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Frame-Options': 'SAMEORIGIN',
  };
}

function inlineDisposition(fileName) {
  const name = String(fileName || 'learning-resource');
  const ascii = name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\;]/g, '_');
  return 'inline; filename="' + ascii + '"; filename*=UTF-8' + String.fromCharCode(39, 39) + encodeURIComponent(name);
}

export function protectedContentError(status, message) {
  return new Response(message, {
    status,
    headers: { ...secureHeaders(), 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export async function streamPrivateStorageObject({ request, bucket, storagePath, fileName, mimeType }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return protectedContentError(503, 'Learning content is temporarily unavailable.');
  }
  if (!['course-materials', 'course-videos', 'elearning-public-media'].includes(bucket)
    || typeof storagePath !== 'string'
    || !storagePath.trim()
    || storagePath.split('/').some((part) => !part || part === '.' || part === '..')) {
    return protectedContentError(404, 'Learning content was not found.');
  }

  const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/');
  const endpoint = supabaseUrl.replace(/\/+$/, '') + '/storage/v1/object/authenticated/' + bucket + '/' + encodedPath;
  const upstreamHeaders = new Headers({
    apikey: serviceRoleKey,
    Authorization: 'Bearer ' + serviceRoleKey,
    'Accept-Encoding': 'identity',
  });
  const range = request.headers.get('range');
  const ifRange = request.headers.get('if-range');
  if (range) upstreamHeaders.set('Range', range);
  if (ifRange) upstreamHeaders.set('If-Range', ifRange);

  let upstream;
  try {
    upstream = await fetch(endpoint, {
      method: request.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: upstreamHeaders,
      cache: 'no-store',
    });
  } catch {
    return protectedContentError(503, 'Learning content is temporarily unavailable.');
  }

  const headers = new Headers({
    ...secureHeaders(),
    'Content-Type': mimeType,
    'Content-Disposition': inlineDisposition(fileName),
    'Accept-Ranges': 'bytes',
  });
  for (const name of ['content-length', 'content-range']) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  if (!upstream.ok && upstream.status !== 206) {
    if (upstream.status === 416) return new Response(null, { status: 416, headers });
    if (upstream.status === 404) return protectedContentError(404, 'Learning content was not found.');
    return protectedContentError(502, 'Learning content is temporarily unavailable.');
  }

  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}
