'use client';

import { useState } from 'react';
import { ConfirmDialog, EmptyState, StatusBadge, Toast } from './admin-ui';
import LessonForm from './lesson-form';
import { archiveLessonAction, saveLessonAction, setLessonStatusAction } from '../(protected)/catalogue-actions';

export default function CourseCurriculumManager({ course, lessons = [], canManage, canPublish, onRefresh }) {
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const courseLessons = lessons.filter((lesson) => lesson.course_id === course.id && lesson.status !== 'archived')
    .sort((left, right) => (left.lesson_code || left.title).localeCompare(right.lesson_code || right.title));

  async function save(lesson) {
    const result = await saveLessonAction({ ...lesson, courseId: course.id });
    if (result.ok) {
      await onRefresh?.();
      setToast(lesson.id ? 'Curriculum item updated.' : 'Curriculum item added.');
    }
    return result;
  }

  async function archive() {
    const result = await archiveLessonAction(confirming.id);
    setConfirming(null);
    if (result.ok) {
      await onRefresh?.();
      setToast('Curriculum item archived. Its existing course/payment history is preserved.');
    } else setError(result.error);
  }

  async function togglePublication(lesson) {
    const nextStatus = lesson.status === 'published' ? 'draft' : 'published';
    const result = await setLessonStatusAction(lesson.id, nextStatus);
    if (result.ok) {
      await onRefresh?.();
      setToast(nextStatus === 'published' ? 'Curriculum item published.' : 'Curriculum item unpublished.');
    } else setError(result.error);
  }

  return (
    <div className="course-curriculum-manager">
      <div className="panel-heading">
        <div><h3>Course curriculum</h3><p>Manage the topics, lesson descriptions, codes and durations for this course.</p></div>
        {canManage && <button type="button" className="admin-button button-primary" onClick={() => setEditing({ isNew: true })}>＋ Add curriculum item</button>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      {courseLessons.length ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Curriculum item</th><th>Code</th><th>Duration</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{courseLessons.map((lesson) => (
              <tr key={lesson.id}>
                <td><strong>{lesson.title}</strong>{lesson.description && <small className="course-curriculum-description">{lesson.description}</small>}</td>
                <td>{lesson.lesson_code || '—'}</td>
                <td>{lesson.duration_minutes ? lesson.duration_minutes + ' min' : '—'}</td>
                <td><StatusBadge status={lesson.status} /></td>
                <td><div className="row-actions">
                  {canManage && <button type="button" className="text-button" onClick={() => setEditing(lesson)}>Edit</button>}
                  {canPublish && <button type="button" className="text-button" onClick={() => togglePublication(lesson)}>{lesson.status === 'published' ? 'Unpublish' : 'Publish'}</button>}
                  {canManage && <button type="button" className="text-button text-danger" onClick={() => setConfirming(lesson)}>Archive</button>}
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No curriculum items yet" description="Add curriculum items to organize the lessons and resources within this course." />
      )}
      {editing && <LessonForm lesson={editing.isNew ? null : editing} courses={[course]} canPublish={canPublish} onSave={save} onClose={() => setEditing(null)} />}
      {confirming && <ConfirmDialog
        title="Archive this curriculum item?"
        description={'“' + confirming.title + '” will no longer be shown in the published course curriculum. Its underlying record and historical references will be retained.'}
        confirmLabel="Archive item"
        onCancel={() => setConfirming(null)}
        onConfirm={archive}
      />}
      <Toast message={toast} onDismiss={() => setToast('')} />
    </div>
  );
}
