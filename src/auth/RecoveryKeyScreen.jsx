import { useState } from 'react';
import { ShieldCheck, Copy, Check } from 'lucide-react';

export default function RecoveryKeyScreen({
  recoveryKey,
  onContinue,
  loading = false
}) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setCopied(true);
    } catch {
      setCopied(false);
      window.alert(
        'Copy was unavailable. Select the recovery key and copy it manually.'
      );
    }
  }

  return (
    <main className="cherry-welcome-screen">
      <section className="welcome-card signup-card">
        <div className="welcome-logo">
          <ShieldCheck size={46} color="#397d76" strokeWidth={1.5} />
        </div>

        <h1>Your recovery key</h1>

        <p className="welcome-tagline">
          Keep this key somewhere safe. It can help you recover your
          encrypted CHERRY data if you lose access to your PIN.
        </p>

        <label htmlFor="cherry-recovery-key">
          Your personal recovery key
        </label>

        <input
          id="cherry-recovery-key"
          type="text"
          value={recoveryKey}
          readOnly
          onFocus={event => event.target.select()}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            fontSize: '13px',
            letterSpacing: '1px'
          }}
        />

        <button
          type="button"
          className="secondary-button"
          onClick={handleCopy}
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
          {copied ? 'Copied' : 'Copy recovery key'}
        </button>

        <div style={{ marginTop: '18px', textAlign: 'left' }}>
          <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
            <input
              type="checkbox"
              checked={saved}
              onChange={event => setSaved(event.target.checked)}
            />
            <span>
              I have saved my recovery key somewhere safe outside CHERRY.
            </span>
          </label>
        </div>

        <p className="auth-message">
          Anyone who has this key may be able to access your encrypted data.
          Do not share it.
        </p>

        <button
          type="button"
          className="primary-button"
          disabled={!saved || loading}
          onClick={onContinue}
        >
          {loading ? 'Please wait...' : 'Continue to CHERRY'}
        </button>
      </section>
    </main>
  );
}