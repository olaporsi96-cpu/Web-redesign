'use server';

import 'server-only';
import { createClient } from '../../../../utils/supabase/server';
import invitationRedirect from '../../../../utils/invitation-redirect.cjs';

const { createInvitationRedirect } = invitationRedirect;

const allowedRoles = {
  student: 'student',
  subadmin: 'sub_admin',
};

export async function confirmPasswordRecoveryAfterUserClick({ tokenHash, type, next }) {
  if (
    type !== 'recovery'
    || typeof tokenHash !== 'string'
    || tokenHash.length < 20
    || tokenHash.length > 512
    || !allowedRoles[next]
  ) {
    return { ok: false, error: 'This password-reset link is incomplete or invalid. Request a fresh account email from the Main Admin.' };
  }

  let redirectTo;
  try {
    redirectTo = createInvitationRedirect(
      process.env.APP_SITE_URL,
      `/admin/password-recovery?next=${next}&mode=reset`,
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
    // This one-time token is exchanged only after the recipient clicks the
    // confirmation button. Mail scanners must not consume recovery tokens.
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'recovery',
    });

    if (error || !data.user?.id) {
      return {
        ok: false,
        error: 'This password-reset link has expired, was already used, or could not be verified. Ask the Main Admin to send a fresh account email.',
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profileError || profile?.role !== allowedRoles[next]) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: 'This reset link does not match the expected account type. Contact the College administrator.',
      };
    }

    return { ok: true, redirectTo };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to verify this password-reset link.',
    };
  }
}
