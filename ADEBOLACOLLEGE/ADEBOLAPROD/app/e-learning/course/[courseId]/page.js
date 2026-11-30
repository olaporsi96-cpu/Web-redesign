import Link from 'next/link';
import { redirect } from 'next/navigation';
import CourseMaterialViewer from '../../../../components/course-material-viewer';
import { createClient } from '../../../../utils/supabase/server';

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

  let materials;
  let videoUrl = '';
  try {
    materials = await Promise.all((materialsResult.data || []).map(async (material) => {
      const { data, error } = await supabase.storage.from('course-materials')
        .createSignedUrl(material.storage_path, 300);
      if (error) throw error;
      return { ...material, signedUrl: data.signedUrl };
    }));
    if (courseResult.data.video_path) {
      const { data, error } = await supabase.storage.from('course-videos')
        .createSignedUrl(courseResult.data.video_path, 3600);
      if (error) throw error;
      videoUrl = data.signedUrl;
    }
  } catch {
    return <CourseMaterialsError />;
  }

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
            <video className="course-private-video" controls preload="metadata" src={videoUrl}>
              Your browser does not support video playback.
            </video>
            <p className="lesson-protection-note">This private video link is temporary and requires an active course entitlement.</p>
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
          <CourseMaterialViewer materials={materials} emptyMessage="No course-level PDF resources have been added yet." />
        </section>
        <p className="lesson-protection-note">Private, short-lived links reduce casual copying, but cannot prevent external screen recording.</p>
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
