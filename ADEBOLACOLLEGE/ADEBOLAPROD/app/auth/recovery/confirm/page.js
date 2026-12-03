import RecoveryConfirmation from './recovery-confirmation';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Confirm password reset | Adebola College',
  robots: { index: false, follow: false },
};

export default async function ConfirmPasswordRecoveryPage({ searchParams }) {
  const params = await searchParams;
  const tokenHash = typeof params?.token_hash === 'string' ? params.token_hash : '';
  const type = typeof params?.type === 'string' ? params.type : '';
  const next = typeof params?.next === 'string' ? params.next : '';

  return <RecoveryConfirmation tokenHash={tokenHash} type={type} next={next} />;
}
