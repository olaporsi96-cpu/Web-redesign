'use client';

import ReadOnlyPdfViewer from './read-only-pdf-viewer';
import ProtectedVideoPlayer from './protected-video-player';

export default function CourseMaterialViewer({ materials, emptyMessage, viewerLabel = 'Authorized learner' }) {
  if (!materials.length) {
    return (
      <div className="lesson-viewer-placeholder">
        <h2>Materials unavailable</h2>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="course-material-viewer" onContextMenu={(event) => event.preventDefault()}>
      {materials.map((material) => {
        const source = '/api/course-content/material/' + encodeURIComponent(material.id);
        return (
          <article className="course-material-viewer-item" key={material.id}>
            <h2>{material.file_name}</h2>
            {material.mime_type === 'application/pdf' ? (
              <ReadOnlyPdfViewer title={material.file_name} src={source} viewerLabel={viewerLabel} />
            ) : (
              <ProtectedVideoPlayer src={source} viewerLabel={viewerLabel} />
            )}
          </article>
        );
      })}
    </div>
  );
}
