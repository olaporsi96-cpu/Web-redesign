import Link from 'next/link';

/**
 * Use for admissions and curriculum CTAs that must open the website contact
 * form instead of launching a mail client.
 */
export default function ContactPageLink({ children, ...props }) {
  return (
    <Link href="/contact-us" {...props}>
      {children || 'Contact Adebola College'}
    </Link>
  );
}
