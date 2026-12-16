
import {
  ArrowLeft,
  Heart,
  Share2,
  Images,
  ChevronRight
} from 'lucide-react';

export default function PhotoActionsPage({
  preview,
  busy = false,
  onBack,
  onFavourite,
  onSocial,
  onProfile
}) {
  return (
    <main className="cherry-photo-actions-page">

      <header className="cherry-photo-actions-header">
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          aria-label="Back to camera"
        >
          <ArrowLeft size={21} />
        </button>

        <div>
          <span>CHERRY PHOTO</span>
          <h1>Your captured moment</h1>
        </div>
      </header>

      <section className="cherry-photo-actions-content">

        <div className="cherry-photo-actions-intro">
          <span>YOUR LITTLE MOMENT</span>
          <h2>Where would you like to keep it?</h2>
          <p>Choose what you would like to do with your photo.</p>
        </div>

        {preview && (
          <div className="cherry-photo-actions-preview">
            <img src={preview} alt="Your captured photograph" />
          </div>
        )}

        <div className="cherry-photo-actions-list">

          <button
            type="button"
            onClick={onFavourite}
            disabled={busy}
            className="cherry-photo-action-card"
          >
            <span className="cherry-photo-action-icon favourite">
              <Heart size={23} />
            </span>

            <span className="cherry-photo-action-copy">
              <strong>Add to Favourites</strong>
              <small>Keep your photo in your personal photo library.</small>
            </span>

            <ChevronRight size={20} />
          </button>

          <button
            type="button"
            onClick={onSocial}
            disabled={busy}
            className="cherry-photo-action-card"
          >
            <span className="cherry-photo-action-icon social">
              <Share2 size={23} />
            </span>

            <span className="cherry-photo-action-copy">
              <strong>Create a Social Post</strong>
              <small>Share your moment in your Friends feed.</small>
            </span>

            <ChevronRight size={20} />
          </button>

          <button
            type="button"
            onClick={onProfile}
            disabled={busy}
            className="cherry-photo-action-card"
          >
            <span className="cherry-photo-action-icon profile">
              <Images size={23} />
            </span>

            <span className="cherry-photo-action-copy">
              <strong>Add to Profile Posts</strong>
              <small>Keep this photo in your private profile posts.</small>
            </span>

            <ChevronRight size={20} />
          </button>

        </div>

        {busy && (
          <p className="cherry-photo-actions-saving">
            Saving your photo...
          </p>
        )}

        <button
          type="button"
          className="cherry-photo-actions-back"
          onClick={onBack}
          disabled={busy}
        >
          Back to Camera
        </button>

      </section>
    </main>
  );
}
