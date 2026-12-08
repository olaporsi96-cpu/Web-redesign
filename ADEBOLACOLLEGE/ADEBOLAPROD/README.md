# Adebola College production application

The application is a Next.js 16 App Router server application using React 19 and Supabase Auth/Postgres. Run commands from this directory.

## Production release target

The production site is `https://adebolacollege.org`. The production Supabase project reference is `wgixuojzjznktfbqelza`.

This project is deployed as a **Node.js application in Namecheap cPanel**, not as a static website. Use the existing LIVE application shown in cPanel **Setup Node.js App**. Do not substitute the staging app or its application root. Record the exact LIVE application root from cPanel; it is not hard-coded in this package.

The production build is created by GitHub Actions on Linux using Node.js `22.23.5`, the production Supabase URL/publishable key, and `NEXT_PUBLIC_SITE_URL=https://adebolacollege.org`. The release archive contains the compiled `.next` output and the runtime files. It intentionally excludes `node_modules`, private `.env*` files, Git history, tests, and Supabase migration files.

## Supabase and server environment

The final December 2026 database migration must already have been reviewed and applied successfully to the intended LIVE Supabase project before deployment. Do not upload SQL migration files into the Node application root, and do not rerun an already-applied migration. This archive does not execute database migrations.

In cPanel's Node.js application environment, configure the production values:

- `NEXT_PUBLIC_SUPABASE_URL` — `https://wgixuojzjznktfbqelza.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — the LIVE project's publishable key; it must match the key used for this production build
- `NEXT_PUBLIC_SITE_URL` — `https://adebolacollege.org`
- `SUPABASE_SERVICE_ROLE_KEY` — LIVE service-role secret; server-side only, never place it in browser code or a public file
- `RESEND_API_KEY` — server-side Resend API key
- `CONTACT_FROM_EMAIL` — verified sender address for application emails
- `E_LEARNING_ADMIN_EMAIL` — approved recipient for pending E-Learning order notifications
- `SUB_ADMIN_ARCHIVING_ENABLED` — only set to `true` if the matching account-archiving database migration is installed in LIVE

The two `NEXT_PUBLIC_` Supabase values are embedded in the client bundle at build time. The cPanel values must match the LIVE values used by this build. Never put the service-role key, Resend key, or other private secrets in a `NEXT_PUBLIC_` variable. Supabase Auth invitation/confirmation/recovery email delivery also depends on the LIVE Supabase Auth email provider and redirect allow-list; configuring Resend for application emails does not configure Supabase Auth email delivery.

## Namecheap cPanel deployment

1. **Back up the current LIVE application first.** In cPanel Setup Node.js App, identify the existing production application for `adebolacollege.org`. Record its exact application root, Node.js version, application URL, and startup file. Do not deploy to `adebola-staging` or create a second app unless the owner explicitly intends that.
2. In File Manager, upload `adebola-production-build.tar.gz` to the LIVE application root and extract its contents **directly into that root**. Do not create an extra nested folder. Verify that `package.json`, `package-lock.json`, `server.js`, `next.config.mjs`, `proxy.js`, `public/`, and `.next/` are at the application root.
3. In Setup Node.js App, keep/select Node.js `22.23.5` (or a compatible supported version at least `20.9.0`), Production mode, the existing LIVE application root and `adebolacollege.org` application URL, and startup file `server.js`. Passenger supplies the `PORT` value; **do not set a fixed port**.
4. Install production dependencies once, from the application root. Preferred cPanel Terminal command: `npm ci --omit=dev`. Alternatively, use cPanel's Run NPM Install control if Terminal is unavailable. Do not run both methods. The prebuilt `.next` output is already present; do not rebuild on Windows or run `npm run build` in the hosting file manager.
5. Confirm the production environment variables above are set in the existing Node.js app settings. Keep all private secrets server-side.
6. Restart the application from Setup Node.js App. Test the public site, `/admin/login` portal chooser, Main Admin sign-in, Sub-Admin sign-in, a Sub-Admin dashboard section allowed by that account's existing permissions, a section the account is not allowed to access, student login, Admissions submission, and both student/guest E-Learning payment-proof flows.
7. If any test fails, capture the exact error and check cPanel Passenger/application logs before changing database roles or recreating accounts.

Do not upload this Node.js application as a static Netlify site. Do not delete existing uploads or persistent storage objects as part of extracting this application archive. Preserve the existing cPanel environment settings and back up the current release so rollback is possible.

## Build and automated test commands

The project defines:

- `npm ci` — install dependencies for development/build/test
- `npm test` — run unit and browser acceptance tests
- `npm run build` — production Next.js Webpack build
- `npm start` — start the Passenger-compatible Node server via `server.js`

The release workflow runs the Linux production build, starts the resulting server, runs all unit/browser acceptance tests, verifies `.next/BUILD_ID`, and packages the application. A successful CI run verifies the build and automated acceptance suite; it does not by itself verify LIVE DNS, cPanel runtime settings, the actual live Sub-Admin credentials, outbound email delivery, or live student payment transactions.

## Sub-Admin access behavior

The Admin entry point `/admin/login` presents separate Main Admin and Sub-Admin choices. Main Admin sign-in remains at `/admin/login/main`; invited Sub-Admins sign in at `/admin/login/sub-admin`. The Sub-Admin application still checks the existing Supabase profile role and reads the assigned permission rows. It does not elevate a Sub-Admin to Main Admin and does not recreate or reset an account. A real account must already have the correct `sub_admin` profile role, be enabled, and have its permissions assigned in the LIVE database.

## Deployment boundaries

The build archive intentionally does not include Supabase migration SQL. Database migration review/application is a separate step in the Supabase Dashboard for the correct project. No cPanel deployment, DNS change, database operation, or live-account password change is performed by building this archive.

## Standardized examination applications and payment proof

The public standardized-examination application form accepts an optional payment-proof file after the required passport photograph. Receipts may be JPEG, PNG, or PDF up to 10 MB. Submission remains possible when no receipt is attached. Both candidate files are uploaded server-side to the existing private Supabase Storage bucket configured by `ADMISSIONS_PAYMENT_PROOF_BUCKET` (defaults to `Proof of Payment`). The bucket must allow `image/jpeg`, `image/png`, and `application/pdf`, with a 10 MB limit.

Each new application is saved in `public.standardized_exam_applications`. Apply `supabase/migrations/20261208000100_standardized_exam_applications.sql` once to the intended LIVE Supabase project before deploying this code. The SQL migration is idempotent for the objects it creates, but production migration history should still be checked before rerunning it.

The Main Admin can review new applications at `/admin/admissions`. This route is restricted to an enabled Main Admin; Sub-Admins cannot access it. The dashboard creates five-minute signed URLs for the passport image and optional receipt from the private bucket. Applications submitted before the feature was deployed remain email-only and are not automatically imported into the new table.

Set `ADMISSIONS_PAYMENT_PROOF_BUCKET` to the exact Supabase Storage Bucket ID. Keep `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) server-only. These credentials are used by server actions only after verifying the signed-in user's enabled Main Admin profile for the dashboard; public application submissions use the server-side upload action. Never expose the secret in a `NEXT_PUBLIC_` variable.
