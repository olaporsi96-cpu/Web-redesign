'use client';

import { useActionState, useState } from 'react';
import { submitAdmissionsApplication } from '../app/admissions/actions';

const initialState = { ok:false, message:'' };
const options = [
  { value:'jamb', label:'JAMB UTME — independent registration' },
  { value:'waec', label:'WAEC candidate enrolment' },
  { value:'neco', label:'NECO SSCE External' },
  { value:'kwara_bece', label:'Kwara State BECE' },
];

export default function StandardizedExamForms({ prices }) {
  const [exam,setExam] = useState('waec');
  const [state,action,pending] = useActionState(submitAdmissionsApplication,initialState);
  const fee = exam==='waec' ? prices.waec : exam==='neco' ? prices.neco : exam==='kwara_bece' ? prices.kwaraBece : null;
  return (
    <section id="standardized-exam-forms" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow">Standardized examination registration</span>
          <h2>Complete an examination application.</h2>
          <p>Submit the candidate details. The application summary PDF is emailed to the applicant and the College.</p>
        </div>
        <div className="info-panel" style={{marginBottom:'1.5rem'}}>
          <strong>Current registration fee: </strong>{fee===null?'Independent registration':`₦${Number(fee).toLocaleString('en-NG')}`}
          <p>JAMB registration is completed independently by the candidate. This College form does not register a candidate with an examination body.</p>
        </div>
        <form action={action} className="admin-form admissions-application-form">
          <input type="hidden" name="exam" value={exam}/>
          <label>Examination form<select value={exam} onChange={e=>setExam(e.target.value)}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
          <div className="two-column">
            <label>Surname *<input name="surname" required maxLength={180}/></label>
            <label>First name *<input name="first_name" required maxLength={180}/></label>
            <label>Other names<input name="other_names" maxLength={180}/></label>
            <label>Date of birth *<input name="date_of_birth" type="date" required/></label>
            <label>Sex<select name="sex" defaultValue=""><option value="">Select</option><option>Male</option><option>Female</option></select></label>
            <label>Mobile phone *<input name="mobile" type="tel" required maxLength={30}/></label>
            <label>Parent/guardian phone<input name="guardian_phone" type="tel" maxLength={30}/></label>
            <label>Email for your PDF copy *<input name="applicant_email" type="email" required maxLength={254}/></label>
            <label>Parent/guardian name<input name="guardian_name" maxLength={180}/></label>
            <label>Parent/guardian email<input name="guardian_email" type="email" maxLength={254}/></label>
            <label>State of origin<input name="state_of_origin" maxLength={100}/></label>
            <label>LGA of origin<input name="lga" maxLength={120}/></label>
            <label>Nationality<input name="nationality" defaultValue="Nigerian" maxLength={100}/></label>
            <label>Preferred examination state<input name="exam_state" maxLength={100}/></label>
            <label>Examination town<input name="exam_town" maxLength={120}/></label>
            <label>Examination centre<input name="exam_centre" maxLength={180}/></label>
            <label>Candidate/registration number (if available)<input name="candidate_number" maxLength={100}/></label>
            <label>School name<input name="school_name" maxLength={180}/></label>
            <label>School LGA<input name="school_lga" maxLength={120}/></label>
            <label>Examination year/session<input name="exam_year" maxLength={80}/></label>
          </div>
          <label>Residential/contact address *<textarea name="address" required rows={3} maxLength={900}/></label>
          <label>Subjects / subject combination<textarea name="subjects" rows={3} maxLength={900}/></label>
          <label>O-level subjects and grades (if applicable)<textarea name="olevel_results" rows={4} maxLength={900}/></label>
          <label>Disability or support information (optional)<textarea name="support_needs" rows={2} maxLength={500}/></label>
          <label>Additional information<textarea name="notes" rows={3} maxLength={900}/></label>
          <label className="sr-only">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off"/></label>
          <p className="field-hint">Required fields are marked *. Review the details before submission.</p>
          <button className="btn btn-primary" type="submit" disabled={pending}>{pending?'Preparing and emailing PDF…':'Submit application and email PDF'}</button>
          {state.message && <p role={state.ok?'status':'alert'} className={state.ok?'field-hint':'field-error'}>{state.message}</p>}
        </form>
      </div>
    </section>
  );
}
