'use server';

import 'server-only';
import { createClient } from '../../../../utils/supabase/server';
import { createAdminClient } from '../../../../utils/supabase/admin';
import adminAuthorization from '../../../../utils/admin-authorization.cjs';

const { isAdminEnabledProfile, isMainAdminProfile } = adminAuthorization;
const UPLOAD_BUCKET = process.env.ADMISSIONS_PAYMENT_PROOF_BUCKET || 'Proof of Payment';
const SIGNED_URL_TTL_SECONDS = 5 * 60;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireEnabledMainAdmin() {
  const sessionClient = await createClient();
  const { data: { user }, error: authError } = await sessionClient.auth.getUser();
  if (authError) throw new Error(`Unable to verify the Admin session: ${authError.message}`);
  if (!user) throw new Error('Sign in as the Main Admin to view admissions applications.');

  const { data: profile, error: profileError } = await sessionClient
    .from('profiles')
    .select('role, admin_enabled')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) throw new Error(`Unable to verify the Admin profile: ${profileError.message}`);
  if (!profile || !isMainAdminProfile(profile) || !isAdminEnabledProfile(profile)) {
    throw new Error('Only an enabled Main Admin can view standardized examination applications. These records contain sensitive candidate information.');
  }
  return createAdminClient();
}

function failure(error, operation) {
  return {
    ok: false,
    error: error instanceof Error ? `${operation}: ${error.message}` : `${operation} failed.`,
  };
}

export async function listAdmissionsApplications() {
  try {
    const admin = await requireEnabledMainAdmin();
    const { data, error } = await admin
      .from('standardized_exam_applications')
      .select('id,applicant_name,applicant_email,exam_key,exam_title,registration_fee,payment_proof_path,created_at')
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) throw error;
    return {
      ok: true,
      applications: data.map(({ payment_proof_path, ...item }) => ({
        ...item,
        has_payment_proof: Boolean(payment_proof_path),
      })),
    };
  } catch (error) {
    return failure(error, 'Loading admissions applications');
  }
}

export async function loadAdmissionsApplicationDetails(applicationId) {
  if (typeof applicationId !== 'string' || !UUID_RE.test(applicationId)) {
    return { ok: false, error: 'The application identifier is invalid.' };
  }
  try {
    const admin = await requireEnabledMainAdmin();
    const { data, error } = await admin
      .from('standardized_exam_applications')
      .select('id,applicant_name,applicant_email,exam_key,exam_title,registration_fee,application_data,passport_photo_path,passport_photo_name,passport_photo_mime_type,payment_proof_path,payment_proof_name,payment_proof_mime_type,email_delivery,created_at')
      .eq('id', applicationId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { ok: false, error: 'The admissions application could not be found.' };

    const bucket = admin.storage.from(UPLOAD_BUCKET);
    const [passportResult, proofResult] = await Promise.all([
      data.passport_photo_path
        ? bucket.createSignedUrl(data.passport_photo_path, SIGNED_URL_TTL_SECONDS)
        : Promise.resolve({ data: null, error: null }),
      data.payment_proof_path
        ? bucket.createSignedUrl(data.payment_proof_path, SIGNED_URL_TTL_SECONDS)
        : Promise.resolve({ data: null, error: null }),
    ]);
    if (passportResult.error) throw new Error(`Unable to open the passport photograph: ${passportResult.error.message}`);
    if (proofResult.error) throw new Error(`Unable to open the payment receipt: ${proofResult.error.message}`);

    const safeApplication = { ...data };
    delete safeApplication.passport_photo_path;
    delete safeApplication.payment_proof_path;
    return {
      ok: true,
      application: {
        ...safeApplication,
        passport_photo_url: passportResult.data?.signedUrl || '',
        payment_proof_url: proofResult.data?.signedUrl || '',
      },
    };
  } catch (error) {
    return failure(error, 'Loading application details');
  }
}
