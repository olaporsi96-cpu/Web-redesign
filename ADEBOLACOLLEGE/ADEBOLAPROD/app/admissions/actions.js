'use server';

import { randomUUID } from 'node:crypto';
import { sendResendEmail } from '../../utils/resend-email';
import { createAdmissionsApplicationPdf } from '../../utils/admissions-pdf';
import { createClient } from '../../utils/supabase/server';
import { createAdminClient } from '../../utils/supabase/admin';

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
const MAX_PAYMENT_PROOF_SIZE = 10 * 1024 * 1024;
const UPLOAD_BUCKET = process.env.ADMISSIONS_PAYMENT_PROOF_BUCKET || 'Proof of Payment';
const EMAIL_PROOF_LINK_TTL_SECONDS = 7 * 24 * 60 * 60;

const FIELD_DEFINITIONS = [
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
  ['Examination centre name (if different)', 'exam_centre_name'], ['Examination LGA', 'exam_lga'],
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

function detectPaymentProofMimeType(bytes) {
  if (!bytes?.length) return '';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  return '';
}

function fileExtension(mimeType) {
  if (mimeType === 'image/jpeg') return 'jpg';
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'application/pdf') return 'pdf';
  return '';
}

function safeFileName(value, fallback) {
  const name = String(value || fallback).replace(/[\\/\u0000-\u001f\u007f]/g, '_').trim();
  return (name || fallback).slice(0, 160);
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

async function removeUploadedFiles(adminSupabase, paths) {
  if (!paths.length || !adminSupabase) return;
  try {
    await adminSupabase.storage.from(UPLOAD_BUCKET).remove(paths);
  } catch {
    // Do not mask the primary application error with a cleanup error.
  }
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

  const proofFile = formData.get('payment_proof');
  let proofBytes = null;
  let proofMimeType = '';
  if (proofFile && typeof proofFile.arrayBuffer === 'function' && proofFile.size > 0) {
    if (proofFile.size > MAX_PAYMENT_PROOF_SIZE) {
      return { ok: false, message: 'The optional payment receipt must be no larger than 10 MB.' };
    }
    proofBytes = Buffer.from(await proofFile.arrayBuffer());
    proofMimeType = detectPaymentProofMimeType(proofBytes);
    if (!proofMimeType) return { ok: false, message: 'The payment receipt must be a valid JPEG, PNG, or PDF file.' };
  }

  let fee;
  try {
    fee = await loadCurrentFee(config.priceKey);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Unable to load the current examination fee.' };
  }

  let adminSupabase;
  try {
    adminSupabase = createAdminClient();
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Secure admissions storage is not configured.' };
  }

  const applicationId = randomUUID();
  const folder = `standardized-exams/${applicationId}`;
  const passportPhotoName = safeFileName(photo.name, `passport-photo.${fileExtension(photo.type)}`);
  const passportPhotoPath = `${folder}/passport-photo.${fileExtension(photo.type)}`;
  const paymentProofName = proofFile && proofBytes ? safeFileName(proofFile.name, `payment-proof.${fileExtension(proofMimeType)}`) : '';
  const paymentProofPath = proofBytes ? `${folder}/payment-proof.${fileExtension(proofMimeType)}` : null;
  const uploadedPaths = [];

  try {
    const { error: passportUploadError } = await adminSupabase.storage.from(UPLOAD_BUCKET).upload(
      passportPhotoPath,
      photoBytes,
      { contentType: photo.type, cacheControl: '3600', upsert: false },
    );
    if (passportUploadError) throw new Error(`The passport photograph could not be saved to the private admissions bucket: ${passportUploadError.message}`);
    uploadedPaths.push(passportPhotoPath);

    if (proofBytes && paymentProofPath) {
      const { error: proofUploadError } = await adminSupabase.storage.from(UPLOAD_BUCKET).upload(
        paymentProofPath,
        proofBytes,
        { contentType: proofMimeType, cacheControl: '3600', upsert: false },
      );
      if (proofUploadError) throw new Error(`The optional payment receipt could not be uploaded: ${proofUploadError.message}. Remove the optional receipt and submit without it, or contact the College.`);
      uploadedPaths.push(paymentProofPath);
    }
  } catch (error) {
    await removeUploadedFiles(adminSupabase, uploadedPaths);
    return { ok: false, message: error instanceof Error ? error.message : 'The application files could not be saved securely.' };
  }

  const applicantName = [clean(formData, 'surname'), clean(formData, 'first_name'), clean(formData, 'other_names')].filter(Boolean).join(' ');
  const feeLabel = typeof fee === 'number' ? `NGN ${fee.toLocaleString('en-NG')}` : fee;
  const fields = FIELD_DEFINITIONS.map(([label, key]) => [
    label,
    clean(formData, key, ['address', 'olevel_results', 'subjects', 'institution_choices', 'jamb_subjects', 'notes'].includes(key) ? 1600 : 220),
  ]);
  fields[fields.findIndex(([label]) => label === 'Examination type')][1] = config.title;
  fields.push(['Registration fee', feeLabel]);
  fields.push(['Passport photograph', passportPhotoName]);
  fields.push(['Proof of payment', paymentProofName || 'Not provided (optional)']);
  fields.push(['Application timestamp (UTC)', new Date().toISOString()]);

  let pdf;
  try {
    pdf = createAdmissionsApplicationPdf(config.title, fields);
  } catch (error) {
    await removeUploadedFiles(adminSupabase, uploadedPaths);
    return { ok: false, message: error instanceof Error ? `The application PDF could not be prepared: ${error.message}` : 'The application PDF could not be prepared.' };
  }

  const applicationData = fields.map(([label, value]) => ({ label, value }));
  const applicationRecord = {
    id: applicationId,
    applicant_name: applicantName,
    applicant_email: applicantEmail,
    exam_key: exam,
    exam_title: config.title,
    registration_fee: feeLabel,
    application_data: applicationData,
    passport_photo_path: passportPhotoPath,
    passport_photo_name: passportPhotoName,
    passport_photo_mime_type: photo.type,
    payment_proof_path: paymentProofPath,
    payment_proof_name: paymentProofName || null,
    payment_proof_mime_type: proofMimeType || null,
    email_delivery: [],
  };

  const { error: saveError } = await adminSupabase
    .from('standardized_exam_applications')
    .insert(applicationRecord);
  if (saveError) {
    await removeUploadedFiles(adminSupabase, uploadedPaths);
    return {
      ok: false,
      message: `The application could not be saved to the Admin records: ${saveError.message}. No confirmation emails were sent. Please contact the College before submitting again.`,
    };
  }

  let paymentProofUrl = '';
  if (paymentProofPath) {
    const { data: signedData } = await adminSupabase.storage.from(UPLOAD_BUCKET)
      .createSignedUrl(paymentProofPath, EMAIL_PROOF_LINK_TTL_SECONDS);
    paymentProofUrl = signedData?.signedUrl || '';
  }

  const attachments = [
    { filename: `Adebola-${exam}-application.pdf`, content: pdf.toString('base64') },
    {
      filename: `Adebola-passport-photo.${photo.type === 'image/png' ? 'png' : 'jpg'}`,
      content: photoBytes.toString('base64'),
    },
  ];
  const mail = {
    subject: `Adebola College standardized examination application — ${config.title}`,
    text: [
      'A standardized examination application has been submitted and saved in the Admin dashboard.',
      `Application ID: ${applicationId}`,
      `Applicant: ${applicantName}`,
      `Applicant email: ${applicantEmail}`,
      `NIN: ${nin}`,
      'The completed application summary PDF and passport headshot photograph are attached.',
      paymentProofName
        ? (paymentProofUrl
          ? `Proof of payment (${paymentProofName}) — private download link valid for 7 days: ${paymentProofUrl}`
          : `Proof of payment (${paymentProofName}) is saved in the private admissions bucket. Open the application record in Admin to view it.`)
        : 'Proof of payment: Not provided (optional).',
      'This submission is not an examination-body registration confirmation.',
    ].join('\n'),
    attachments,
    replyTo: applicantEmail,
  };

  const delivery = await Promise.all([applicantEmail, ...RECIPIENTS].map(async (to) => {
    try {
      const result = await sendResendEmail({ to, ...mail });
      return { to, ok: result.ok, error: result.error || '' };
    } catch (error) {
      return { to, ok: false, error: error instanceof Error ? error.message : 'Email delivery failed.' };
    }
  }));

  const { error: deliveryUpdateError } = await adminSupabase
    .from('standardized_exam_applications')
    .update({ email_delivery: delivery })
    .eq('id', applicationId);

  const failed = delivery.filter((item) => !item.ok);
  if (failed.length) {
    return {
      ok: true,
      message: `Your application has been submitted and saved. Email delivery is incomplete for: ${failed.map((item) => item.to).join(', ')}. The Main Admin can still view your application in the Admin dashboard.`,
    };
  }
  if (deliveryUpdateError) {
    return {
      ok: true,
      message: 'Your application has been submitted and emailed. Its record is saved in the Admin dashboard, but the email delivery-status note could not be refreshed.',
    };
  }
  return {
    ok: true,
    message: 'Application submitted successfully. The College has received your application, and it is available in the Admin dashboard.',
  };
}
