import 'server-only';

import invitationRedirect from './invitation-redirect.cjs';
import { sendResendEmail } from './resend-email';

const { createInvitationRedirect } = invitationRedirect;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

export async function resendPendingAccountActivation({
  authAdmin,
  email,
  displayName,
  accountLabel,
  expectedUserId,
  next,
}) {
  if (!authAdmin || typeof email !== 'string' || !email.trim()
    || typeof expectedUserId !== 'string' || !expectedUserId
    || !['accept-student', 'accept-subadmin'].includes(next)) {
    return { ok: false, error: 'The existing pending account could not be safely verified.' };
  }

  let redirectTo;
  try {
    redirectTo = createInvitationRedirect(
      process.env.APP_SITE_URL,
      `/auth/confirm?next=${next}`,
      process.env.NODE_ENV,
    );
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'The production website URL is not configured correctly.',
    };
  }

  // A normal invite creates a new Auth user. For an existing pending user,
  // generate a new one-time magic link rather than creating or deleting users.
  const { data, error } = await authAdmin.auth.admin.generateLink({
    type: 'magiclink',
    email: email.trim(),
    options: { redirectTo },
  });
  if (error) {
    return {
      ok: false,
      error: `Supabase could not issue a fresh activation link: ${error.message}`,
    };
  }

  if (!data?.user?.id || data.user.id !== expectedUserId) {
    return {
      ok: false,
      error: 'Supabase returned a link for a different account. No email was sent and no account was changed.',
    };
  }

  const tokenHash = data?.properties?.hashed_token;
  if (typeof tokenHash !== 'string' || tokenHash.length < 20 || tokenHash.length > 512) {
    return { ok: false, error: 'Supabase did not return a valid one-time activation token.' };
  }

  const activationUrl = new URL(redirectTo);
  activationUrl.searchParams.set('token_hash', tokenHash);
  activationUrl.searchParams.set('type', 'magiclink');

  const name = displayName?.trim() || accountLabel;
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(activationUrl.toString());
  const delivery = await sendResendEmail({
    to: email.trim(),
    subject: `Finish setting up your Adebola College ${accountLabel} account`,
    text: [
      `Hello ${name},`,
      '',
      'The Main Admin has issued a fresh activation link for your existing Adebola College account.',
      'Open this link yourself, then press “Accept invitation and continue” to set your password:',
      activationUrl.toString(),
      '',
      'This is a one-time link. Do not share it with anyone.',
    ].join('\n'),
    html: `<p>Hello ${safeName},</p><p>The Main Admin has issued a fresh activation link for your existing Adebola College account.</p><p>Open this link yourself, then press <strong>Accept invitation and continue</strong> to set your password.</p><p><a href="${safeLink}">Accept invitation</a></p><p>This is a one-time link. Do not share it with anyone.</p>`,
  });

  if (!delivery.ok) return delivery;
  return { ok: true, invitationResent: true };
}
