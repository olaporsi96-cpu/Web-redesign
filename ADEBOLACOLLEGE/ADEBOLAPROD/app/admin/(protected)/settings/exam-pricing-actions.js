'use server';

import { createClient } from '../../../../utils/supabase/server';
import adminAuthorization from '../../../../utils/admin-authorization.cjs';

const { isAdminEnabledProfile, isMainAdminProfile } = adminAuthorization;

async function requireEnabledMainAdmin() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error('Unable to verify your Admin session: ' + authError.message);
  if (!user) throw new Error('Sign in as the Main Admin to manage examination fees.');

  const { data: profile, error } = await supabase.from('profiles')
    .select('role,admin_enabled').eq('id', user.id).maybeSingle();
  if (error) throw new Error('Unable to verify the Admin profile: ' + error.message);
  if (!profile || !isMainAdminProfile(profile) || !isAdminEnabledProfile(profile)) {
    throw new Error('Only an enabled Main Admin can manage standardized examination fees.');
  }
  return supabase;
}

function failure(error, operation) {
  return { ok: false, error: error instanceof Error ? operation + ': ' + error.message : operation + ' failed.' };
}

export async function loadStandardizedExamPrices() {
  try {
    const supabase = await requireEnabledMainAdmin();
    const { data, error } = await supabase.from('standardized_exam_prices')
      .select('waec_neco_internal_price,waec_neco_external_price,kwara_bece_price,updated_at').eq('id', true).single();
    if (error) throw error;
    return { ok: true, data };
  } catch (error) {
    return failure(error, 'Loading examination fees');
  }
}

export async function saveStandardizedExamPrices(input) {
  if (!input || !['internal', 'external', 'kwaraBece'].every((key) =>
    Number.isSafeInteger(input[key]) && input[key] >= 0 && input[key] <= 100000000)) {
    return { ok: false, error: 'Enter valid whole-number examination fees in Naira.' };
  }
  try {
    const supabase = await requireEnabledMainAdmin();
    const { error } = await supabase.rpc('save_standardized_exam_prices_v2', {
      configured_internal_price: input.internal,
      configured_external_price: input.external,
      configured_kwara_bece_price: input.kwaraBece,
    });
    if (error) throw error;
    return { ok: true };
  } catch (error) {
    return failure(error, 'Saving examination fees');
  }
}
