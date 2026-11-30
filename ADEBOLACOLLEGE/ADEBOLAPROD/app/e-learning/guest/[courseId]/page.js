import Link from 'next/link';
import { getGuestCourseAccess } from '../../../../utils/guest-course-access';
import { maskViewerIdentity } from '../../../../utils/protected-course-content';
import CourseMaterialViewer from '../../../../components/course-material-viewer';
import ProtectedVideoPlayer from '../../../../components/protected-video-player';

export const dynamic = 'force-dynamic';

export default async function GuestCoursePage({ params }) {
  const { courseId } = await params;
  let access;
  try {
    access = await getGuestCourseAccess(courseId);
  } catch {
    return <GuestAccessMessage title="Course temporarily unavailable" />;
  }
  if (!access) return <GuestAccessMessage title="Course access expired or revoked" />;

  const [courseResult, lessonsResult, materialsResult] = await Promise.all([
    access.admin.from('courses').select('id,title,category,description,video_path,video_file_name')
      .eq('id', courseId).eq('status', 'published').maybeSingle(),
    access.admin.from('lessons').select('id,title,lesson_code,duration_minutes')
      .eq('course_id', courseId).eq('status', 'published').order('title'),
    access.admin.from('course_materials').select('id,storage_path,file_name,mime_type')
      .eq('course_id', courseId).is('lesson_id', null).order('file_name'),
  ]);
  if (courseResult.error || lessonsResult.error || materialsResult.error || !courseResult.data) {
    return <GuestAccessMessage title="Course temporarily unavailable" />;
  }

  const materials = materialsResult.data || [];
  const videoUrl = courseResult.data.video_path
    ? '/api/course-content/course/' + encodeURIComponent(courseId) + '/video'
    : '';
  const viewerLabel = maskViewerIdentity(access.entitlement.buyer_email);

  return (
    <section className="container lesson-viewer-page">
      <Link className="lesson-viewer-back" href="/e-learning#platform">← Back to catalogue</Link>
      <article className="lesson-viewer-card">
        <header className="lesson-viewer-heading">
          <span>{courseResult.data.category}</span>
          <h1>{courseResult.data.title}</h1>
          {courseResult.data.description && <p>{courseResult.data.description}</p>}
          <p>Guest course access expires {new Date(access.entitlement.expires_at).toLocaleString()}.</p>
        </header>
        {videoUrl && (
          <section className="course-video-section">
            <h2>Course video</h2>
            <ProtectedVideoPlayer src={videoUrl} viewerLabel={viewerLabel} />
            <p className="lesson-protection-note">Protected streaming is available while your guest course entitlement remains active.</p>
          </section>
        )}
        <section className="course-curriculum-section">
          <h2>Course curriculum</h2>
          <CourseMaterialViewer materials={materials} viewerLabel={viewerLabel} emptyMessage="No course-level curriculum files have been added yet." />
        </section>
        <div className="lesson-viewer-content">
          {lessonsResult.data.length ? (
            <ol className="guest-lesson-list">
              {lessonsResult.data.map((lesson) => (
                <li key={lesson.id}>
                  {lesson.lesson_code && <code>{lesson.lesson_code}</code>}
                  <Link href={'/e-learning/guest/' + encodeURIComponent(courseId) + '/' + encodeURIComponent(lesson.id)}>{lesson.title}</Link>
                  {lesson.duration_minutes && <span>{lesson.duration_minutes} min</span>}
                </li>
              ))}
            </ol>
          ) : (
            <div className="lesson-viewer-placeholder">
              <h2>No published curriculum items</h2>
              <p>Published lesson materials will appear here when available.</p>
            </div>
          )}
        </div>
        <p className="lesson-protection-note">Course resources open in a protected, view-only viewer. Please do not copy or redistribute College materials.</p>
      </article>
    </section>
  );
}

function GuestAccessMessage({ title }) {
  return (
    <section className="container lesson-not-found" role="status">
      <h1>{title}</h1>
      <p>Use a current course-access link from the email sent after payment approval, or contact the College.</p>
      <Link className="btn btn-primary" href="/e-learning#platform">Browse courses</Link>
    </section>
  );
}
