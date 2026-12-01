'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '../../../utils/supabase/client';
import courseVideo from '../../../utils/course-video.cjs';
import { deleteCourseVideoAction, saveCourseVideoAction } from '../(protected)/catalogue-actions';

const { MAX_COURSE_VIDEO_BYTES, buildCourseVideoPath, validateCourseVideo } = courseVideo;

export default function CourseVideoManager({ course, onSaved, onClose }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [currentUrl, setCurrentUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const objectUrl = useRef('');

  useEffect(() => {
    let active = true;
    async function loadCurrentVideo() {
      if (!course.video_path) return;
      const { data, error: signedError } = await createClient().storage
        .from('course-videos').createSignedUrl(course.video_path, 300);
      if (active && !signedError && data?.signedUrl) setCurrentUrl(data.signedUrl);
      if (active && signedError) setError('The current course video could not be previewed: ' + signedError.message);
    }
    loadCurrentVideo();
    return () => {
      active = false;
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    };
  }, [course.video_path]);

  async function chooseFile(event) {
    const next = event.target.files?.[0] || null;
    event.target.value = '';
    setError('');
    setMessage('');
    if (!next) return;
    let signature;
    try {
      signature = new Uint8Array(await next.slice(0, 12).arrayBuffer());
    } catch {
      setError('The selected video could not be read.');
      return;
    }
    const validation = validateCourseVideo({
      fileName: next.name,
      mimeType: next.type || 'video/mp4',
      size: next.size,
      signature,
    });
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(next);
    setPreviewUrl(objectUrl.current);
    setFile(next);
  }

  async function upload() {
    if (!file) return;
    setBusy(true);
    setError('');
    setMessage('');
    setProgress(0);
    let uploadedPath = '';
    let uploadConfirmed = false;
    try {
      const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_').slice(-150);
      const uniqueName = crypto.randomUUID() + '-' + safeName;
      const path = buildCourseVideoPath(course.id, uniqueName);
      uploadedPath = path;
      const supabase = createClient();

      await new Promise(async (resolve, reject) => {
        try {
          const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) throw sessionError;
          const token = sessionData.session?.access_token;
          if (!token) throw new Error('Your Admin session has expired. Sign in again.');
          const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
          const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
          const xhr = new XMLHttpRequest();
          xhr.open('POST', url.replace(/\/$/, '') + '/storage/v1/object/course-videos/' + path.split('/').map(encodeURIComponent).join('/'));
          xhr.setRequestHeader('Authorization', 'Bearer ' + token);
          xhr.setRequestHeader('apikey', key);
          xhr.setRequestHeader('x-upsert', 'false');
          xhr.setRequestHeader('Content-Type', 'video/mp4');
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              uploadConfirmed = true;
              resolve();
            }
            else {
              let detail = 'Storage returned HTTP ' + xhr.status + '.';
              try {
                const response = JSON.parse(xhr.responseText);
                if (response.message) detail = response.message;
              } catch {}
              reject(new Error(detail));
            }
          };
          xhr.onerror = () => reject(new Error('The video upload could not reach Supabase Storage. No response was received, so the app could not confirm whether the object was stored. Check the Storage bucket before retrying.'));
          xhr.send(file);
        } catch (uploadError) {
          reject(uploadError);
        }
      });
      const saved = await saveCourseVideoAction(course.id, path, file.name);
      if (!saved.ok) throw new Error(saved.error);
      uploadedPath = '';
      setMessage(saved.warning || 'Course video uploaded and saved.');
      setFile(null);
      setPreviewUrl('');
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = '';
      await onSaved?.();
      onClose?.();
    } catch (uploadError) {
      if (uploadedPath && uploadConfirmed) {
        const { error: removeError } = await createClient().storage.from('course-videos').remove([uploadedPath]);
        if (removeError) setError((uploadError instanceof Error ? uploadError.message : 'Upload failed.') + ' Cleanup failed: ' + removeError.message);
        else setError(uploadError instanceof Error ? uploadError.message : 'Unable to upload the course video.');
      } else {
        setError(uploadError instanceof Error ? uploadError.message : 'Unable to upload the course video.');
      }
    } finally {
      setBusy(false);
      setProgress(0);
    }
  }

  async function removeVideo() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await deleteCourseVideoAction(course.id);
      if (!result.ok) throw new Error(result.error);
      setCurrentUrl('');
      setFile(null);
      setPreviewUrl('');
      setMessage(result.warning || 'Course video removed.');
      await onSaved?.();
      onClose?.();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Unable to remove the course video.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-panel course-video-manager">
      <div className="panel-heading">
        <div><h2>Course video</h2><p>One private MP4 video for this course. Maximum file size: 50 MB. Learners need active course access.</p></div>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      {message && <p className="admin-info-callout" role="status">{message}</p>}
      {previewUrl ? (
        <video className="material-video-preview" controls preload="metadata" src={previewUrl}>Your browser does not support video playback.</video>
      ) : currentUrl ? (
        <video className="material-video-preview" controls preload="metadata" src={currentUrl}>Your browser does not support video playback.</video>
      ) : (
        <p className="admin-form-note">No video is attached to this course yet.</p>
      )}
      <div className="admin-form">
        <label>Choose an MP4 video (up to 50 MB)
          <input type="file" accept="video/mp4,.mp4" onChange={chooseFile} disabled={busy} />
        </label>
        {file && <p className="field-hint">Selected: {file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB / {(MAX_COURSE_VIDEO_BYTES / (1024 * 1024)).toFixed(0)} MB</p>}
        {busy && <div className="upload-progress-status" role="status"><progress className="upload-progress" max="100" value={progress} /><span>{progress}% uploaded</span></div>}
        <div className="dialog-actions">
          <button type="button" className="admin-button button-secondary" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className="admin-button button-primary" onClick={upload} disabled={busy || !file}>{busy ? 'Uploading…' : 'Upload course video'}</button>
          {course.video_path && <button type="button" className="admin-button button-danger" onClick={removeVideo} disabled={busy}>Remove video</button>}
        </div>
      </div>
    </section>
  );
}
