'use client';

import { useEffect, useState } from 'react';
import { useWebsiteSettings } from '../../components/website-settings-context';

function countWords(value) {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export default function ContactPage() {
  const settings = useWebsiteSettings();
  const [form, setForm] = useState({ name: '', email: '', message: '', captcha: '', website: '' });
  const [challenge, setChallenge] = useState(null);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  async function loadChallenge() {
    try {
      const response = await fetch('/api/contact', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'Unable to load verification question.');
      setChallenge({ question: result.question, token: result.token });
    } catch {
      setChallenge(null);
      setNotice({ type: 'error', text: 'Contact verification is temporarily unavailable. Please try again shortly.' });
    }
  }

  useEffect(() => { loadChallenge(); }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setNotice({ type: '', text: '' });
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;

    const nextErrors = {};
    const name = form.name.trim();
    const email = form.email.trim();
    const message = form.message.trim();

    if (!name) nextErrors.name = 'Enter your name.';
    else if (name.length > 100) nextErrors.name = 'Your name must be 100 characters or fewer.';
    if (!email) nextErrors.email = 'Enter your email address.';
    else if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = 'Enter a valid email address.';
    if (!message) nextErrors.message = 'Enter a message.';
    else if (message.length > 12000) nextErrors.message = 'Your message must be 12,000 characters or fewer.';
    if (!challenge || !form.captcha.trim()) nextErrors.captcha = 'Answer the arithmetic question.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setNotice({ type: 'error', text: 'Please correct the highlighted fields.' });
      return;
    }

    setBusy(true);
    setNotice({ type: '', text: '' });
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          message,
          captchaAnswer: form.captcha,
          challengeToken: challenge.token,
          website: form.website,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'Your message could not be sent.');
      setNotice({ type: 'success', text: result.message || 'Your message has been sent.' });
      setForm({ name: '', email: '', message: '', captcha: '', website: '' });
      await loadChallenge();
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Your message could not be sent.' });
      await loadChallenge();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="page-hero page-hero-compact">
        <div className="container page-hero-inner">
          <div>
            <span className="eyebrow eyebrow-light">Contact Us</span>
            <h1>We’re here to help you connect.</h1>
            <p>Contact Adebola College for admissions, family, academic, and E-Learning enquiries.</p>
          </div>
          <div className="hero-statement">
            <span className="hero-statement-mark hero-location-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
            </span>
            <p>51 Gaa Akanbi Road<br />Ilorin, Kwara State</p>
            <span className="hero-statement-caption">Adebola College · Ilorin, Kwara State</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container contact-grid">
          <div className="contact-information">
            <div className="contact-card">
              <span className="eyebrow">Visit or write</span>
              <h2>Contact information</h2>
              <address>Adebola College<br />#51 Gaa Akanbi Road<br />Ilorin, Kwara State</address>
              <a className="text-link" href="https://www.google.com/maps/search/?api=1&query=%2351+Gaa+Akanbi+Road+Ilorin+Kwara+State" target="_blank" rel="noreferrer">
                Find the address on a map <span aria-hidden="true">↗</span>
              </a>
            </div>
            <div className="contact-card contact-card-emphasis">
              <span className="eyebrow eyebrow-light">Email the College</span>
              <h2>Contact enquiries</h2>
              <a className="contact-email" href="mailto:contactus@adebolacollege.org">contactus@adebolacollege.org</a>
            </div>
            <div className="contact-card">
              <span className="eyebrow">Telephone</span>
              <h2>Call the College</h2>
              {settings.contactPhonePrimary && <p><a className="contact-email" href={'tel:' + settings.contactPhonePrimary.replace(/[^\d+]/g, '')}>{settings.contactPhonePrimary}</a></p>}
              {settings.contactPhoneSecondary && <p><a className="contact-email" href={'tel:' + settings.contactPhoneSecondary.replace(/[^\d+]/g, '')}>{settings.contactPhoneSecondary}</a></p>}
            </div>
          </div>

          <div id="contact-form" className="form-shell contact-form-shell">
            <span className="eyebrow">Send an enquiry</span>
            <h2>Write to Adebola College</h2>
            <p className="form-intro">Complete the form and your message will be sent directly to contactus@adebolacollege.org.</p>
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-grid">
                <div className="field full">
                  <label htmlFor="contact-name">Your name</label>
                  <input id="contact-name" name="name" autoComplete="name" value={form.name} onChange={handleChange} maxLength={100} required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'contact-name-error' : undefined} />
                  {errors.name && <span id="contact-name-error" className="field-error">{errors.name}</span>}
                </div>
                <div className="field full">
                  <label htmlFor="contact-email">Your email address</label>
                  <input id="contact-email" type="email" name="email" autoComplete="email" value={form.email} onChange={handleChange} maxLength={254} required aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'contact-email-error' : undefined} />
                  {errors.email && <span id="contact-email-error" className="field-error">{errors.email}</span>}
                </div>
                <div className="field full">
                  <label htmlFor="contact-message">Message</label>
                  <textarea id="contact-message" name="message" rows={7} value={form.message} onChange={handleChange} maxLength={12000} required aria-invalid={Boolean(errors.message)} aria-describedby="contact-message-count contact-message-error" />
                  <div className="field-meta">
                    <span id="contact-message-error" className="field-error">{errors.message || ''}</span>
                    <span id="contact-message-count" className="character-count">{form.message.length.toLocaleString()} characters · {countWords(form.message)} words</span>
                  </div>
                </div>
                <div className="field captcha-field">
                  <label htmlFor="contact-captcha">{challenge?.question || 'Loading arithmetic question…'}</label>
                  <input id="contact-captcha" name="captcha" type="number" inputMode="numeric" autoComplete="off" value={form.captcha} onChange={handleChange} required aria-invalid={Boolean(errors.captcha)} aria-describedby={errors.captcha ? 'contact-captcha-error' : undefined} />
                  {errors.captcha && <span id="contact-captcha-error" className="field-error">{errors.captcha}</span>}
                </div>
                <div className="contact-honeypot" aria-hidden="true">
                  <label htmlFor="contact-website">Leave this field empty</label>
                  <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={handleChange} />
                </div>
              </div>
              <button type="submit" className="btn btn-primary form-submit" disabled={busy || !challenge}>
                {busy ? 'Sending message…' : 'Send Email'}
              </button>
              {notice.text && (
                <div className={'notice ' + notice.type} role={notice.type === 'error' ? 'alert' : 'status'} aria-live="polite">
                  {notice.text}
                </div>
              )}
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
