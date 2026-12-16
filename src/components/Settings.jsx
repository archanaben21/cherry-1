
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
  Check,
  Lock,
  Waves
} from 'lucide-react';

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
      theme: saved.theme === 'aqua' ? 'aqua' : 'cherry'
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

function Toggle({ checked, onChange }) {
  return (
    <label className="cherry-settings-toggle">
      <input
        type="checkbox"
        checked={checked}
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
  profile,
  setProfile,
  onEditProfile,
  memories = [],
  notes = [],
  collections = [],
  onAppearanceChange,
  onLogout,
  onLock
}) {
  const [preferences, setPreferences] = useState(readPreferences);

  // Save preferences and apply the selected theme.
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

  function updatePrivacy(value) {
    const updated = {
      ...profile,
      isPrivate: value
    };

    setProfile(updated);

    try {
      localStorage.setItem(
        'cherry-profile',
        JSON.stringify(updated)
      );
    } catch {
      // Profile state remains updated for this session.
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

      {/* PAGE INTRO */}

      <div className="cherry-settings-intro">
        <span className="cherry-settings-eyebrow">
          YOUR PERSONAL SPACE
        </span>

        <h2>Settings</h2>

        <p>Make CHERRY feel like your own.</p>
      </div>

      {/* ACCOUNT */}

      <section className="cherry-settings-section">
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
          />
        </SettingsRow>
      </section>

      {/* NOTIFICATIONS */}

      <section className="cherry-settings-section">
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
          />
        </SettingsRow>

        <p className="cherry-settings-note">
          These are saved notification preferences. Actual push
          notifications are not enabled in this local version.
        </p>
      </section>

      {/* APPEARANCE */}

      <section className="cherry-settings-section">

        <div className="cherry-settings-section-heading">
          <span>APPEARANCE</span>
        </div>

        <SettingsRow
          icon={Palette}
          title="App appearance"
          description="Choose between Cherry and Aqua."
        >
          <span className="cherry-settings-version">
            {preferences.theme === 'cherry' ? 'Cherry' : 'Aqua'}
          </span>
        </SettingsRow>

        {/* THEME SELECTION */}

        <div className="cherry-theme-switcher">

          <button
            type="button"
            className={`cherry-theme-option cherry-option-pink ${
              preferences.theme === 'cherry' ? 'selected' : ''
            }`}
            onClick={() => updatePreference('theme', 'cherry')}
            aria-pressed={preferences.theme === 'cherry'}
          >
            <span className="cherry-theme-option-icon">
              <Cherry size={21} />
            </span>

            <span className="cherry-theme-option-copy">
              <strong>Cherry</strong>
              <small>Warm, soft and elegant</small>
            </span>

            {preferences.theme === 'cherry' && (
              <Check size={19} />
            )}
          </button>

          <button
            type="button"
            className={`cherry-theme-option cherry-option-aqua ${
              preferences.theme === 'aqua' ? 'selected' : ''
            }`}
            onClick={() => updatePreference('theme', 'aqua')}
            aria-pressed={preferences.theme === 'aqua'}
          >
            <span className="cherry-theme-option-icon">
              <Waves size={21} />
            </span>

            <span className="cherry-theme-option-copy">
              <strong>Aqua</strong>
              <small>Fresh, peaceful and calming</small>
            </span>

            {preferences.theme === 'aqua' && (
              <Check size={19} />
            )}
          </button>

        </div>

        <p className="cherry-settings-note">
          Your selected theme is automatically saved on this device.
        </p>

      </section>

      {/* DATA AND STORAGE */}

      <section className="cherry-settings-section">
        <div className="cherry-settings-section-heading">
          <span>DATA & STORAGE</span>
        </div>

        <div className="cherry-settings-data-grid">

          <div>
            <Database size={19} />
            <strong>{memories.length}</strong>
            <span>Memories</span>
          </div>

          <div>
            <Database size={19} />
            <strong>{notes.length}</strong>
            <span>Notes</span>
          </div>

          <div>
            <Database size={19} />
            <strong>{collections.length}</strong>
            <span>Collections</span>
          </div>

        </div>

        <p className="cherry-settings-note">
          Your collection is stored locally on this device.
          This overview does not include a backup or cloud sync.
        </p>
      </section>

      {/* ABOUT */}

      <section className="cherry-settings-section">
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

      {/* SESSION */}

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
          className="cherry-logout-button"
          onClick={handleLogout}
          style={{ marginTop: '12px' }}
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

      {/* FOOTER */}

      <div className="cherry-settings-footer">
        <Cherry size={22} />
        <strong>CHERRY</strong>
        <span>A PERSONAL COLLECTION OF LIFE.</span>
      </div>

    </div>
  );
}
