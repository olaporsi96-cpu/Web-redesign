'use client';

import { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog, EmptyState, PageHeading, RetryState, StatusBadge, Toast } from '../../_components/admin-ui';
import CourseForm from '../../_components/course-form';
import CourseCurriculumManager from '../../_components/course-curriculum-manager';
import CourseVideoManager from '../../_components/course-video-manager';
import { archiveCourseAction, deleteCourseAction, loadCourseAdminData, saveCourseAction } from '../catalogue-actions';

function displayDate(value) {
  return value ? new Date(value).toLocaleDateString() : '—';
}

export default function CoursesPage() {
  const [courses, setCourses] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [curriculumCourseId, setCurriculumCourseId] = useState(null);
  const [videoCourseId, setVideoCourseId] = useState(null);
  const [toast, setToast] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const result = await loadCourseAdminData();
      if (!result.ok) setError(result.error);
      else {
        setCourses(result.data.courses || []);
        setLessons(result.data.lessons || []);
        setPermissions(result.data.permissions || []);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load courses.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new') === '1') {
      setEditing(null);
      window.history.replaceState({}, '', window.location.pathname);
      setTimeout(() => setEditing({ isNew: true }), 0);
    }
  }, []);

  const filtered = useMemo(() => courses.filter((course) => {
    const matchesText = `${course.title} ${course.category} ${course.description}`.toLowerCase().includes(query.toLowerCase());
    return matchesText && (statusFilter === 'all' || course.status === statusFilter);
  }), [courses, query, statusFilter]);
  const canPublish = permissions.includes('publish_unpublish_lessons');
  const canManageCurriculum = permissions.includes('manage_lessons');

  async function save(course) {
    const result = await saveCourseAction(course);
    if (result.ok) {
      await refresh();
      setToast(course.id ? 'Course changes saved.' : 'Course added.');
      if (!course.id && result.id) setVideoCourseId(result.id);
    }
    return result;
  }

  async function archive() {
    const result = confirming.action === 'delete'
      ? await deleteCourseAction(confirming.id)
      : await archiveCourseAction(confirming.id);
    setConfirming(null);
    if (result.ok) {
      await refresh();
      setToast(result.warning || (confirming.action === 'delete' ? 'Course deleted.' : 'Course archived.'));
    } else setError(result.error);
  }

  return (
    <>
      <div className="page-heading-row">
        <PageHeading title="Courses" description="Create courses, write the full course description, manage curriculum, and add a private video for each course." />
        <button type="button" className="admin-button button-primary" onClick={() => setEditing({ isNew: true })}>＋ Add course</button>
      </div>
      <section className="admin-panel">
        {loading ? <p className="admin-empty-inline" role="status">Loading courses…</p> : error ? (
          <RetryState message={error} onRetry={refresh} loading={loading} />
        ) : (
          <>
        <div className="filter-toolbar">
          <label className="search-field"><span className="sr-only">Search courses</span><span aria-hidden="true">⌕</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search courses..." />
          </label>
          <label className="filter-select"><span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option><option value="published">Published</option>
              <option value="draft">Draft</option><option value="archived">Archived</option>
            </select>
          </label>
          <span className="result-count">{filtered.length} {filtered.length === 1 ? 'course' : 'courses'}</span>
        </div>
        {filtered.length ? (
          <div className="admin-table-wrap"><table className="admin-table">
            <thead><tr><th>Course</th><th>Category</th><th>Price (NGN)</th><th>Curriculum</th><th>Video</th><th>Status</th><th>Updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{filtered.map((course) => (
              <tr key={course.id}>
                <td><strong>{course.title}</strong></td><td>{course.category}</td>
                <td>{Number(course.price).toLocaleString('en-NG')}</td>
                <td>{lessons.filter((lesson) => lesson.course_id === course.id && lesson.status !== 'archived').length} items</td>
                <td>{course.video_path ? 'Attached' : 'Not added'}</td>
                <td><StatusBadge status={course.status} /></td><td>{displayDate(course.updated_at)}</td>
                <td><div className="row-actions">
                  <button type="button" className="text-button" onClick={() => setEditing(course)}>Edit</button>
                  {canManageCurriculum && <button type="button" className="text-button" onClick={() => setCurriculumCourseId(curriculumCourseId === course.id ? null : course.id)}>{curriculumCourseId === course.id ? 'Hide curriculum' : 'Manage curriculum'}</button>}
                  <button type="button" className="text-button" onClick={() => setVideoCourseId(course.id)}>Manage video</button>
                  {canPublish && course.status !== 'archived' && <button type="button" className="text-button" onClick={async () => {
                    const result = await saveCourseAction({ ...course, status: course.status === 'published' ? 'draft' : 'published' });
                    if (result.ok) { await refresh(); setToast(course.status === 'published' ? 'Course unpublished.' : 'Course published.'); }
                    else setError(result.error);
                  }}>{course.status === 'published' ? 'Unpublish' : 'Publish'}</button>}
                  {course.status !== 'archived' && <button type="button" className="text-button text-danger" onClick={() => setConfirming({ ...course, action: 'archive' })}>Archive</button>}
                  {course.status !== 'published' && <button type="button" className="text-button text-danger" onClick={() => setConfirming({ ...course, action: 'delete' })}>Delete course</button>}
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : (
          <EmptyState
            title={courses.length ? 'No matching courses' : 'No courses have been added yet'}
            description={courses.length ? 'Try another search or status filter.' : 'Add a course to start building the catalogue.'}
          />
        )}
          </>
        )}
      </section>
      {curriculumCourseId && (() => {
        const course = courses.find((item) => item.id === curriculumCourseId);
        return course ? <section className="admin-panel course-curriculum-panel"><CourseCurriculumManager course={course} lessons={lessons} canManage={canManageCurriculum} canPublish={canPublish} onRefresh={refresh} /></section> : null;
      })()}
      {videoCourseId && (() => {
        const course = courses.find((item) => item.id === videoCourseId);
        return course ? <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setVideoCourseId(null); }}><section className="form-dialog course-video-dialog" role="dialog" aria-modal="true" aria-label={'Manage video for ' + course.title}><div className="dialog-header"><h2>Course video · {course.title}</h2><button type="button" className="icon-button" aria-label="Close course video manager" onClick={() => setVideoCourseId(null)}>×</button></div><CourseVideoManager course={course} onSaved={refresh} onClose={() => setVideoCourseId(null)} /></section></div> : null;
      })()}
      {editing && <CourseForm course={editing.isNew ? null : editing} canPublish={canPublish} onSave={save} onClose={() => setEditing(null)} />}
      {confirming && <ConfirmDialog
        title={confirming.action === 'delete' ? 'Delete this course?' : 'Archive this course?'}
        description={confirming.action === 'delete'
          ? `“${confirming.title}” will be permanently removed only if it has no payment or entitlement history.`
          : `“${confirming.title}” will no longer be offered in the catalogue.`}
        confirmLabel={confirming.action === 'delete' ? 'Delete course' : 'Archive course'}
        onCancel={() => setConfirming(null)}
        onConfirm={archive}
      />}
      <Toast message={toast} onDismiss={() => setToast('')} />
    </>
  );
}
