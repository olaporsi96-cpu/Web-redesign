const EMAIL_RATE_LIMIT_MESSAGE = 'Supabase Auth temporarily rate-limited email delivery. The request was not accepted. Check the project authentication email provider settings and delivery logs before retrying.';

function isEmailRateLimited(error) {
  const message = error instanceof Error ? error.message : String(error?.message || error || '');
  return error?.status === 429
    || error?.statusCode === 429
    || error?.code === 'over_email_send_rate_limit'
    || /email rate limit exceeded|rate limit|too many requests/i.test(message);
}

function invitationFailure(error, accountType) {
  const message = error instanceof Error ? error.message : String(error?.message || error || '');
  if (isEmailRateLimited(error)) {
    return {
      ok: false,
      rateLimited: true,
      error: `${EMAIL_RATE_LIMIT_MESSAGE} The ${accountType} invitation was not sent.`,
    };
  }

  return {
    ok: false,
    error: `Unable to send the ${accountType} invitation: ${message || 'Supabase Auth returned an unknown error.'}`,
  };
}

function recoveryEmailFailure(error) {
  const message = error instanceof Error ? error.message : String(error?.message || error || '');
  if (isEmailRateLimited(error)) {
    return {
      ok: false,
      rateLimited: true,
      error: `${EMAIL_RATE_LIMIT_MESSAGE} The password-recovery email was not sent.`,
    };
  }
  return {
    ok: false,
    error: `Unable to send the password-recovery email: ${message || 'Supabase Auth returned an unknown error.'}`,
  };
}

module.exports = { invitationFailure, isEmailRateLimited, recoveryEmailFailure };
