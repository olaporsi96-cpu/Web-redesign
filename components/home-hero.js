'use client';

import Image from 'next/image';
import Link from 'next/link';
import HomeSpotlight from './home-spotlight';
import { useWebsiteSettings } from './website-settings-context';

const defaultImage = '/images/NewPics/Pix1-Building.jpeg';

export default function HomeHero() {
  const settings = useWebsiteSettings();
  const image = settings?.heroImageUrl || defaultImage;
  const primaryHref = settings?.primaryButtonHref || '/admissions';
  const secondaryHref = settings?.secondaryButtonHref || '/about-us';

  return (
    <section className="page-hero home-hero">
      <div className="home-hero-background" aria-hidden="true">
        <Image
          src={image}
          alt=""
          fill
          priority
          sizes="100vw"
          unoptimized={image !== defaultImage}
          className="home-hero-background-image"
        />
      </div>
      <div className="container page-hero-inner">
        <div className="home-hero-copy">
          <span className="eyebrow eyebrow-light">Adebola College · Ilorin, Kwara State</span>
          <HomeSpotlight title={settings?.heroTitle} description={settings?.heroDescription} />
          <div className="hero-actions">
            <Link href={primaryHref} className="btn btn-primary">{settings?.primaryButtonLabel || 'Explore admissions'}</Link>
            <Link href={secondaryHref} className="btn btn-secondary">{settings?.secondaryButtonLabel || 'About the College'}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
