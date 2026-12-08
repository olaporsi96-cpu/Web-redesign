import Image from 'next/image';
import Link from 'next/link';

export default function AdminPortalChooserPage() {
  return (
    <main className="admin-access-page">
      <section className="admin-auth-card" aria-labelledby="admin-portal-heading">
        <Image
          src="/images/NewPics/Pix25-SchoolLogo.jpg"
          alt="Adebola College crest"
          width={90}
          height={92}
          priority
        />
        <span className="admin-auth-label">ADMIN ACCESS</span>
        <h1 id="admin-portal-heading">Choose your Admin portal</h1>
        <p>
          Select the sign-in page that matches your account. Sub-Admin access is
          limited to the sections and actions assigned by the Main Admin.
        </p>

        <nav className="admin-portal-options" aria-label="Choose an Admin sign-in portal">
          <Link className="admin-portal-option" href="/admin/login/main">
            <strong>Main Admin</strong>
            <span>For the primary college administrator with full Admin access.</span>
          </Link>
          <Link className="admin-portal-option" href="/admin/login/sub-admin">
            <strong>Sub-Admin</strong>
            <span>For invited Admin staff using the permissions assigned to their account.</span>
          </Link>
        </nav>

        <Link className="admin-auth-link" href="/">
          Return to the public website
        </Link>
      </section>
    </main>
  );
}
