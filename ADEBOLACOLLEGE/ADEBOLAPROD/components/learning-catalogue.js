'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../utils/supabase/client';
import { createGuestProofUpload, submitCourseOrder, submitGuestCourseOrder } from '../app/e-learning/actions';
import './learning-catalogue.css';

const categories = ['JSS', 'SSS Commercial', 'SSS Science', 'SSS Arts', 'Standardized Tests'];
const MAX_PROOF_SIZE = 10 * 1024 * 1024;
const proofTypes = new Set(['image/jpeg', 'image/png', 'application/pdf']);

function proofMimeType(file) {
  if (proofTypes.has(file.type)) return file.type;
  const extension = file.name.toLowerCase().split('.').pop();
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg';
  if (extension === 'png') return 'image/png';
  if (extension === 'pdf') return 'application/pdf';
  return '';
}

function formatPrice(value) {
  return `₦${Number(value).toLocaleString('en-NG')}`;
}

export default function LearningCatalogue({ courses, lessons, paymentSettings }) {
  const [category, setCategory] = useState('All categories');
  const [query, setQuery] = useState('');
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [checkoutMode, setCheckoutMode] = useState('guest');
  const [checkoutModeLoading, setCheckoutModeLoading] = useState(false);
  const [reference, setReference] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const bankIsConfigured = Boolean(paymentSettings?.bank_name && paymentSettings?.account_name && paymentSettings?.account_number && paymentSettings?.account_type);

  useEffect(() => {
    if (!selectedCourse) return undefined;
    let active = true;
    setCheckoutModeLoading(true);
    async function checkSession() {
      try {
        const { data, error } = await createClient().auth.getUser();
        if (!active) return;
        if (!error) {
          setCheckoutMode(data.user ? 'student' : 'guest');
        } else {
          // A missing guest session is expected; leave checkout in guest mode.
          setCheckoutMode('guest');
        }
      } catch {
        // Guest checkout must remain available when no Auth session exists.
        if (active) setCheckoutMode('guest');
      } finally {
        if (active) setCheckoutModeLoading(false);
      }
    }
    checkSession();
    return () => { active = false; };
  }, [selectedCourse]);

  const filteredCourses = useMemo(() => courses.filter((course) => {
    const courseLessons = lessons.filter((lesson) => lesson.course_id === course.id);
    const matchesCategory = category === 'All categories' || course.category === category;
    const matchesQuery = `${course.title} ${course.category} ${course.description} ${courseLessons.map((lesson) => `${lesson.title} ${lesson.lesson_code || ''}`).join(' ')}`
      .toLowerCase().includes(query.trim().toLowerCase());
    return matchesCategory && matchesQuery;
  }), [category, courses, lessons, query]);
  const visibleCourses = showAllCourses ? filteredCourses : filteredCourses.slice(0, 10);

  async function submit(event) {
    event.preventDefault();
    setMessage('');
    if (!selectedCourse) {
      setMessage('Select a course.');
      return;
    }
    setBusy(true);
    let uploadedStudentProofPath = '';
    try {
      const supabase = createClient();

      // Guest checkout is intentionally independent of Supabase Auth. Do not
      // call auth.getUser() before the guest branch; guests have no session.
      if (checkoutMode === 'guest') {
        if (!proof) throw new Error('Attach a payment receipt to submit a guest order.');
        const mimeType = proofMimeType(proof);
        if (!mimeType || proof.size > MAX_PROOF_SIZE || proof.size < 1) {
          throw new Error('Payment proof must be JPEG, PNG, or PDF and no larger than 10 MB.');
        }
        const upload = await createGuestProofUpload(proof.name, mimeType, proof.size);
        if (!upload.ok) throw new Error(upload.error);
        const { error: uploadError } = await supabase.storage.from('course-payment-proofs')
          .uploadToSignedUrl(upload.path, upload.token, proof, { contentType: mimeType });
        if (uploadError) throw new Error(uploadError.message);
        const result = await submitGuestCourseOrder(
          selectedCourse,
          buyerName.trim(),
          buyerEmail.trim(),
          reference.trim(),
          upload.path,
        );
        if (!result.ok) throw new Error(result.error);
        setMessage(result.notificationError
          ? `Guest order submitted for review. Admin email notification: ${result.notificationError}`
          : 'Guest order and receipt submitted for Admin review. Course access is provided by email only after payment approval.');
        setReference('');
        setBuyerName('');
        setBuyerEmail('');
        setProof(null);
        event.target.reset();
        return;
      }

      // Only the signed-in student path verifies an Auth session.
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw new Error(`Unable to verify the student session: ${authError.message}`);
      if (!user) throw new Error('Sign in with an active student account, or choose guest checkout.');
      if (!proof) throw new Error('Attach payment proof to submit as a student.');
      const mimeType = proofMimeType(proof);
      if (!mimeType || proof.size > MAX_PROOF_SIZE || proof.size < 1) {
        throw new Error('Payment proof must be JPEG, PNG, or PDF and no larger than 10 MB.');
      }

      const fileName = proof.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-150);
      const path = `${user.id}/${crypto.randomUUID()}-${fileName}`;
      const { error: uploadError } = await supabase.storage.from('course-payment-proofs').upload(path, proof, {
        contentType: mimeType,
        upsert: false,
      });
      if (uploadError) throw uploadError;
      uploadedStudentProofPath = path;
      const result = await submitCourseOrder(selectedCourse, reference.trim(), path);
      if (!result.ok) throw new Error(result.error);
      uploadedStudentProofPath = '';
      setMessage(result.notificationError
        ? `Payment proof submitted for Admin review. Admin email notification: ${result.notificationError}`
        : 'Payment proof submitted for Admin review. Access is not granted until an Admin approves the payment.');
      setReference('');
      setProof(null);
      event.target.reset();
    } catch (error) {
      if (uploadedStudentProofPath) {
        const { error: cleanupError } = await createClient().storage.from('course-payment-proofs')
          .remove([uploadedStudentProofPath]);
        if (cleanupError) {
          setMessage(`${error instanceof Error ? error.message : 'Unable to submit the course order.'} The uploaded receipt could not be removed: ${cleanupError.message}`);
        } else {
          setMessage(error instanceof Error ? error.message : 'Unable to submit the course order.');
        }
      } else {
        setMessage(error instanceof Error ? error.message : 'Unable to submit the course order.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container learning-catalogue">
      {bankIsConfigured ? (
        <aside className="catalogue-availability">
          <div><strong>Manual bank transfer</strong>
            <p>{paymentSettings.bank_name} · {paymentSettings.account_name} · {paymentSettings.account_number} · {paymentSettings.account_type}</p>
          </div>
          <p>Access is granted only after an Admin verifies and approves your payment.</p>
        </aside>
      ) : (
        <aside className="catalogue-availability">
          <div><strong>Course catalogue</strong><p>Contact the College for bank-transfer instructions.</p></div>
        </aside>
      )}

      <div className="section-header section-heading-row learning-catalogue-heading">
        <div><span className="eyebrow">Learning categories</span><h2>Available Lessons</h2></div>
        <p>Each course includes its curriculum, protected video and supporting resources. Access is available after payment approval.</p>
      </div>

      <div className="catalogue-toolbar">
        <label className="catalogue-search">
          <span aria-hidden="true">⌕</span><span className="sr-only">Search courses and lessons</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search available lessons" />
        </label>
        <div className="catalogue-category-filters" role="group" aria-label="Filter by category">
          {['All categories', ...categories].map((item) => (
            <button type="button" key={item} aria-pressed={category === item} className={category === item ? 'is-selected' : ''} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
      </div>

      {filteredCourses.length ? (
        <div className="catalogue-demo-grid">
          {visibleCourses.map((course) => {
            const courseLessons = lessons.filter((lesson) => lesson.course_id === course.id);
            return (
              <article className="catalogue-demo-card" key={course.id}>
                <div className="catalogue-demo-card-top"><span>{course.category}</span><span>Course</span></div>
                <h3>{course.title}</h3>
                {course.description && <p>{course.description}</p>}
                <Link className="btn btn-outline catalogue-open-button" href={`/e-learning/course/${encodeURIComponent(course.id)}`}>
                  Open course curriculum
                </Link>
                <dl>
                  <div><dt>Course price</dt><dd>{formatPrice(course.price)}</dd></div>
                  <div><dt>Available lessons</dt><dd>{courseLessons.length}</dd></div>
                </dl>
                {courseLessons.length > 0 && <ul className="catalogue-lesson-list">
                  {courseLessons.map((lesson) => <li key={lesson.id}>
                    {lesson.lesson_code ? <code>{lesson.lesson_code}</code> : null}
                    <Link href={`/e-learning/${lesson.id}`}>{lesson.title}</Link>
                    {lesson.duration_minutes && <span className="catalogue-lesson-duration">{lesson.duration_minutes} min</span>}
                    {lesson.description && (
                      <details className="catalogue-lesson-details">
                        <summary>Lesson information</summary>
                        <p>{lesson.description}</p>
                      </details>
                    )}
                  </li>)}
                </ul>}
                <button className="btn btn-outline catalogue-open-button" type="button" onClick={() => { setSelectedCourse(course.id); setMessage(''); setProof(null); }} title={bankIsConfigured ? 'Submit a bank transfer for this course' : 'Bank-transfer details are currently unavailable'}>
                  Buy Now
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="catalogue-empty" role="status">
          <h3>{courses.length ? 'No matching lessons' : 'No lessons available'}</h3>
          <p>{courses.length
            ? 'Try another category or search term.'
            : 'Published courses will appear here when the College adds them.'}</p>
        </div>
      )}

      {filteredCourses.length > 10 && (
        <div className="catalogue-view-all">
          <button
            className="btn btn-outline"
            type="button"
            onClick={() => setShowAllCourses((current) => !current)}
            aria-expanded={showAllCourses}
          >
            {showAllCourses ? 'Show fewer courses' : `View all courses (${filteredCourses.length})`}
          </button>
        </div>
      )}

      {selectedCourse && (
        <div className="catalogue-order-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setSelectedCourse(''); }}>
          <section className="catalogue-order-dialog" role="dialog" aria-modal="true" aria-labelledby="course-order-title">
            <button className="icon-button" type="button" aria-label="Close" disabled={busy} onClick={() => setSelectedCourse('')}>×</button>
            <h2 id="course-order-title">Submit bank-transfer payment</h2>
            {bankIsConfigured ? (
              <>
                <p>Transfer {formatPrice(courses.find((item) => item.id === selectedCourse)?.price || 0)} to {paymentSettings.bank_name}, account name {paymentSettings.account_name}, account number {paymentSettings.account_number} ({paymentSettings.account_type}). No order grants course access until an Admin verifies the payment and approves it.</p>
                <form className="checkout-form" onSubmit={submit}>
                  <fieldset className="checkout-mode-options">
                    <legend>Checkout type</legend>
                    <div className="checkout-mode-options__choices">
                      <label className={checkoutMode === 'guest' ? 'is-selected' : ''}>
                        <input
                          type="radio"
                          name="checkout-mode"
                          value="guest"
                          checked={checkoutMode === 'guest'}
                          onChange={() => setCheckoutMode('guest')}
                        />
                        <span>Guest checkout</span>
                      </label>
                      <label className={checkoutMode === 'student' ? 'is-selected' : ''}>
                        <input
                          type="radio"
                          name="checkout-mode"
                          value="student"
                          checked={checkoutMode === 'student'}
                          onChange={() => setCheckoutMode('student')}
                        />
                        <span>Signed-in student</span>
                      </label>
                    </div>
                  </fieldset>

                  {checkoutMode === 'guest' ? (
                    <div className="checkout-field-grid">
                      <label className="checkout-field">
                        <span>Your name</span>
                        <input
                          type="text"
                          autoComplete="name"
                          required
                          maxLength={100}
                          value={buyerName}
                          onChange={(event) => setBuyerName(event.target.value)}
                        />
                      </label>
                      <label className="checkout-field">
                        <span>Email for course access</span>
                        <input
                          type="email"
                          autoComplete="email"
                          required
                          maxLength={254}
                          value={buyerEmail}
                          onChange={(event) => setBuyerEmail(event.target.value)}
                        />
                      </label>
                    </div>
                  ) : (
                    <p className="checkout-student-note">
                      Student checkout requires an active student sign-in. <Link href="/student/login">Sign in</Link>.
                    </p>
                  )}

                  <label className="checkout-field">
                    <span>Proof of transfer <small>JPEG, PNG, or PDF · Maximum 10 MB</small></span>
                    <input
                      className="checkout-file-input"
                      type="file"
                      required
                      accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
                      onChange={(event) => setProof(event.target.files?.[0] || null)}
                    />
                  </label>
                  {proof && (
                    <p className="checkout-help">Selected: {proof.name} · {(proof.size / (1024 * 1024)).toFixed(1)} MB</p>
                  )}

                  <label className="checkout-field">
                    <span>Payment reference</span>
                    <input
                      type="text"
                      autoComplete="off"
                      required
                      maxLength={120}
                      value={reference}
                      onChange={(event) => setReference(event.target.value)}
                    />
                  </label>

                  {message && <p className="field-error" role="status">{message}</p>}
                  {checkoutModeLoading && <p className="checkout-help" role="status">Checking sign-in status…</p>}
                  <p className="checkout-note">
                    {checkoutMode === 'guest'
                      ? 'Your receipt is uploaded to private storage. An Admin must verify the transfer before a seven-day course-access link is emailed to you.'
                      : 'Payment proof remains private. Access is granted for seven days after Admin approval.'}
                  </p>
                  <div className="checkout-actions">
                    <button type="submit" className="admin-button button-primary" disabled={busy || checkoutModeLoading}>
                      {busy ? 'Processing…' : 'Pay'}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <p className="field-error" role="alert">Bank-transfer details are not currently configured. Please contact Adebola College before submitting a payment. Checkout cannot be completed until all four payment fields are saved.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
