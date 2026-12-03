import 'server-only';

import invitationRedirect from './invitation-redirect.cjs';
import { sendResendEmail } from './resend-email';

const { createInvitationRedirect } = invitationRedirect;

const accountFlows = {
  invite: {
    type: 'invite',
    route: (next) => `/auth/confirm?next=${encodeURIComponent(next)}`,
    subject: (label) => `You're invited to Adebola College as a ${label}`,
    instruction: 'Open the link and press “Accept invitation and continue” to create your password.',
    heading: 'Accept your Adebola College invitation',
    button: 'Accept invitation',
  },
  magiclink: {
    type: 'magiclink',
    route: (next) => `/auth/confirm?next=${encodeURIComponent(next)}`,
    subject: (label) => `Finish setting up your Adebola College ${label} account`,
    instruction: 'Open the link and press “Accept invitation and continue” to finish setting up your password.',
    heading: 'Finish setting up your Adebola College account',
    button: 'Continue account setup',
  },
  recovery: {
    type: 'recovery',
    route: (next) => `/auth/recovery/confirm?next=${encodeURIComponent(next)}`,
    subject: (label) => `Reset your Adebola College ${label} password`,
    instruction: 'Open the link and press “Continue to password reset” to choose a new password.',
    heading: 'Reset your Adebola College password',
    button: 'Continue to password reset',
  },
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

export async function sendAccountActionEmail({
  authAdmin,
  email,
  displayName,
  accountLabel,
  expectedUserId,
  userData,
  next,
  flow,
  onGenerated,
}) {
  const config = accountFlows[flow];
  const allowedNext = flow === 'invite' || flow === 'magiclink'
    ? ['accept-student', 'accept-subadmin']
    : ['student', 'subadmin'];

  if (
    !config
    || !authAdmin
    || typeof email !== 'string'
    || !email.trim()
    || !allowedNext.includes(next)
    || (flow !== 'invite' && (typeof expectedUserId !== 'string' || !expectedUserId))
    || (flow === 'invite' && expectedUserId && typeof expectedUserId !== 'string')
    || (onGenerated && typeof onGenerated !== 'function')
  ) {
    return { ok: false, error: 'The account email request is incomplete or invalid.' };
  }

  let redirectTo;
  try {
    redirectTo = createInvitationRedirect(
      process.env.APP_SITE_URL,
      config.route(next),
      process.env.NODE_ENV,
    );
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'APP_SITE_URL is not configured correctly.',
    };
  }

  const { data, error } = await authAdmin.auth.admin.generateLink({
    type: config.type,
    email: email.trim(),
    options: {
      redirectTo,
      ...(userData ? { data: userData } : {}),
    },
  });
  if (error) {
    return { ok: false, error: `Supabase could not generate the one-time link: ${error.message}` };
  }

  const userId = data?.user?.id;
  if (!userId || (expectedUserId && userId !== expectedUserId)) {
    return {
      ok: false,
      error: 'Supabase returned a link for a different or incomplete account. No email was sent.',
    };
  }

  if (onGenerated) {
    try {
      const persisted = await onGenerated(userId);
      if (!persisted?.ok) {
        return {
          ok: false,
          invitationCreated: true,
          error: persisted?.error || 'The invitation exists, but the account record could not be saved. Do not create a duplicate account.',
        };
      }
    } catch (persistError) {
      return {
        ok: false,
        invitationCreated: true,
        error: persistError instanceof Error
          ? `The invitation exists, but the account record could not be saved: ${persistError.message}. Do not create a duplicate account.`
          : 'The invitation exists, but the account record could not be saved. Do not create a duplicate account.',
      };
    }
  }

  const tokenHash = data?.properties?.hashed_token;
  if (typeof tokenHash !== 'string' || tokenHash.length < 20 || tokenHash.length > 512) {
    return {
      ok: false,
      invitationCreated: flow === 'invite',
      error: 'Supabase did not return a valid one-time token. The account was not deleted; ask an Admin to reissue its email.',
    };
  }

  // Build the first-party URL ourselves. The link scanner only sees this page;
  // the one-time Supabase token is exchanged after the recipient's explicit click.
  const actionUrl = new URL(redirectTo);
  actionUrl.searchParams.set('token_hash', tokenHash);
  actionUrl.searchParams.set('type', config.type);

  const name = displayName?.trim() || accountLabel;
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(actionUrl.toString());
  const safeAccountLabel = escapeHtml(accountLabel);
  const delivery = await sendResendEmail({
    to: email.trim(),
    subject: config.subject(accountLabel),
    text: [
      `Hello ${name},`,
      '',
      config.heading,
      config.instruction,
      actionUrl.toString(),
      '',
      'This is a one-time, time-limited link. Do not share it with anyone.',
      'If you did not expect this email, contact Adebola College.',
    ].join('\n'),
    html: `<p>Hello ${safeName},</p><h2>${config.heading}</h2><p>This email relates to your ${safeAccountLabel} account at Adebola College.</p><p>${config.instruction}</p><p><a href="${safeLink}">${config.button}</a></p><p>This is a one-time, time-limited link. Do not share it with anyone.</p><p>If you did not expect this email, contact Adebola College.</p>`,
  });

  if (!delivery.ok) {
    return {
      ok: false,
      invitationCreated: flow === 'invite',
      error: flow === 'invite'
        ? `The account was created, but the invitation email could not be sent: ${delivery.error}. Use Send account email to retry; do not create a duplicate.`
        : delivery.error,
    };
  }

  return {
    ok: true,
    sentTo: email.trim(),
    flow,
    ...(flow === 'invite' ? { invitationCreated: true } : {}),
  };
}
