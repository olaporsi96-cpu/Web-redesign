import { NextResponse } from 'next/server';
import guestAccess from '../../../utils/guest-access.cjs';
import invitationRedirect from '../../../utils/invitation-redirect.cjs';
import { createAdminClient } from '../../../utils/supabase/admin';

const { createInvitationRedirect } = invitationRedirect;

export const dynamic = 'force-dynamic';

function publicUrl(path) {
  return createInvitationRedirect(
    process.env.APP_SITE_URL,
    path,
    process.env.NODE_ENV,
  );
}

export async function GET(request) {
  let invalidUrl;
  try {
    // Passenger may expose an internal localhost URL in request.url.
    // All redirects must use the public production origin instead.
    invalidUrl = publicUrl('/e-learning?access=invalid');
  } catch {
    return new NextResponse('Course access is temporarily unavailable. Please contact Adebola College.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
    });
  }

  const token = new URL(request.url).searchParams.get('token');
  if (!guestAccess.isGuestAccessToken(token)) {
    return NextResponse.redirect(invalidUrl, {
      status: 303,
      headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
    });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc('get_guest_course_access', {
      token_digest: guestAccess.hashGuestAccessToken(token),
    });
    if (error) throw new Error('Unable to verify the guest access link.');
    const entitlement = data?.[0];
    if (!entitlement || !Number.isFinite(Date.parse(entitlement.expires_at))) {
      return NextResponse.redirect(invalidUrl, {
        status: 303,
        headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
      });
    }

    const courseUrl = publicUrl(
      `/e-learning/guest/${encodeURIComponent(entitlement.course_id)}`,
    );
    const response = NextResponse.redirect(courseUrl, {
      status: 303,
      headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
    });
    response.cookies.set('adebola_guest_access', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      expires: new Date(entitlement.expires_at),
      maxAge: 7 * 24 * 60 * 60,
    });
    return response;
  } catch {
    return new NextResponse('Unable to verify this course-access link. Please try again later.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
    });
  }
}
