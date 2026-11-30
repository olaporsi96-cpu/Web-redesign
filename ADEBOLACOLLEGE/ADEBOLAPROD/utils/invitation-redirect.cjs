function createInvitationRedirect(siteUrl, path, environment = process.env.NODE_ENV) {
  if (typeof siteUrl !== 'string' || !siteUrl.trim()) {
    throw new Error('APP_SITE_URL must be set to the current application origin.');
  }

  let origin;
  try {
    origin = new URL(siteUrl);
  } catch {
    throw new Error('APP_SITE_URL must be a valid application origin.');
  }

  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
  if (
    !['http:', 'https:'].includes(origin.protocol)
    || (origin.protocol !== 'https:' && !isLoopback)
    || (environment === 'production' && isLoopback)
    || origin.username
    || origin.password
    || origin.pathname !== '/'
    || origin.search
    || origin.hash
  ) {
    throw new Error(
      environment === 'production' && isLoopback
        ? 'APP_SITE_URL must not point to localhost in production.'
        : 'APP_SITE_URL must be a secure origin (HTTP is allowed only for local development).',
    );
  }

  return new URL(path, origin.origin).toString();
}

module.exports = { createInvitationRedirect };
