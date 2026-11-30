import ProtectedVideoPlayer from './protected-video-player';

export default function EducationalVideo({ src }) {
  return (
    <section className="section educational-video-section" aria-labelledby="educational-video-title">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow">Learning video</span>
          <h2 id="educational-video-title">A resource for curious learners</h2>
        </div>
        {src ? (
          <>
            <ProtectedVideoPlayer src={src} viewerLabel="Public E-Learning visitor" />
            <p className="lesson-protection-note">View-only playback. Please do not copy or redistribute College materials.</p>
          </>
        ) : (
          <div className="educational-video-placeholder" role="status">
            <span className="educational-video-placeholder-icon" aria-hidden="true">▶</span>
            <div><h3>Educational video coming soon</h3><p>This is a temporary placeholder. A College-approved educational video will appear here when supplied and published.</p></div>
          </div>
        )}
      </div>
    </section>
  );
}
