import Link from 'next/link';
import ContactEmailLink from '../../components/contact-email-link';
import { createClient } from '../../utils/supabase/server';
import StandardizedExamForms from '../../components/standardized-exam-forms';

const entrancePapers = [
  { title: 'JSS1 English', file: 'JSS1-EntranceExam-English.pdf' },
  { title: 'JSS1 Mathematics', file: 'JSS1-EntranceExam-Maths.pdf' },
  { title: 'SS1 English', file: 'SSS1-EntranceExam-English.pdf' },
  { title: 'SS1 Mathematics', file: 'SSS1-EntranceExam-Maths.pdf' },
];

const admissionSteps = [
  'Admission to Adebola College is through examination.',
  'Admission is offered on merit and granted in order of application.',
  'Check the school website newsletters for entrance examination dates and venues.',
];

const admissionQuestions = [
  {
    id: 'faq-age',
    question: 'What is the expected age for admission?',
    answer: 'Students are expected to have reached the age of 10 by September of their first year.',
  },
  {
    id: 'faq-entry-years',
    question: 'Which year groups are listed for admission?',
    answer: 'Adebola College usually admits JSS1 students and midstream students into JSS2, SS1, and SS2.',
  },
  {
    id: 'faq-method',
    question: 'How is admission granted?',
    answer: 'Admission is through examination, is offered on merit, and is granted in order of application.',
  },
  {
    id: 'faq-exam',
    question: 'What does the entrance examination cover?',
    answer: 'Areas include arithmetic, fractions, word problems, English essays, sentences, grammar, and other topics.',
  },
  {
    id: 'faq-dates',
    question: 'Where can I find examination dates and venues?',
    answer: 'Check the school website newsletters for important entrance examination dates and venues.',
  },
  {
    id: 'faq-papers',
    question: 'Which sample entrance examination papers are available?',
    answer: 'The College provides JSS1 English, JSS1 Mathematics, SS1 English, and SS1 Mathematics sample entrance examination papers for prospective students to review.',
  },
  {
    id: 'faq-cbt',
    question: 'Which computer-based examinations does the College facilitate?',
    answer: 'Adebola College facilitates Computer-Based Testing (CBT) for examination bodies such as JAMB and WAEC.',
  },
  {
    id: 'faq-cbt-fees',
    question: 'What are the listed JAMB and WAEC registration fees?',
    answer: 'JAMB registration is completed independently by the student. The current WAEC, NECO, and Kwara State BECE fees are displayed in the standardized examination registration section.',
  },
  {
    id: 'faq-cbt-payment',
    question: 'Where should CBT examination fees be paid and where should proof be sent?',
    answer: 'The supplied Admissions information lists GTB Bank, account number 0008456903. Proof of payment should be sent to contactus@adebolacollege.org.',
  },
];

export default async function AdmissionsPage() {
  const supabase = await createClient();
  const { data: examPrices } = await supabase
    .from('standardized_exam_prices')
    .select('waec_price, neco_price, kwara_bece_price')
    .eq('id', true)
    .maybeSingle();
  const formatFee = (value) => `₦${Number(value ?? 0).toLocaleString('en-NG')}`;
  const waecFee = examPrices?.waec_price ?? 60000;
  const necoFee = examPrices?.neco_price ?? 60000;
  const kwaraBeceFee = examPrices?.kwara_bece_price ?? 40000;

  return (
    <>
      <section className="page-hero page-hero-compact">
        <div className="container page-hero-inner">
          <div>
            <span className="eyebrow eyebrow-light">Admissions</span>
            <h1>Take the next step toward Adebola College.</h1>
            <p>
              Admission is through examination. Applications are considered on merit, and admission is granted in
              order of application.
            </p>
            <p>
              The College offers academic, athletic, and arts programmes alongside character-building activities.
            </p>
            <div className="hero-actions">
              <ContactEmailLink className="btn btn-primary">Email Admissions</ContactEmailLink>
              <Link href="/contact-us" className="btn btn-secondary">Contact details</Link>
            </div>
          </div>
          <div className="hero-statement">
            <p>Entrance examination<br />JSS1 · JSS2 · SS1 · SS2</p>
            <span className="hero-statement-caption">Entry points at Adebola College</span>
          </div>
        </div>
      </section>

      <section id="process" className="section">
        <div className="container two-column">
          <div>
            <span className="eyebrow">Admission process</span>
            <h2 className="display-heading">Admission by examination.</h2>
            <p>
              Student enrollment is open to students expected to have reached age 10 by September of their first
              year. Admission is through an ongoing examination and is offered on merit. Adebola College usually
              admits JSS1 students and midstream students into JSS2, SS1, and SS2.
            </p>
          </div>
          <ol className="step-list">
            {admissionSteps.map((step, index) => (
              <li key={step}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="requirements" className="section paper-section">
        <div className="container">
          <div className="section-header section-heading-row">
            <div>
              <span className="eyebrow">Sample entrance examinations</span>
              <h2>Review the sample papers.</h2>
            </div>
            <p>Prospective students can review the sample entrance examination papers in the College's view-only reader.</p>
          </div>
          <div className="paper-grid">
            {entrancePapers.map((paper) => (
              <Link
                className="paper-card"
                href={`/admissions/sample-paper/${encodeURIComponent(paper.file)}`}
                key={paper.file}
              >
                <span className="paper-icon" aria-hidden="true">PDF</span>
                <span className="paper-card-title">{paper.title}</span>
                <span className="paper-card-action">View sample paper <span aria-hidden="true">↗</span></span>
              </Link>
            ))}
          </div>
          <p className="content-note">
            The entrance examination covers arithmetic, fractions, word problems, English essays, sentences, grammar,
            and other areas.
          </p>
        </div>
      </section>

      <section id="cbt-registration" className="section curriculum-section">
        <div className="container two-column">
          <div>
            <span className="eyebrow eyebrow-light">CBT exam registration</span>
            <h2>Computer-Based Testing</h2>
            <p>Adebola College facilitates Computer-Based Testing (CBT) for examination bodies such as JAMB and WAEC.</p>
            <p>JAMB Enrollment (Independent Registration)</p>
            <p>WAEC Enrollment Form (Registration Fee - {formatFee(waecFee)})</p>
            <p>NECO Enrollment Form (Registration Fee - {formatFee(necoFee)})</p>
            <p>Kwara State Basic Education Certificate Examination (BECE) (Registration Fee - {formatFee(kwaraBeceFee)})</p>
          </div>
          <div className="info-panel info-panel-light">
            <span className="eyebrow">CBT examination fees</span>
            <h3>Payment account</h3>
            <p>Bank: GTB Bank</p>
            <p>Account #: 0008456903</p>
            <p>Send proof of payment to <a href="mailto:contactus@adebolacollege.org">contactus@adebolacollege.org</a>.</p>
            <p>For additional information about CBT examination registration, contact the College at contactus@adebolacollege.org.</p>
          </div>
        </div>
      </section>

      <StandardizedExamForms prices={{ waec: waecFee, neco: necoFee, kwaraBece: kwaraBeceFee }} />

      <section id="faq" className="section section-tight">
        <div className="container-narrow">
          <div className="section-header">
            <span className="eyebrow">Admissions FAQ</span>
            <h2>Frequently asked questions</h2>
          </div>
          <nav className="faq-navigation" aria-label="Admissions frequently asked questions">
            {admissionQuestions.map((item) => <a key={item.id} href={`#${item.id}`}>{item.question}</a>)}
          </nav>
          <div className="faq-list">
            {admissionQuestions.map((item) => (
              <article className="faq-item" id={item.id} key={item.id}>
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </article>
            ))}
          </div>
          <p>For Admissions enquiries, contact <ContactEmailLink />.</p>
        </div>
      </section>
    </>
  );
}
