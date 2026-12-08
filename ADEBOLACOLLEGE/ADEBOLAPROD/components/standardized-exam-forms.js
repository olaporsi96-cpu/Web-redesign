'use client';

import { useActionState, useState } from 'react';
import './standardized-exam-forms.css';
import { submitAdmissionsApplication } from '../app/admissions/actions';

const initialState = { ok: false, message: '' };
const options = [
  { value: 'jamb', label: 'JAMB Enrollment (Independent Registration)' },
  { value: 'waec_neco_internal', label: 'WAEC/NECO — Internal Candidate' },
  { value: 'waec_neco_external', label: 'WAEC/NECO — External Candidate' },
  { value: 'kwara_bece', label: 'Kwara State Basic Education Certificate Examination (BECE)' },
];

function Field({ label, children, className = '' }) {
  return <label className={`admissions-field ${className}`}>
    <span>{label}</span>
    {children}
  </label>;
}

export default function StandardizedExamForms({ prices }) {
  const [exam, setExam] = useState('waec_neco_internal');
  const [photoName, setPhotoName] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [paymentProofName, setPaymentProofName] = useState('');
  const [paymentProofError, setPaymentProofError] = useState('');
  const [state, action, pending] = useActionState(submitAdmissionsApplication, initialState);
  const fee = exam === 'waec_neco_internal' ? prices.internal
    : exam === 'waec_neco_external' ? prices.external
      : exam === 'kwara_bece' ? prices.kwaraBece : null;

  function onPhotoChange(event) {
    const file = event.target.files?.[0];
    setPhotoError('');
    setPhotoName(file?.name || '');
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setPhotoError('Choose a JPG or PNG passport headshot photograph.');
      event.target.value = '';
      setPhotoName('');
    } else if (file.size < 1 || file.size > 2 * 1024 * 1024) {
      setPhotoError('The passport photograph must be no larger than 2 MB.');
      event.target.value = '';
      setPhotoName('');
    }
  }

  function onPaymentProofChange(event) {
    const file = event.target.files?.[0];
    setPaymentProofError('');
    setPaymentProofName(file?.name || '');
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    const allowedExtensions = /\.(jpe?g|png|pdf)$/i;
    if (!allowedTypes.includes(file.type) && !allowedExtensions.test(file.name)) {
      setPaymentProofError('Choose a JPEG, PNG, or PDF payment receipt.');
      event.target.value = '';
      setPaymentProofName('');
    } else if (file.size < 1 || file.size > 10 * 1024 * 1024) {
      setPaymentProofError('The payment receipt must be no larger than 10 MB.');
      event.target.value = '';
      setPaymentProofName('');
    }
  }

  return (
    <section id="standardized-exam-forms" className="section standardized-exam-section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow">Standardized examination registration</span>
          <h2>Complete an examination application.</h2>
          <p>Adebola College facilitates standardized tests for examination bodies such as NECO, JAMB, BECE and WAEC.</p>
        </div>

        <div className="admissions-price-summary" aria-live="polite">
          <strong>Registration fee: </strong>
          {fee === null ? 'JAMB registration is completed independently by the candidate.' : `₦${Number(fee).toLocaleString('en-NG')}`}
          <p>Submitting this form sends your application information to the applicant and the College. It does not register a candidate directly with an examination body.</p>
        </div>

        <form action={action} className="admin-form admissions-application-form">
          <fieldset className="admissions-form-section">
            <legend>Candidate information</legend>
            <div className="admissions-form-grid">
              <Field label="Surname *"><input name="surname" autoComplete="family-name" required maxLength={180} /></Field>
              <Field label="First name *"><input name="first_name" autoComplete="given-name" required maxLength={180} /></Field>
              <Field label="Other names"><input name="other_names" maxLength={180} /></Field>
              <Field label="Email address *"><input name="applicant_email" type="email" autoComplete="email" required maxLength={254} placeholder="name@example.com" /></Field>
              <Field label="National Identification Number (NIN) *"><input name="nin" inputMode="numeric" autoComplete="off" pattern="[0-9]{11}" minLength={11} maxLength={11} title="Enter your 11-digit Nigerian NIN" placeholder="11 digits" required /></Field>
              <Field label="Mobile phone number *"><input name="mobile" type="tel" autoComplete="tel" required maxLength={30} /></Field>
              <Field label="Parent/guardian phone"><input name="guardian_phone" type="tel" maxLength={30} /></Field>
              <Field label="Date of birth *"><input name="date_of_birth" type="date" required /></Field>
              <Field label="Sex"><select name="sex" defaultValue=""><option value="">Select</option><option>Male</option><option>Female</option></select></Field>
              <Field label="Marital status (if applicable)"><input name="marital_status" maxLength={80} /></Field>
              <Field label="Maiden name (if applicable)"><input name="maiden_name" maxLength={180} /></Field>
              <Field label="Previous name (if applicable)"><input name="previous_name" maxLength={180} /></Field>
              <Field label="Parent/guardian name"><input name="guardian_name" maxLength={180} /></Field>
              <Field label="Parent/guardian email"><input name="guardian_email" type="email" maxLength={254} /></Field>
              <Field label="Nationality"><input name="nationality" defaultValue="Nigerian" maxLength={100} /></Field>
              <Field label="State of origin"><input name="state_of_origin" maxLength={100} /></Field>
              <Field label="LGA of origin"><input name="lga" maxLength={120} /></Field>
              <Field label="Residential/contact address *" className="admissions-field-wide"><textarea name="address" required rows={3} maxLength={900} /></Field>
            </div>
          </fieldset>

          <fieldset className="admissions-form-section">
            <legend>Examination information</legend>
            <div className="admissions-form-grid">
              <Field label="Examination type *" className="admissions-field-wide">
                <select name="exam" value={exam} onChange={(event) => setExam(event.target.value)} required>
                  {options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </Field>
              <Field label="Examination year/session"><input name="exam_year" maxLength={80} /></Field>
              <Field label="Candidate/registration number (if available)"><input name="candidate_number" maxLength={100} /></Field>
              <Field label="Examination serial number (if available)"><input name="serial_number" maxLength={100} /></Field>
              <Field label="Examination registration number (if available)"><input name="registration_number" maxLength={100} /></Field>
              <Field label="Biometric/data capture status (if known)"><input name="biometric_status" maxLength={120} /></Field>
              {exam === 'jamb' && <Field label="JAMB PIN (if available)"><input name="jamb_pin" maxLength={60} /></Field>}
              {exam === 'jamb' && <Field label="JAMB profile code (if available)"><input name="profile_code" maxLength={60} /></Field>}
              <Field label="Preferred examination state"><input name="exam_state" maxLength={100} /></Field>
              <Field label="Examination town"><input name="exam_town" maxLength={120} /></Field>
              <Field label="Examination centre / centre number"><input name="exam_centre" maxLength={180} /></Field>
              <Field label="Examination centre name (if different)"><input name="exam_centre_name" maxLength={180} /></Field>
              <Field label="Examination LGA"><input name="exam_lga" maxLength={120} /></Field>
              <Field label="JAMB mock examination interest (if applicable)"><select name="jamb_mock_interest" defaultValue=""><option value="">Select</option><option value="yes">Yes</option><option value="no">No</option><option value="not_applicable">Not applicable</option></select></Field>
              <Field label="School name"><input name="school_name" maxLength={180} /></Field>
              <Field label="School LGA"><input name="school_lga" maxLength={120} /></Field>
              <Field label="Secondary school attended for O-level (if applicable)"><input name="olevel_school" maxLength={180} /></Field>
              <Field label="School year and examination number (if applicable)"><input name="olevel_exam_details" maxLength={180} /></Field>
              <Field label="Parent/guardian GSM number (if different)"><input name="guardian_gsm" type="tel" maxLength={30} /></Field>
              {exam === 'kwara_bece' && <Field label="Preferred senior secondary school"><input name="preferred_secondary_school" maxLength={180} /></Field>}
              {exam === 'jamb' && <Field label="Institution and programme choices (JAMB)"><textarea name="institution_choices" rows={3} maxLength={1200} placeholder="List your institution and programme choices, if available." /></Field>}
              <Field label="JAMB UTME subject choices (if applicable)" className="admissions-field-wide"><textarea name="jamb_subjects" rows={2} maxLength={700} placeholder="Include Use of English and your other selected subjects, if applicable." /></Field>
              <Field label="Subjects / subject combination" className="admissions-field-wide"><textarea name="subjects" rows={3} maxLength={1200} /></Field>
              <Field label="O-level subjects and grades (if applicable)" className="admissions-field-wide"><textarea name="olevel_results" rows={4} maxLength={1600} /></Field>
              <Field label="Disability or support information (optional)" className="admissions-field-wide"><textarea name="support_needs" rows={2} maxLength={700} /></Field>
              <Field label="Additional information" className="admissions-field-wide"><textarea name="notes" rows={3} maxLength={1200} /></Field>
            </div>
          </fieldset>

          <fieldset className="admissions-form-section">
            <legend>Passport photograph</legend>
            <div className="admissions-photo-upload">
              <div>
                <strong>Upload a passport photograph *</strong>
                <p>The photograph must be a clear passport-style headshot showing the applicant’s head and shoulders — not a full-body picture.</p>
                <p>Accepted formats: JPG or PNG. Maximum file size: 2 MB.</p>
                {photoName && <p className="admissions-photo-name">Selected: {photoName}</p>}
                {photoError && <p className="field-error" role="alert">{photoError}</p>}
              </div>
              <input name="passport_photo" type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" required onChange={onPhotoChange} aria-describedby="passport-photo-help" />
              <span id="passport-photo-help" className="sr-only">Passport headshot photograph only, not a full-body picture. JPG or PNG, maximum 2 MB.</span>
            </div>
          </fieldset>

          <fieldset className="admissions-form-section">
            <legend>Proof of payment (optional)</legend>
            <div className="admissions-photo-upload">
              <div>
                <strong>Upload proof of payment (optional)</strong>
                <p>Attach your bank-transfer or payment receipt if you have already paid. You may leave this empty and still submit your examination application.</p>
                <p>Accepted formats: JPG, PNG, or PDF. Maximum file size: 10 MB.</p>
                {paymentProofName && <p className="admissions-photo-name">Selected: {paymentProofName}</p>}
                {paymentProofError && <p className="field-error" role="alert">{paymentProofError}</p>}
              </div>
              <input name="payment_proof" type="file" accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf" onChange={onPaymentProofChange} aria-describedby="payment-proof-help" />
              <span id="payment-proof-help" className="sr-only">Optional payment receipt. JPEG, PNG, or PDF, maximum 10 MB. You can submit without uploading a receipt.</span>
            </div>
          </fieldset>

          <label className="admissions-honeypot" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          <div className="admissions-submit-notes">
            <strong>Before submitting</strong>
            <p>Check that all information is correct and that the uploaded image is a passport headshot, not a full-body picture.</p>
            <p>Proof of payment is optional. You can upload it now or submit the application without it.</p>
            <p>A PDF copy of the completed form and the passport photograph will be emailed to the applicant and the College. Any uploaded payment receipt is stored privately and can be viewed by the Main Admin from the Admissions Applications dashboard.</p>
          </div>
          <button className="btn btn-primary admissions-submit" type="submit" disabled={pending}>
            {pending ? 'Submitting and emailing application…' : 'Submit registration'}
          </button>
          {state.message && <p role={state.ok ? 'status' : 'alert'} aria-live="polite" className={state.ok ? 'admissions-success' : 'field-error'}>{state.message}</p>}
        </form>
      </div>
    </section>
  );
}
