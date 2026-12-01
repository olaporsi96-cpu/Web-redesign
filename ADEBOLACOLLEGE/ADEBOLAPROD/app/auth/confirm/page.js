import InviteConfirmation from './invite-confirmation';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Accept invitation | Adebola College',
  robots: { index: false, follow: false },
};

export default async function ConfirmInvitePage({ searchParams }) {
  const params = await searchParams;
  const tokenHash = typeof params?.token_hash === 'string' ? params.token_hash : '';
  const type = typeof params?.type === 'string' ? params.type : '';
  const next = typeof params?.next === 'string' ? params.next : '';

  return (
    <InviteConfirmation
      tokenHash={tokenHash}
      type={type}
      next={next}
    />
  );
}
