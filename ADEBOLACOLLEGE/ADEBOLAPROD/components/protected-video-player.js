'use client';

export default function ProtectedVideoPlayer({ src, viewerLabel = 'Authorized learner', className = '' }) {
  if (!src) return null;
  const watermark = 'ADEBOLA COLLEGE · VIEW ONLY · ' + viewerLabel;

  return (
    <div
      className={('protected-media-shell ' + className).trim()}
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
    >
      <video
        className="protected-video-player"
        src={src}
        controls
        controlsList="nodownload noplaybackrate noremoteplayback"
        disablePictureInPicture
        disableRemotePlayback
        playsInline
        preload="metadata"
        onContextMenu={(event) => event.preventDefault()}
        aria-label="Adebola College view-only learning video"
      >
        Your browser does not support video playback.
      </video>
      <div className="protected-content-watermark protected-video-watermark" aria-hidden="true">
        {watermark}
      </div>
    </div>
  );
}
