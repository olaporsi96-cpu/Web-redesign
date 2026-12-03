'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { confirmInvitationAfterUserClick } from './actions';

const destinations = {
  'accept-student': 'Student',
  'accept-subadmin': 'Sub-Admin',
};

export default function InviteConfirmation({ tokenHash, type, next }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const accountName = destinations[next];
  const isValid = Boolean(tokenHash && ['invite', 'magiclink'].includes(type) && accountName);

  async function confirm() {
    if (!isValid || busy) return;
    setBusy(true);
    setError('');

    try {
      const result = await confirmInvitationAfterUserClick({ tokenHash, type, next });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.replace(result.redirectTo);
    } catch (confirmationError) {
      setError(
        confirmationError instanceof Error
          ? confirmationError.message
          : 'Unable to verify this invitation. Please contact the College administrator.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-access-page">
      <section className="admin-auth-card">
        <Image
          src="/images/NewPics/Pix25-SchoolLogo.jpg"
          alt="Adebola College crest"
          width={90}
          height={92}
        />
        <span className="admin-auth-label">ACCOUNT INVITATION</span>
        <h1>Review your invitation</h1>
        {isValid ? (
          <>
            <p>
              You have been invited to activate a {accountName} account at Adebola College, or your Main Admin has reissued a secure activation link.
              Press the button below to verify the invitation and continue to password setup.
            </p>
            <button className="admin-button button-primary" type="button" onClick={confirm} disabled={busy}>
              {busy ? 'Verifying invitation…' : 'Accept invitation and continue'}
            </button>
            <p className="admin-auth-note">
              For security, your invitation is verified only after you press this button.
            </p>
          </>
        ) : (
          <div className="admin-auth-state is-error" role="alert">
            <strong>Invitation link is incomplete</strong>
            <p>Open the latest invitation email or ask the Main Admin to check and resend your invitation.</p>
          </div>
        )}
        {error && (
          <div className="admin-auth-state is-error" role="alert">
            <strong>Invitation could not be verified</strong>
            <p>{error}</p>
          </div>
        )}
        <Link className="admin-auth-link" href={accountName === 'Student' ? '/student/login' : '/admin/login/sub-admin'}>
          Return to sign in
        </Link>
      </section>
    </div>
  );
}
