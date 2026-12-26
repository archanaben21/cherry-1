
import { useState } from 'react';
import {
  UserRound,
  Upload,
  Save,
  X,
  ArrowLeft,
  LoaderCircle
} from 'lucide-react';
import { prepareSocialPhoto } from '../services/socialPhotoService';

export default function ProfileEdit({ profile, onSave, onCancel }) {
  const [draft, setDraft] = useState({ ...profile });
  const [photoPreparing, setPhotoPreparing] = useState(false);

  function updateField(field, value) {
    setDraft(previous => ({
      ...previous,
      [field]: value
    }));
  }

  async function handlePhoto(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];

    if (!file) return;

    setPhotoPreparing(true);
    try {
      const photo = await prepareSocialPhoto(file);
      updateField('photo', photo);
    } catch (error) {
      alert(error.message || 'Could not prepare that photo. Please try another image.');
    } finally {
      setPhotoPreparing(false);
      input.value = '';
    }
  }

  function save() {
    if (photoPreparing) return;

    if (!draft.displayName.trim()) {
      alert('Please enter your display name.');
      return;
    }

    onSave({
      ...draft,
      displayName: draft.displayName.trim(),
      username: draft.username.trim().replace(/^@/, '')
    });
  }

  return (
    <div className="cherry-profile-edit">
      <div className="cherry-edit-heading">
        <button onClick={onCancel} className="cherry-edit-back">
          <ArrowLeft size={18} />
          Back to profile
        </button>

        <span className="cherry-edit-eyebrow">
          PERSONAL DETAILS
        </span>

        <h2>Edit your profile</h2>

        <p>Make your little corner of CHERRY feel like you.</p>
      </div>

      <div className="cherry-edit-card">
        <div className="cherry-edit-photo-section">
          <div className="cherry-edit-avatar">
            {draft.photo ? (
              <img src={draft.photo} alt="Profile preview" />
            ) : (
              <UserRound size={35} />
            )}
          </div>

          <label className="cherry-edit-upload">
            {photoPreparing
              ? <LoaderCircle size={16} className="editor-spinner" />
              : <Upload size={16} />}
            {photoPreparing ? 'Preparing photo...' : 'Change profile picture'}

            <input
              type="file"
              accept="image/*"
              onChange={handlePhoto}
            />
          </label>

          <small>Photos are optimized automatically, including large iPhone photos.</small>
        </div>

        <div className="cherry-edit-divider" />

        <label htmlFor="cherry-name">Display name</label>
        <input
          id="cherry-name"
          value={draft.displayName || ''}
          maxLength={60}
          placeholder="Your name"
          onChange={e => updateField('displayName', e.target.value)}
        />

        <label htmlFor="cherry-username">Username</label>
        <div className="cherry-username-input">
          <span>@</span>
          <input
            id="cherry-username"
            value={draft.username || ''}
            maxLength={30}
            placeholder="yourusername"
            onChange={e =>
              updateField(
                'username',
                e.target.value.replace(/[^a-zA-Z0-9_.]/g, '')
              )
            }
          />
        </div>

        <label htmlFor="cherry-bio">Bio</label>
        <textarea
          id="cherry-bio"
          rows={4}
          maxLength={240}
          placeholder="A little something about you..."
          value={draft.bio || ''}
          onChange={e => updateField('bio', e.target.value)}
        />

        <div className="cherry-bio-count">
          {(draft.bio || '').length}/240
        </div>

        <div className="cherry-edit-actions">
          <button
            type="button"
            className="cherry-edit-cancel"
            onClick={onCancel}
          >
            <X size={17} />
            Cancel
          </button>

          <button
            type="button"
            className="cherry-edit-save"
            onClick={save}
            disabled={photoPreparing}
          >
            {photoPreparing
              ? <LoaderCircle size={17} className="editor-spinner" />
              : <Save size={17} />}
            {photoPreparing ? 'Preparing photo...' : 'Save Changes'}
          </button>
        </div>
      </div>

      <style>{`
        .cherry-profile-edit {
          width: 100%;
          max-width: 650px;
          margin: 0 auto;
          padding: 10px 0 35px;
          color: #33332f;
        }

        .cherry-edit-heading {
          margin-bottom: 25px;
        }

        .cherry-edit-back {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 0;
          margin-bottom: 25px;
          border: 0;
          background: transparent;
          color: #963d50;
          cursor: pointer;
          font-size: 13px;
        }

        .cherry-edit-eyebrow {
          color: #397d76;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.5px;
        }

        .cherry-edit-heading h2 {
          margin: 8px 0;
          font-family: Georgia, serif;
          font-size: 28px;
        }

        .cherry-edit-heading p {
          color: #898078;
          font-size: 13px;
        }

        .cherry-edit-card {
          padding: 28px;
          border: 1px solid #eee5df;
          border-radius: 18px;
          background: #fff;
        }

        .cherry-edit-photo-section {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          padding-bottom: 25px;
        }

        .cherry-edit-avatar {
          width: 105px;
          height: 105px;
          display: grid;
          place-items: center;
          overflow: hidden;
          border-radius: 50%;
          background: #f7e9eb;
          color: #963d50;
        }

        .cherry-edit-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .cherry-edit-upload {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #963d50;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }

        .cherry-edit-upload input {
          display: none;
        }

        .cherry-edit-photo-section small {
          color: #898078;
          font-size: 11px;
        }

        .cherry-edit-divider {
          height: 1px;
          margin-bottom: 23px;
          background: #eee5df;
        }

        .cherry-edit-card > label {
          display: block;
          margin: 18px 0 8px;
          color: #514b45;
          font-size: 12px;
          font-weight: 700;
        }

        .cherry-edit-card > input,
        .cherry-edit-card textarea,
        .cherry-username-input {
          width: 100%;
          box-sizing: border-box;
          border: 1px solid #e8dfd8;
          border-radius: 10px;
          background: #fffdfa;
          color: #33332f;
          font: inherit;
          font-size: 13px;
        }

        .cherry-edit-card > input {
          height: 45px;
          padding: 0 13px;
        }

        .cherry-edit-card textarea {
          padding: 12px;
          resize: vertical;
        }

        .cherry-username-input {
          display: flex;
          align-items: center;
          padding-left: 13px;
          color: #963d50;
        }

        .cherry-username-input input {
          flex: 1;
          min-width: 0;
          height: 43px;
          padding: 0 10px;
          border: 0;
          outline: 0;
          background: transparent;
          color: #33332f;
          font-size: 13px;
        }

        .cherry-edit-card > input:focus,
        .cherry-edit-card textarea:focus,
        .cherry-username-input:focus-within {
          outline: 2px solid #d9b8bf;
          outline-offset: 1px;
        }

        .cherry-bio-count {
          text-align: right;
          color: #898078;
          font-size: 10px;
          margin-top: 5px;
        }

        .cherry-edit-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 25px;
          padding-top: 20px;
          border-top: 1px solid #eee5df;
        }

        .cherry-edit-actions button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 42px;
          padding: 0 17px;
          border-radius: 9px;
          cursor: pointer;
          font-size: 12px;
          font-weight: 600;
        }

        .cherry-edit-cancel {
          border: 1px solid #e8dfd8;
          background: white;
          color: #625b54;
        }

        .cherry-edit-save {
          border: 1px solid #963d50;
          background: #963d50;
          color: white;
        }

        @media (max-width: 500px) {
          .cherry-edit-card {
            padding: 19px;
          }

          .cherry-edit-actions {
            flex-direction: column-reverse;
          }

          .cherry-edit-actions button {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
}
