'use client';

export default function ReadOnlyPdfViewer({ src, title, viewerLabel = 'Adebola College visitor' }) {
  if (!src) return null;

  return (
    <div
      className="protected-pdf-shell"
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
    >
      <iframe
        className="protected-pdf-frame"
        title={title || 'Adebola College view-only PDF'}
        src={src + '#toolbar=0&navpanes=0&scrollbar=0'}
        loading="lazy"
      />
      <div className="protected-content-watermark protected-pdf-watermark" aria-hidden="true">
        ADEBOLA COLLEGE · VIEW ONLY · {viewerLabel}
      </div>
    </div>
  );
}
