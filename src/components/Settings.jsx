
import { useEffect, useState } from 'react';
import {
  UserRound,
  LockKeyhole,
  Bell,
  Palette,
  Database,
  Info,
  ChevronRight,
  Moon,
  Sun,
  Heart,
  Cherry,
  LogOut,
  Check,
} from 'lucide-react';

const PREFERENCES_KEY = 'cherry-settings';

function readPreferences() {
  try {
    return {
      likes: true,
      comments: true,
      reminders: false,
      appearance: 'light',
      ...JSON.parse(localStorage.getItem(PREFERENCES_KEY) || '{}'),
    };
  } catch {
    return {
      likes: true,
      comments: true,
      reminders: false,
      appearance: 'light',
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
  accent = 'cherry',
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
}) {
  const [preferences, setPreferences] = useState(readPreferences);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFERENCES_KEY,
        JSON.stringify(preferences)
      );
    } catch {
      // Preferences remain available for this session.
    }

    onAppearanceChange?.(preferences.appearance);
  }, [preferences, onAppearanceChange]);

  function updatePreference(key, value) {
    setPreferences(previous => ({
      ...previous,
      [key]: value,
    }));
  }

  function updatePrivacy(value) {
    const updated = {
      ...profile,
      isPrivate: value,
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

  function handleLogout() {
    if (typeof onLogout === 'function') {
      onLogout();
      return;
    }

    alert('Logout is not connected yet. Please check App.jsx.');
  }

  return (
    <div className="cherry-settings-page">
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
          description="Choose your CHERRY atmosphere."
        >
          <div className="cherry-appearance-options">
            <button
              className={preferences.appearance === 'light' ? 'selected' : ''}
              onClick={() => updatePreference('appearance', 'light')}
              aria-label="Aqua Glow light appearance"
              title="Aqua Glow"
            >
              <Sun size={17} />
            </button>

            <button
              className={preferences.appearance === 'dark' ? 'selected' : ''}
              onClick={() => updatePreference('appearance', 'dark')}
              aria-label="Cherry Glow dark appearance"
              title="Cherry Glow"
            >
              <Moon size={17} />
            </button>
          </div>
        </SettingsRow>

        <div className="cherry-theme-preview">
          {preferences.appearance === 'dark' ? (
            <>
              <span className="cherry-theme-preview-icon cherry-glow-icon">
                <Cherry size={21} />
              </span>
              <div>
                <strong>Cherry Glow</strong>
                <small>Deep charcoal with a soft cherry-red glow.</small>
              </div>
              <Check size={17} />
            </>
          ) : (
            <>
              <span className="cherry-theme-preview-icon aqua-glow-icon">
                <Sun size={21} />
              </span>
              <div>
                <strong>Aqua Glow</strong>
                <small>Warm ivory with a fresh aquatic glow.</small>
              </div>
              <Check size={17} />
            </>
          )}
        </div>

        <p className="cherry-settings-note">
          Your selected theme is saved on this device.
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
          <span className="cherry-settings-version">v1.0</span>
        </SettingsRow>
      </section>

      {/* LOGOUT */}
      <section className="cherry-logout-section">
        <div className="cherry-settings-section-heading">
          <span>SESSION</span>
        </div>

        <button
          type="button"
          className="cherry-logout-button"
          onClick={handleLogout}
        >
          <span className="cherry-logout-icon">
            <LogOut size={19} />
          </span>

          <span>
            <strong>Log Out</strong>
            <small>Leave CHERRY on this device.</small>
          </span>

          <ChevronRight size={19} />
        </button>

        <p className="cherry-settings-note">
          Logging out will not delete your memories, notes,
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
