
import { useEffect, useState } from 'react';

import {
  UserRound,
  LockKeyhole,
  Bell,
  Palette,
  Database,
  Info,
  ChevronRight,
  Heart,
  Cherry,
  LogOut,
  Lock,
  Download,
  Upload,
  LoaderCircle
} from 'lucide-react';

import { createEncryptedBackup } from '../services/backupService';
import { restoreEncryptedBackup } from '../services/restoreService';

const PREFERENCES_KEY = 'cherry-settings';

function readPreferences() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(PREFERENCES_KEY) || '{}'
    );

    return {
      likes: true,
      comments: true,
      reminders: false,
      ...saved,
      theme: 'cherry'
    };
  } catch {
    return {
      likes: true,
      comments: true,
      reminders: false,
      theme: 'cherry'
    };
  }
}

function Toggle({ checked, onChange, label }) {
  return (
    <label className="cherry-settings-toggle">
      <input
        type="checkbox"
        checked={checked}
        aria-label={label}
        onChange={event => onChange(event.target.checked)}
      />
      <span />
    </label>
  );
}

function SettingsRow({
  icon: Icon,
  title,
  description,
  children,
  accent = 'cherry'
}) {
  return (
    <div className="cherry-settings-row">
      <span className={`cherry-settings-icon ${accent}`}>
        <Icon size={19} />
      </span>

      <div className="cherry-settings-row-copy">
        <strong>{title}</strong>
        <small>{description}</small>
      </div>

      {children}
    </div>
  );
}

export default function Settings({
  ownerId,
  profile,
  onProfileChange,
  onEditProfile,
  memories = [],
  notes = [],
  collections = [],
  onAppearanceChange,
  onLogout,
  onLock
}) {
  const [preferences, setPreferences] = useState(readPreferences);

  const [recoveryKey, setRecoveryKey] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);

  const [backupFile, setBackupFile] = useState(null);
  const [destinationPin, setDestinationPin] = useState('');
  const [restoreBusy, setRestoreBusy] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFERENCES_KEY,
        JSON.stringify(preferences)
      );
    } catch {
      // Preferences remain available for this session.
    }

    document.documentElement.dataset.theme = preferences.theme;

    onAppearanceChange?.(preferences.theme);
  }, [preferences, onAppearanceChange]);

  function updatePreference(key, value) {
    setPreferences(previous => ({
      ...previous,
      [key]: value
    }));
  }

  async function updatePrivacy(value) {
    const updated = {
      ...profile,
      isPrivate: value
    };

    if (typeof onProfileChange !== 'function') {
      alert('Profile saving is not available right now.');
      return;
    }

    await onProfileChange(updated);
  }

  async function handleBackupDownload() {
    if (!ownerId) {
      alert('Your CHERRY account is unavailable.');
      return;
    }

    if (!recoveryKey.trim()) {
      alert('Please enter your CHERRY recovery key.');
      return;
    }

    if (backupBusy || restoreBusy) return;

    setBackupBusy(true);

    try {
      const backup = await createEncryptedBackup(
        ownerId,
        recoveryKey
      );

      if (!backup?.verified || !backup.blob) {
        throw new Error(
          'Backup verification was unsuccessful.'
        );
      }

      const url = URL.createObjectURL(backup.blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = backup.filename;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      alert(
        `Encrypted CHERRY backup downloaded successfully.\n\nFile size: ${(backup.size / (1024 * 1024)).toFixed(2)} MB`
      );

      setRecoveryKey('');
    } catch (error) {
      console.error('CHERRY backup failed:', error);

      alert(
        error.message ||
        'Could not create your encrypted backup.'
      );
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleBackupRestore() {
    if (!ownerId) {
      alert('Your CHERRY account is unavailable.');
      return;
    }

    if (!backupFile) {
      alert('Please select your CHERRY backup file.');
      return;
    }

    if (!recoveryKey.trim()) {
      alert('Please enter the original backup recovery key.');
      return;
    }

    if (!/^\d{4}$/.test(destinationPin)) {
      alert('Please enter the new device 4-digit PIN.');
      return;
    }

    if (backupBusy || restoreBusy) return;

    const confirmed = window.confirm(
      'Restore this encrypted CHERRY backup?\n\n' +
      'This operation requires an empty destination database. ' +
      'It does not merge data with an existing collection.\n\n' +
      'Continue only if this is your new, empty browser profile.'
    );

    if (!confirmed) return;

    setRestoreBusy(true);

    try {
      const result = await restoreEncryptedBackup(
        backupFile,
        recoveryKey,
        destinationPin,
        ownerId
      );

      if (
        !result?.success ||
        !result.masterKeyActivated ||
        !result.destinationPinPreserved
      ) {
        throw new Error(
          'Restore did not complete successfully.'
        );
      }

      const countsText = Object.entries(result.counts || {})
        .map(([name, count]) => `${name}: ${count}`)
        .join('\n');

      alert(
        'CHERRY backup restored successfully!\n\n' +
        'Your data and encryption key have been restored.\n\n' +
        countsText +
        '\n\nCHERRY will now reload. Unlock it using your new device PIN.'
      );

      setRecoveryKey('');
      setDestinationPin('');
      setBackupFile(null);

      window.location.reload();
    } catch (error) {
      console.error('CHERRY restore failed:', error);

      alert(
        error.message ||
        'Could not restore your encrypted CHERRY backup.'
      );
    } finally {
      setRestoreBusy(false);
    }
  }

  function handleLock() {
    if (typeof onLock === 'function') {
      onLock();
      return;
    }

    alert('Lock is not connected yet.');
  }

  function handleLogout() {
    if (typeof onLogout === 'function') {
      onLogout();
      return;
    }

    alert('Full logout is not connected yet.');
  }

  return (
    <div className="cherry-settings-page">

      <div className="cherry-settings-intro">
        <span className="cherry-settings-eyebrow">
          YOUR SPACE, YOUR WAY
        </span>

        <h2>Settings</h2>

        <p>Manage your profile, privacy, notifications, and saved collection.</p>
        <div className="cherry-settings-overview" aria-label="Your CHERRY collection">
          <div>
            <strong>{memories.length}</strong>
            <span>Memories</span>
          </div>
          <div>
            <strong>{notes.length}</strong>
            <span>Notes</span>
          </div>
          <div>
            <strong>{collections.length}</strong>
            <span>Chapters</span>
          </div>
        </div>
      </div>

      <section className="cherry-settings-section cherry-settings-account-section">
        <div className="cherry-settings-section-heading">
          <span>ACCOUNT</span>
        </div>

        <SettingsRow
          icon={UserRound}
          title="Personal profile"
          description="Your name, username, photo and bio."
        >
          <button
            className="cherry-settings-link"
            onClick={onEditProfile}
          >
            Edit <ChevronRight size={17} />
          </button>
        </SettingsRow>

        <SettingsRow
          icon={LockKeyhole}
          title="Private profile"
          description="Keep your profile marked as private."
          accent="teal"
        >
          <Toggle
            checked={Boolean(profile?.isPrivate)}
            onChange={updatePrivacy}
            label="Keep my profile private"
          />
        </SettingsRow>
      </section>

      <section className="cherry-settings-section cherry-settings-notifications-section">
        <div className="cherry-settings-section-heading">
          <span>NOTIFICATIONS</span>
        </div>

        <SettingsRow
          icon={Heart}
          title="Likes"
          description="Preference for likes notifications."
        >
          <Toggle
            checked={preferences.likes}
            onChange={value => updatePreference('likes', value)}
            label="Likes notification preference"
          />
        </SettingsRow>

        <SettingsRow
          icon={Bell}
          title="Comments"
          description="Preference for comment notifications."
          accent="teal"
        >
          <Toggle
            checked={preferences.comments}
            onChange={value => updatePreference('comments', value)}
            label="Comments notification preference"
          />
        </SettingsRow>

        <SettingsRow
          icon={Bell}
          title="Memory reminders"
          description="Preference for personal memory reminders."
          accent="aquatic"
        >
          <Toggle
            checked={preferences.reminders}
            onChange={value => updatePreference('reminders', value)}
            label="Memory reminders preference"
          />
        </SettingsRow>

        <p className="cherry-settings-note">
          These are saved notification preferences. Actual push
          notifications are not enabled in this local version.
        </p>
      </section>

      <section className="cherry-settings-section cherry-settings-appearance-section">
        <div className="cherry-settings-section-heading">
          <span>APPEARANCE</span>
        </div>

        <SettingsRow
          icon={Palette}
          title="App appearance"
          description="Cream paper and botanical sage."
        >
          <span className="cherry-settings-version">Cherry</span>
        </SettingsRow>

        <p className="cherry-settings-note">
          CHERRY uses the same calm palette across every screen.
        </p>
      </section>

      <section className="cherry-settings-section cherry-settings-data-section">
        <div className="cherry-settings-section-heading">
          <span>DATA & STORAGE</span>
        </div>

        <div className="cherry-settings-data-grid">
          <div>
            <span className="cherry-settings-stat-icon"><Database size={17} /></span>
            <strong>{memories.length}</strong>
            <span>Memories</span>
          </div>

          <div>
            <span className="cherry-settings-stat-icon"><Database size={17} /></span>
            <strong>{notes.length}</strong>
            <span>Notes</span>
          </div>

          <div>
            <span className="cherry-settings-stat-icon"><Database size={17} /></span>
            <strong>{collections.length}</strong>
            <span>Chapters</span>
          </div>
        </div>

        <div className="cherry-settings-storage-grid">
          <div className="cherry-settings-storage-card">
            <span className="cherry-settings-storage-icon"><Download size={18} /></span>
            <h3>Encrypted backup</h3>
            <p>Create a protected copy of your CHERRY collection for another device.</p>

            <label htmlFor="cherry-backup-recovery-key">CHERRY recovery key</label>
            <input
              id="cherry-backup-recovery-key"
              type="password"
              value={recoveryKey}
              onChange={event => setRecoveryKey(event.target.value)}
              placeholder="Enter your recovery key"
              autoComplete="off"
              spellCheck={false}
              disabled={backupBusy || restoreBusy}
            />

            <button
              type="button"
              className="cherry-settings-action cherry-settings-action-primary"
              onClick={handleBackupDownload}
              disabled={backupBusy || restoreBusy}
            >
              {backupBusy ? <LoaderCircle size={17} className="editor-spinner" /> : <Download size={17} />}
              {backupBusy ? 'Creating backup...' : 'Download backup'}
            </button>
            <small>Keep the recovery key separate from the backup file.</small>
          </div>

          <div className="cherry-settings-storage-card">
            <span className="cherry-settings-storage-icon restore"><Upload size={18} /></span>
            <h3>Restore a backup</h3>
            <p>Restore your collection on a new, empty device profile.</p>

            <label htmlFor="cherry-restore-file">CHERRY backup file</label>
            <input
              id="cherry-restore-file"
              type="file"
              accept=".cherry,application/octet-stream"
              onChange={event => setBackupFile(event.target.files?.[0] || null)}
              disabled={restoreBusy || backupBusy}
            />

            {backupFile && (
              <p className="cherry-settings-selected-file">Selected: {backupFile.name}</p>
            )}

            <label htmlFor="cherry-restore-pin">New device 4-digit PIN</label>
            <input
              id="cherry-restore-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={destinationPin}
              onChange={event =>
                setDestinationPin(event.target.value.replace(/\D/g, '').slice(0, 4))
              }
              placeholder="Enter your new device PIN"
              autoComplete="off"
              disabled={restoreBusy || backupBusy}
            />

            <button
              type="button"
              className="cherry-settings-action cherry-settings-action-secondary"
              onClick={handleBackupRestore}
              disabled={restoreBusy || backupBusy}
            >
              {restoreBusy ? <LoaderCircle size={17} className="editor-spinner" /> : <Upload size={17} />}
              {restoreBusy ? 'Restoring backup...' : 'Restore backup'}
            </button>
            <small>Restore requires an empty destination. It won’t merge with existing data.</small>
          </div>
        </div>
      </section>

      <section className="cherry-settings-section cherry-settings-about-section">
        <div className="cherry-settings-section-heading">
          <span>ABOUT</span>
        </div>

        <SettingsRow
          icon={Info}
          title="About CHERRY"
          description="A personal space for the things that matter."
          accent="teal"
        >
          <span className="cherry-settings-version">
            v1.0
          </span>
        </SettingsRow>
      </section>

      <section className="cherry-logout-section">
        <div className="cherry-settings-section-heading">
          <span>SESSION</span>
        </div>

        <button
          type="button"
          className="cherry-logout-button"
          onClick={handleLock}
        >
          <span className="cherry-logout-icon">
            <Lock size={19} />
          </span>

          <span>
            <strong>Lock CHERRY</strong>
            <small>Return to your PIN unlock screen.</small>
          </span>

          <ChevronRight size={19} />
        </button>

        <button
          type="button"
          className="cherry-logout-button cherry-logout-danger"
          onClick={handleLogout}
        >
          <span className="cherry-logout-icon">
            <LogOut size={19} />
          </span>

          <span>
            <strong>Full Logout</strong>
            <small>End your account session on this device.</small>
          </span>

          <ChevronRight size={19} />
        </button>

        <p className="cherry-settings-note">
          Neither action deletes your saved memories, notes,
          collections, photos or profile.
        </p>
      </section>

      <div className="cherry-settings-footer">
        <Cherry size={22} />
        <strong>CHERRY</strong>
        <span>A PERSONAL COLLECTION OF LIFE.</span>
      </div>

    </div>
  );
}
