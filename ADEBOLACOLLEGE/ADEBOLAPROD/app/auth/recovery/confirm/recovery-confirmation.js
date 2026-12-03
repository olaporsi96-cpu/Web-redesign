'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { confirmPasswordRecoveryAfterUserClick } from './actions';

const roles = {
  student: 'Student',
  subadmin: 'Sub-Admin',
};

export default function RecoveryConfirmation({ tokenHash, type, next }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const accountName = roles[next];
  const valid = Boolean(tokenHash && type === 'recovery' && accountName);

  async function confirm() {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await confirmPasswordRecoveryAfterUserClick({ tokenHash, type, next });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.replace(result.redirectTo);
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : 'Unable to verify this password-reset link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-access-page">
      <section className="admin-auth-card">
        <Image src="/images/NewPics/Pix25-SchoolLogo.jpg" alt="Adebola College crest" width={90} height={92} />
        <span className="admin-auth-label">ACCOUNT SECURITY</span>
        <h1>Confirm password reset</h1>
        {valid ? (
          <>
            <p>You requested a password reset for your Adebola College {accountName} account. Continue to verify this one-time link and choose a new password.</p>
            <button className="admin-button button-primary" type="button" onClick={confirm} disabled={busy}>
              {busy ? 'Verifying link…' : 'Continue to password reset'}
            </button>
            <p className="admin-auth-note">For security, the one-time link is verified only after you press this button.</p>
          </>
        ) : (
          <div className="admin-auth-state is-error" role="alert">
            <strong>Reset link is incomplete</strong>
            <p>Request a fresh account email from the Main Admin and open the newest link.</p>
          </div>
        )}
        {error && <div className="admin-auth-state is-error" role="alert"><strong>Unable to verify link</strong><p>{error}</p></div>}
        <Link className="admin-auth-link" href={next === 'student' ? '/student/login' : '/admin/login/sub-admin'}>Return to sign in</Link>
      </section>
    </div>
  );
}
