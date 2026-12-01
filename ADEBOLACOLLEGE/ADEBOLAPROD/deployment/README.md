# Adebola College production release

This folder contains database changes that must be applied explicitly. The application archive is built on Ubuntu/Linux using Node.js 22 and contains the matching Next.js production output.

## Before replacing the cPanel application

1. Back up the current cPanel application directory and confirm that the current production app can be restored.
2. In the **MAIN** Supabase project (`wgixuojzjznktfbqelza`), open SQL Editor and run `migrations/20261201000100_course_video_50mb_limit.sql` from this package. Run it once. It changes only the private `course-videos` Storage bucket's file-size limit to 50 MiB and verifies that the bucket is private and MP4-only. It does not delete any existing file, payment, course, lesson, or entitlement.
3. Upload the single `adebola-production-build.tar.gz` to the cPanel application root and extract its contents directly into that root. Do not extract it into an extra nested folder.
4. In **Setup Node.js App**, use Node.js 22.x, Production mode, the existing `adebola-production` application root and startup file `server.js`. Run `npm ci --omit=dev` from the application root if cPanel has not already installed production dependencies.
5. Set the environment variables below, save, and restart the Node.js application.

## Required production environment

| Variable | Production value / purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://wgixuojzjznktfbqelza.supabase.co` (MAIN project) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | MAIN project's publishable key |
| `APP_SITE_URL` | `https://adebolacollege.org` (server runtime; no localhost) |
| `SUPABASE_SERVICE_ROLE_KEY` | MAIN project's service-role key; server-side only |
| `RESEND_API_KEY` | Server-only Resend API key used for application emails and reissued pending-account activation |
| `CONTACT_FROM_EMAIL` | Verified sender address accepted by Resend |
| `E_LEARNING_ADMIN_EMAIL` | Approved recipient for pending E-Learning order notifications |
| `SUB_ADMIN_ARCHIVING_ENABLED` | Keep the currently approved setting; only set to `true` after the corresponding archiving migration is installed |

Do not set `NEXT_PUBLIC_SITE_URL` in production. Do not put service-role keys or Resend secrets in a `NEXT_PUBLIC_` variable, in the archive, or in client code. Passenger supplies `PORT`; do not hardcode it.

## Supabase Auth email configuration

In MAIN Supabase **Authentication → URL Configuration**, set the Site URL to `https://adebolacollege.org` and allow the production callback paths used by the app. Do not allow localhost as a production redirect.

Configure a custom SMTP provider in MAIN Supabase for real Student and Sub-Admin recipients. The app's Resend variables do not configure Supabase Auth's built-in invite and password-recovery emails. Set the Invite User email template to send `{{ .RedirectTo }}&amp;token_hash={{ .TokenHash }}&amp;type=invite` to the app's `/auth/confirm` page. This page waits for the invitee to press **Accept invitation and continue** before exchanging the one-time token. Turn off email click tracking/link rewriting for Auth links. Keep the verified sender/domain SPF and DKIM settings valid.

For an existing unconfirmed Student or Sub-Admin, use the Admin **Send account email** action to issue a fresh magic link for that same Auth user. It does not recreate or delete the account. This action uses `RESEND_API_KEY` and `CONTACT_FROM_EMAIL`; both must be configured and the sender must be verified.

## Post-deployment checks

- Open the public home page, Admissions, Academics, Contact Us and E-Learning catalogue.
- Confirm “Email Admissions” and both curriculum request links navigate to `/contact-us`.
- Check that no production invite, course email or curriculum email uses localhost.
- Test a new Student invite and a new Sub-Admin invite with a controlled mailbox. Also test the Admin reissue action on an existing unconfirmed account.
- Test guest checkout without signing in, then test signed-in Student checkout. Review one test order in Admin and confirm the buyer receives the appropriate email.
- Existing guest entitlements remain in place. Do not approve payment again or grant access again just to correct an old email URL. Use the existing guest-access resend action, which rotates the link, after deployment.
- Test authorized Student and Guest lesson/video access, and confirm an unauthorized account cannot retrieve the protected resource.
- Test a small MP4 upload and verify the course video can play for a learner with course access.

The browser upload error “could not reach Supabase Storage” means the browser received no readable HTTP response. The app therefore does not issue a second cleanup request for an upload whose server-side status is unknown. Check MAIN Storage → Buckets → `course-videos` before retrying. The 50 MiB limit is separate from network, DNS, browser, or CORS reachability.

The PDF/video viewer can restrict direct access and ordinary download controls, but a normal browser cannot guarantee prevention of screenshots, screen recording, or filming the display with another device.
