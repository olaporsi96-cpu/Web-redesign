'use server';

import { sendResendEmail } from '../../utils/resend-email';
import { createAdmissionsApplicationPdf } from '../../utils/admissions-pdf';
import { createClient } from '../../utils/supabase/server';

const RECIPIENTS = [
  'contactus@adebolacollege.org',
  'adebolacollege@gmail.com',
];
const EXAMS = {
  jamb: { title: 'JAMB Enrollment (Independent Registration)', priceKey: null },
  waec_neco_internal: { title: 'WAEC/NECO Enrollment Form — Internal Candidate', priceKey: 'waec_neco_internal_price' },
  waec_neco_external: { title: 'WAEC/NECO Enrollment Form — External Candidate', priceKey: 'waec_neco_external_price' },
  kwara_bece: { title: 'Kwara State Basic Education Certificate Examination (BECE)', priceKey: 'kwara_bece_price' },
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PHOTO_SIZE = 2 * 1024 * 1024;

function clean(formData, name, max = 180) {
  return String(formData.get(name) || '').trim().replace(/[\r\n\t]+/g, ' ').slice(0, max);
}

function validPassportPhoto(file, bytes) {
  if (!file || !bytes?.length || file.size > MAX_PHOTO_SIZE) return false;
  if (file.type === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === 'image/png') return bytes.length >= 8
    && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return false;
}

async function loadCurrentFee(priceKey) {
  if (!priceKey) return 'Independent registration';
  const supabase = await createClient();
  const { data, error } = await supabase.from('standardized_exam_prices')
    .select('waec_neco_internal_price,waec_neco_external_price,kwara_bece_price')
    .eq('id', true).maybeSingle();
  if (error || !data) throw new Error('Current standardized examination fees are unavailable. Please contact the College and try again later.');
  const value = data[priceKey];
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    throw new Error('The selected examination fee is not configured. Please contact the College.');
  }
  return Number(value);
}

export async function submitAdmissionsApplication(previousState, formData) {
  if (clean(formData, 'website', 120)) return { ok: true, message: 'Your application was submitted.' };

  const exam = clean(formData, 'exam', 40);
  const config = EXAMS[exam];
  if (!config) return { ok: false, message: 'Choose a valid standardized examination form.' };

  const applicantEmail = clean(formData, 'applicant_email', 254).toLowerCase();
  if (!EMAIL_RE.test(applicantEmail)) return { ok: false, message: 'Enter a valid applicant email address.' };
  const nin = String(formData.get('nin') || '').trim();
  if (!/^\d{11}$/.test(nin)) return { ok: false, message: 'Enter a valid Nigerian NIN containing exactly 11 digits.' };
  if (['surname', 'first_name', 'mobile', 'date_of_birth', 'address'].some((key) => !clean(formData, key, 900))) {
    return { ok: false, message: 'Complete the required name, phone, date of birth, and address fields.' };
  }
  const guardianEmail = clean(formData, 'guardian_email', 254).toLowerCase();
  if (guardianEmail && !EMAIL_RE.test(guardianEmail)) return { ok: false, message: 'Enter a valid parent/guardian email address or leave it blank.' };

  const photo = formData.get('passport_photo');
  if (!photo || typeof photo.arrayBuffer !== 'function' || !photo.size || photo.size > MAX_PHOTO_SIZE) {
    return { ok: false, message: 'Upload a passport headshot photograph in JPG or PNG format (maximum 2 MB). Do not upload a full-body picture.' };
  }
  const photoBytes = Buffer.from(await photo.arrayBuffer());
  if (!validPassportPhoto(photo, photoBytes)) {
    return { ok: false, message: 'The passport photograph must be a valid JPG or PNG headshot, maximum 2 MB.' };
  }

  let fee;
  try {
    fee = await loadCurrentFee(config.priceKey);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Unable to load the current examination fee.' };
  }

  const keys = [
    ['Applicant surname', 'surname'], ['First name', 'first_name'], ['Other names', 'other_names'],
    ['Applicant email', 'applicant_email'], ['National Identification Number (NIN)', 'nin'],
    ['Date of birth', 'date_of_birth'], ['Sex', 'sex'], ['Marital status', 'marital_status'],
    ['Maiden name', 'maiden_name'], ['Previous name', 'previous_name'],
    ['Mobile phone', 'mobile'], ['Parent/guardian phone', 'guardian_phone'],
    ['Parent/guardian name', 'guardian_name'], ['Parent/guardian email', 'guardian_email'],
    ['Nationality', 'nationality'], ['State of origin', 'state_of_origin'], ['LGA of origin', 'lga'],
    ['Residential/contact address', 'address'], ['Examination type', 'exam'],
    ['Examination year/session', 'exam_year'], ['Candidate/registration number', 'candidate_number'],
    ['Examination serial number', 'serial_number'], ['Examination registration number', 'registration_number'],
    ['Biometric/data capture status', 'biometric_status'], ['JAMB PIN', 'jamb_pin'], ['JAMB profile code', 'profile_code'], ['Preferred examination state', 'exam_state'],
    ['Examination town', 'exam_town'], ['Examination centre / centre number', 'exam_centre'],
    ['Examination centre name', 'exam_centre_name'], ['Examination LGA', 'exam_lga'],
    ['JAMB mock examination interest', 'jamb_mock_interest'],
    ['School name', 'school_name'], ['School LGA', 'school_lga'],
    ['Secondary school attended for O-level', 'olevel_school'], ['School year and examination number', 'olevel_exam_details'],
    ['Parent/guardian GSM number', 'guardian_gsm'],
    ['Preferred senior secondary school', 'preferred_secondary_school'],
    ['Institution and programme choices', 'institution_choices'],
    ['JAMB UTME subject choices', 'jamb_subjects'],
    ['Subjects / subject combination', 'subjects'], ['O-level subjects and grades', 'olevel_results'],
    ['Disability or support information', 'support_needs'], ['Additional information', 'notes'],
  ];
  const fields = keys.map(([label, key]) => [label, clean(formData, key, ['address', 'olevel_results', 'subjects', 'institution_choices', 'jamb_subjects', 'notes'].includes(key) ? 1600 : 220)]);
  fields[fields.findIndex(([label]) => label === 'Examination type')][1] = config.title;
  fields.push(['Registration fee', typeof fee === 'number' ? `NGN ${fee.toLocaleString('en-NG')}` : fee]);
  fields.push(['Passport photograph', photo.name.slice(0, 160)]);
  fields.push(['Application timestamp (UTC)', new Date().toISOString()]);

  const pdf = createAdmissionsApplicationPdf(config.title, fields);
  const attachment = [
    { filename: `Adebola-${exam}-application.pdf`, content: pdf.toString('base64') },
    {
      filename: `Adebola-passport-photo.${photo.type === 'image/png' ? 'png' : 'jpg'}`,
      content: photoBytes.toString('base64'),
    },
  ];
  const applicantName = [clean(formData, 'surname'), clean(formData, 'first_name'), clean(formData, 'other_names')].filter(Boolean).join(' ');
  const mail = {
    subject: `Adebola College standardized examination application — ${config.title}`,
    text: [
      'A standardized examination application has been submitted.',
      `Applicant: ${applicantName}`,
      `Applicant email: ${applicantEmail}`,
      `NIN: ${nin}`,
      'The completed application summary PDF and passport headshot photograph are attached.',
      'This submission is not an examination-body registration confirmation.',
    ].join('\n'),
    attachments: attachment,
    replyTo: applicantEmail,
  };

  const delivery = await Promise.all( [applicantEmail, ...RECIPIENTS].map(async (to) => {
    try {
      const result = await sendResendEmail({ to, ...mail });
      return { to, ok: result.ok, error: result.error || '' };
    } catch (error) {
      return { to, ok: false, error: error instanceof Error ? error.message : 'Email delivery failed.' };
    }
  }));
  const failed = delivery.filter((item) => !item.ok);
  if (failed.length) {
    const sent = delivery.filter((item) => item.ok).map((item) => item.to);
    return {
      ok: false,
      message: `The application was prepared. Email delivery succeeded for: ${sent.join(', ') || 'none'}. Delivery failed for: ${failed.map((item) => item.to).join(', ')}. Please contact the College if you do not receive the application copy.`,
    };
  }
  return {
    ok: true,
    message: 'Application submitted. The completed PDF and passport photograph have been emailed separately to the applicant, contactus@adebolacollege.org, and adebolacollege@gmail.com.',
  };
}
