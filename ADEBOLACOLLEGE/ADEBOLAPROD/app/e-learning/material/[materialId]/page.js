import Link from 'next/link';
import { createAdminClient } from '../../../../utils/supabase/admin';
import { getCourseContentAuthorization } from '../../../../utils/protected-course-content';
import CourseMaterialViewer from '../../../../components/course-material-viewer';

export const dynamic = 'force-dynamic';

export default async function ProtectedCurriculumMaterialPage({ params }) {
  const { materialId } = await params;
  const admin = createAdminClient();
  const { data: material, error: materialError } = await admin.from('course_materials')
    .select('id,course_id,lesson_id,file_name,mime_type')
    .eq('id', materialId)
    .maybeSingle();
  if (materialError || !material) return <MaterialUnavailable />;

  const { data: course, error: courseError } = await admin.from('courses')
    .select('title,status')
    .eq('id', material.course_id)
    .maybeSingle();
  if (courseError || !course || course.status !== 'published') return <MaterialUnavailable />;

  const access = await getCourseContentAuthorization(material.course_id);
  if (!access) {
    const next = '/e-learning/material/' + materialId;
    return (
      <section className="container lesson-not-found">
        <h1>Course access required</h1>
        <p>This email contains a protected viewer link, not a course-access grant. Sign in with an account that has active access, or first open your current guest course-access email.</p>
        <Link className="btn btn-primary" href={'/student/login?next=' + encodeURIComponent(next)}>Student sign in</Link>
        <p><Link href="/e-learning#platform">Browse E-Learning courses</Link></p>
      </section>
    );
  }

  if (material.lesson_id) {
    const { data: lesson, error: lessonError } = await admin.from('lessons')
      .select('id,status')
      .eq('id', material.lesson_id)
      .eq('course_id', material.course_id)
      .maybeSingle();
    if (lessonError || !lesson || lesson.status !== 'published') return <MaterialUnavailable />;
  }

  return (
    <section className="container lesson-viewer-page">
      <Link className="lesson-viewer-back" href={'/e-learning/course/' + encodeURIComponent(material.course_id)}>← Back to course</Link>
      <article className="lesson-viewer-card">
        <header className="lesson-viewer-heading">
          <span>{course.title}</span>
          <h1>{material.file_name}</h1>
          <p>This protected viewer checks your course access whenever the resource is requested.</p>
        </header>
        <CourseMaterialViewer materials={[material]} viewerLabel={access.viewerLabel} />
      </article>
    </section>
  );
}

function MaterialUnavailable() {
  return (
    <section className="container lesson-not-found" role="alert">
      <h1>Curriculum resource unavailable</h1>
      <p>This resource may have been removed or unpublished. Return to the E-Learning catalogue for assistance.</p>
      <Link className="btn btn-primary" href="/e-learning#platform">Browse courses</Link>
    </section>
  );
}
