'use server';

import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '../../../utils/supabase/server';
import invitationRedirect from '../../../utils/invitation-redirect.cjs';
import inviteActivation from '../../../utils/invite-activation.cjs';

const { createInvitationRedirect } = invitationRedirect;
const {
  INVITE_ACTIVATION_COOKIE,
  createInviteActivationToken,
  INVITE_ACTIVATION_TTL_MS,
} = inviteActivation;

const invitationTargets = {
  'accept-student': '/student/login',
  'accept-subadmin': '/admin/login/sub-admin',
};

export async function confirmInvitationAfterUserClick({ tokenHash, type, next }) {
  if (type !== 'invite' || typeof tokenHash !== 'string' || tokenHash.length < 20 || tokenHash.length > 512) {
    return { ok: false, error: 'This invitation link is incomplete or invalid. Ask the Main Admin to send a new invitation.' };
  }

  const signInRoute = invitationTargets[next];
  if (!signInRoute) {
    return { ok: false, error: 'This invitation has an invalid account destination. Ask the Main Admin to check the invitation.' };
  }

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    return { ok: false, error: 'Invitation activation is not configured on the server. Contact the College administrator.' };
  }

  let redirectTo;
  try {
    redirectTo = createInvitationRedirect(
      process.env.APP_SITE_URL,
      `/auth/accept-invite?next=${encodeURIComponent(signInRoute)}`,
      process.env.NODE_ENV,
    );
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'The production website URL is not configured correctly.',
    };
  }

  try {
    const supabase = await createClient();

    // This exchange must happen only after the invitee presses the confirmation button.
    // Email link scanners can prefetch GET requests, so the page itself never consumes
    // this one-time token.
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'invite',
    });

    if (error || !data.user?.id) {
      return {
        ok: false,
        error: 'This invitation link has expired, was already used, or could not be verified. Ask the Main Admin to check the existing pending account and send a fresh invitation.',
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(
      INVITE_ACTIVATION_COOKIE,
      createInviteActivationToken(data.user.id, secret),
      {
        httpOnly: true,
        maxAge: INVITE_ACTIVATION_TTL_MS / 1000,
        path: '/',
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      },
    );

    return { ok: true, redirectTo };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to verify this invitation. Please try again or contact the College administrator.',
    };
  }
}
