'use server';

import { sendResendEmail } from '../../utils/resend-email';
import { createAdmissionsApplicationPdf } from '../../utils/admissions-pdf';

const OFFICE_EMAIL = 'contactus@adebolacollege.org';
const EXAMS = {
  jamb: { title: 'JAMB UTME (Independent Registration)', fee: 'Independent registration' },
  waec: { title: 'WAEC Candidate Enrolment', fee: 60000 },
  neco: { title: 'NECO SSCE External', fee: 60000 },
  kwara_bece: { title: 'Kwara State BECE', fee: 40000 },
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(formData, name, max = 180) {
  return String(formData.get(name) || '').trim().replace(/[\r\n\t]+/g, ' ').slice(0, max);
}

export async function submitAdmissionsApplication(previousState, formData) {
  if (clean(formData, 'website', 120)) return { ok: true, message: 'Your application was submitted.' };
  const exam = clean(formData, 'exam', 30);
  const config = EXAMS[exam];
  if (!config) return { ok: false, message: 'Choose a valid examination form.' };

  const applicantEmail = clean(formData, 'applicant_email', 254).toLowerCase();
  if (!EMAIL_RE.test(applicantEmail)) return { ok: false, message: 'Enter a valid email address for your PDF copy.' };
  const keys = [
    ['Applicant surname','surname'],['First name','first_name'],['Other names','other_names'],
    ['Date of birth','date_of_birth'],['Sex','sex'],['Mobile phone','mobile'],
    ['Parent/guardian phone','guardian_phone'],['State of origin','state_of_origin'],['LGA of origin','lga'],
    ['Nationality','nationality'],['Residential/contact address','address'],['Parent/guardian name','guardian_name'],
    ['Parent/guardian email','guardian_email'],['School name','school_name'],['School LGA','school_lga'],
    ['Examination centre','exam_centre'],['Candidate/registration number','candidate_number'],
    ['Preferred examination state','exam_state'],['Examination town','exam_town'],['Support information','support_needs'],
    ['Subjects/subject combination','subjects'],['O-level subjects and grades','olevel_results'],
    ['School year/session','exam_year'],['Additional information','notes'],
  ];
  const fields = keys.map(([label,key]) => [label, clean(formData,key,['address','olevel_results','notes'].includes(key) ? 900 : 220)]);
  if (['surname','first_name','mobile','date_of_birth','address'].some(key => !clean(formData,key))) {
    return { ok:false, message:'Complete the required name, phone, date of birth, and address fields.' };
  }
  const guardianEmail = clean(formData,'guardian_email',254).toLowerCase();
  if (guardianEmail && !EMAIL_RE.test(guardianEmail)) return { ok:false, message:'Enter a valid parent/guardian email or leave it blank.' };

  fields.unshift(['Applicant PDF email', applicantEmail], ['Registration type', config.title]);
  fields.push(['Fee information', typeof config.fee === 'number' ? `NGN ${config.fee.toLocaleString('en-NG')}` : config.fee]);
  fields.push(['Application timestamp (UTC)', new Date().toISOString()]);
  const pdf = createAdmissionsApplicationPdf(config.title, fields);
  const attachment = { filename:`Adebola-${exam}-application.pdf`, content:pdf.toString('base64') };
  const officeText = [
    'New standardized examination application submitted.',
    `Form: ${config.title}`,
    `Applicant: ${clean(formData,'surname')} ${clean(formData,'first_name')}`,
    `Applicant email: ${applicantEmail}`,
    'Application summary PDF attached.',
    'This submission is not an examination-body registration confirmation.',
  ].join('\n');

  const applicantSend = await sendResendEmail({
    to: applicantEmail, subject:`Your Adebola College ${config.title} application PDF`,
    text:'Your submitted application summary is attached as a PDF. The College will contact you if further steps are required.',
    attachments:[attachment],
  });
  if (!applicantSend.ok) return { ok:false, message:`The form was received, but the PDF email could not be sent to you: ${applicantSend.error}` };
  const officeSend = await sendResendEmail({
    to: OFFICE_EMAIL, subject:`New standardized examination application: ${config.title}`,
    text:officeText, attachments:[attachment], replyTo:applicantEmail,
  });
  if (!officeSend.ok) return { ok:false, message:`Your PDF was emailed, but the College notification failed: ${officeSend.error}. Please contact ${OFFICE_EMAIL}.` };
  return { ok:true, message:'Application received. The PDF summary has been emailed to you and the College Admissions office.' };
}
