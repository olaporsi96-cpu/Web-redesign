import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReadOnlyPdfViewer from '../../../../components/read-only-pdf-viewer';

export const dynamic = 'force-dynamic';

const papers = {
  'JSS1-EntranceExam-English.pdf': 'JSS1 English sample entrance examination',
  'JSS1-EntranceExam-Maths.pdf': 'JSS1 Mathematics sample entrance examination',
  'SSS1-EntranceExam-English.pdf': 'SS1 English sample entrance examination',
  'SSS1-EntranceExam-Maths.pdf': 'SS1 Mathematics sample entrance examination',
};

export default async function AdmissionSamplePaperPage({ params }) {
  const { filename } = await params;
  const title = papers[filename];
  if (!title) notFound();

  return (
    <main className="section">
      <div className="container lesson-viewer-page">
        <Link className="lesson-viewer-back" href="/admissions#requirements">← Back to Admissions</Link>
        <header className="lesson-viewer-heading">
          <span className="eyebrow">Admissions · Sample paper</span>
          <h1>{title}</h1>
          <p>Review this paper in the College's view-only reader. Please do not reproduce or redistribute it.</p>
        </header>
        <ReadOnlyPdfViewer
          src={'/api/course-content/sample/' + encodeURIComponent(filename)}
          title={title}
          viewerLabel="Prospective learner"
        />
      </div>
    </main>
  );
}
