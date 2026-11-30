import Link from 'next/link';
import { redirect } from 'next/navigation';
import CourseMaterialViewer from '../../../../components/course-material-viewer';
import ProtectedVideoPlayer from '../../../../components/protected-video-player';
import { createClient } from '../../../../utils/supabase/server';
import { maskViewerIdentity } from '../../../../utils/protected-course-content';

export const dynamic = 'force-dynamic';

export default async function StudentCourseMaterialsPage({ params }) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && authError.name !== 'AuthSessionMissingError') return <CourseMaterialsError />;
  if (!user) redirect('/student/login?next=' + encodeURIComponent('/e-learning/course/' + courseId));

  const { data: hasAccess, error: accessError } = await supabase.rpc('has_course_access', {
    requested_course_id: courseId,
  });
  if (accessError) return <CourseMaterialsError />;
  if (!hasAccess) {
    return (
      <section className="container lesson-not-found">
        <h1>Course access required</h1>
        <p>Course videos and curriculum are private. Access requires an active approved or manually granted course entitlement.</p>
        <Link className="btn btn-primary" href="/e-learning#platform">Browse courses</Link>
      </section>
    );
  }

  const [courseResult, materialsResult, lessonsResult] = await Promise.all([
    supabase.from('courses')
      .select('id,title,category,description,video_path,video_file_name')
      .eq('id', courseId).eq('status', 'published').maybeSingle(),
    supabase.from('course_materials')
      .select('id,storage_path,file_name,mime_type')
      .eq('course_id', courseId).is('lesson_id', null).order('file_name'),
    supabase.from('lessons')
      .select('id,title,lesson_code,description,duration_minutes')
      .eq('course_id', courseId).eq('status', 'published').order('title'),
  ]);
  if (courseResult.error || materialsResult.error || lessonsResult.error || !courseResult.data) return <CourseMaterialsError />;

  const materials = materialsResult.data || [];
  const videoUrl = courseResult.data.video_path
    ? '/api/course-content/course/' + encodeURIComponent(courseId) + '/video'
    : '';
  const viewerLabel = maskViewerIdentity(user.email);

  return (
    <section className="container lesson-viewer-page">
      <Link className="lesson-viewer-back" href="/e-learning#platform">← Back to available lessons</Link>
      <article className="lesson-viewer-card">
        <header className="lesson-viewer-heading">
          <span>{courseResult.data.category}</span>
          <h1>{courseResult.data.title}</h1>
          {courseResult.data.description && <p className="lesson-detail-text">{courseResult.data.description}</p>}
        </header>
        {videoUrl && (
          <section className="course-video-section">
            <h2>Course video</h2>
            <ProtectedVideoPlayer src={videoUrl} viewerLabel={viewerLabel} />
            <p className="lesson-protection-note">Protected streaming is available while your course entitlement remains active.</p>
          </section>
        )}
        <section className="course-curriculum-section">
          <h2>Course curriculum</h2>
          {lessonsResult.data?.length ? (
            <ol className="guest-lesson-list">
              {lessonsResult.data.map((lesson) => (
                <li key={lesson.id}>
                  {lesson.lesson_code && <code>{lesson.lesson_code}</code>}
                  <Link href={'/e-learning/' + encodeURIComponent(lesson.id)}>{lesson.title}</Link>
                  {lesson.duration_minutes && <span>{lesson.duration_minutes} min</span>}
                  {lesson.description && <p>{lesson.description}</p>}
                </li>
              ))}
            </ol>
          ) : <p>No published curriculum items are available yet.</p>}
        </section>
        <section className="course-curriculum-section">
          <h2>Course resources</h2>
          <CourseMaterialViewer materials={materials} viewerLabel={viewerLabel} emptyMessage="No course-level PDF resources have been added yet." />
        </section>
        <p className="lesson-protection-note">Course resources open in a protected, view-only viewer. Please do not copy or redistribute College materials.</p>
      </article>
    </section>
  );
}

function CourseMaterialsError() {
  return (
    <section className="container lesson-not-found" role="alert">
      <h1>Course temporarily unavailable</h1>
      <p>We could not verify access or load this course. Please try again.</p>
      <Link className="btn btn-primary" href="/e-learning#platform">Retry</Link>
    </section>
  );
}
