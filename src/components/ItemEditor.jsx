
import {
  ArrowLeft,
  Save,
  ImagePlus,
  MapPin,
  LoaderCircle
} from 'lucide-react';

export default function ItemEditor({
  type,
  form,
  setForm,
  editing = false,
  onSave,
  onCancel,
  onPhoto,
  onCurrentLocation,
  isSaving = false,
  uploadProgress = null
}) {
  const titles = {
    memory: editing ? 'Edit Memory' : 'New Memory',
    note: form?.availableAt
      ? editing ? 'Edit Future Letter' : 'Write a Future Letter'
      : editing ? 'Edit Note' : 'Write a Note',
    collection: editing ? 'Edit Life Chapter' : 'New Life Chapter'
  };

  const update = (field, value) => {
    setForm(previous => ({
      ...previous,
      [field]: value
    }));
  };

  const progressValue =
    typeof uploadProgress === 'number'
      ? Math.min(100, Math.max(0, uploadProgress))
      : typeof uploadProgress?.percentage === 'number'
        ? Math.min(100, Math.max(0, uploadProgress.percentage))
        : null;

  return (
    <main className={`item-editor-page item-editor-${type}-page`}>
      <header className="item-editor-header">
        <button
          type="button"
          className="item-editor-back"
          onClick={onCancel}
          aria-label="Go back"
          disabled={isSaving}
        >
          <ArrowLeft size={21} />
        </button>

        <h2>{titles[type]}</h2>

        <button
          type="button"
          className="item-editor-save"
          onClick={onSave}
          aria-label="Save"
          title="Save"
          disabled={isSaving}
        >
          {isSaving ? (
            <LoaderCircle size={21} className="editor-spinner" />
          ) : (
            <Save size={21} />
          )}
        </button>
      </header>

      <section className="item-editor-content">
        {type === 'memory' && (
          <div className="memory-editor-layout">
            <div className="memory-editor-intro">
              <span>{editing ? 'A MOMENT TO KEEP' : 'A NEW MEMORY'}</span>
              <h3>{editing ? 'Edit the details' : 'Give this memory a home'}</h3>
              <p>Keep the photo, story, and place together in your timeline.</p>
            </div>
            <div className="memory-editor-panel">
            <div className="item-editor-photo">
              {form.photo ? (
                <img
                  src={form.photo}
                  alt="Memory preview"
                />
              ) : (
                <div className="item-editor-photo-placeholder">
                  <ImagePlus size={34} />
                  <span>Add a photograph</span>
                </div>
              )}

              <label className="item-editor-photo-button">
                <ImagePlus size={17} />
                {form.photo ? 'Change photo' : 'Choose photo'}

                <input
                  type="file"
                  accept="image/*"
                  disabled={isSaving}
                  onChange={event => {
                    onPhoto(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
              </label>
            </div>

            {isSaving && (
              <div className="photo-upload-status">
                <div className="photo-upload-status-heading">
                  <LoaderCircle
                    size={17}
                    className="editor-spinner"
                  />
                  <span>
                    {progressValue === null
                      ? 'Preparing your photo...'
                      : `Uploading original photo: ${Math.round(progressValue)}%`}
                  </span>
                </div>

                {progressValue !== null && (
                  <div
                    className="photo-upload-progress-track"
                    role="progressbar"
                    aria-label="Photo upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progressValue)}
                  >
                    <div
                      className="photo-upload-progress-fill"
                      style={{ width: `${progressValue}%` }}
                    />
                  </div>
                )}

                <p>
                  Keep CHERRY open until the upload finishes.
                </p>
              </div>
            )}

            <label>Memory title</label>
            <input
              className="form-input"
              placeholder="Give this moment a name..."
              value={form.title || ''}
              disabled={isSaving}
              onChange={event =>
                update('title', event.target.value)
              }
            />

            <label>Date</label>
            <input
              className="form-input"
              type="date"
              value={form.date || ''}
              disabled={isSaving}
              onChange={event =>
                update('date', event.target.value)
              }
            />

            <label>Your story</label>
            <textarea
              className="form-input"
              rows="5"
              placeholder="What made this moment special?"
              value={form.description || ''}
              disabled={isSaving}
              onChange={event =>
                update('description', event.target.value)
              }
            />

            <label>Place</label>
            <input
              className="form-input"
              placeholder="Where did it happen?"
              value={form.location || ''}
              disabled={isSaving}
              onChange={event =>
                update('location', event.target.value)
              }
            />

            <div className="item-editor-location-heading">
              <label>Map coordinates (optional)</label>

              <button
                type="button"
                onClick={onCurrentLocation}
                disabled={isSaving}
              >
                <MapPin size={15} />
                Current location
              </button>
            </div>

            <div className="coordinate-fields">
              <input
                className="form-input"
                type="number"
                step="any"
                placeholder="Latitude"
                value={form.latitude ?? ''}
                disabled={isSaving}
                onChange={event =>
                  update('latitude', event.target.value)
                }
              />

              <input
                className="form-input"
                type="number"
                step="any"
                placeholder="Longitude"
                value={form.longitude ?? ''}
                disabled={isSaving}
                onChange={event =>
                  update('longitude', event.target.value)
                }
              />
            </div>
            </div>
          </div>
        )}

        {type === 'note' && (
          <>
            <label>Note title</label>
            <input
              className="form-input item-editor-note-title"
              placeholder="Give your note a title..."
              value={form.title || ''}
              onChange={event =>
                update('title', event.target.value)
              }
            />

            <label htmlFor="note-category">Note type</label>
            <select
              id="note-category"
              className="form-input"
              value={form.category || 'Thoughts'}
              onChange={event => update('category', event.target.value)}
            >
              <option value="Thoughts">Thoughts</option>
              <option value="Ideas">Ideas</option>
              <option value="Diary">Diary</option>
            </select>

            <label>Your thoughts</label>
            <textarea
              className="form-input item-editor-note-body"
              placeholder="Start writing..."
              value={form.content || ''}
              onChange={event =>
                update('content', event.target.value)
              }
            />

            <label htmlFor="note-available-at">Open this letter on (optional)</label>
            <input
              id="note-available-at"
              className="form-input"
              type="date"
              min={new Date().toISOString().slice(0, 10)}
              value={form.availableAt || ''}
              onChange={event => update('availableAt', event.target.value)}
            />
            <p className="item-editor-hint">
              Choose a future date to keep this note sealed until then.
            </p>
          </>
        )}

        {type === 'collection' && (
          <>
            <label>Chapter name</label>
            <input
              className="form-input"
              placeholder="e.g. My university years"
              value={form.name || ''}
              onChange={event =>
                update('name', event.target.value)
              }
            />

            <label>Chapter description</label>
            <textarea
              className="form-input"
              rows="5"
              placeholder="What brings these memories together?"
              value={form.description || ''}
              onChange={event =>
                update('description', event.target.value)
              }
            />
          </>
        )}
      </section>
    </main>
  );
}
