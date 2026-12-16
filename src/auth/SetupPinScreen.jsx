
import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';

export default function SetupPinScreen({
  onComplete,
  onBack,
  loading = false
}) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!/^\d{4}$/.test(pin)) {
      setError('Your PIN must contain exactly 4 digits.');
      return;
    }

    if (pin !== confirmPin) {
      setError('Your PINs do not match.');
      return;
    }

    try {
      await onComplete(pin);
    } catch (err) {
      setError(err.message || 'Could not set up your PIN.');
    }
  }

  return (
    <main className="cherry-welcome-screen">
      <section className="welcome-card signup-card">
        <button
          type="button"
          className="page-header-button"
          onClick={onBack}
          aria-label="Go back"
        >
          <ArrowLeft size={19} />
        </button>

        <div className="welcome-logo">
          <ShieldCheck size={46} color="#397d76" strokeWidth={1.5} />
        </div>

        <h1>Secure your CHERRY</h1>

        <p className="welcome-tagline">
          Create a PIN for this device.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="setup-pin">Create 4-digit PIN</label>

          <div className="auth-pin-field">
            <input
              id="setup-pin"
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              autoComplete="new-password"
              placeholder="••••"
              value={pin}
              onChange={event =>
                setPin(event.target.value.replace(/\D/g, '').slice(0, 4))
              }
              required
            />

            <button
              type="button"
              onClick={() => setShowPin(value => !value)}
              aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
            >
              {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <label htmlFor="setup-confirm-pin">Confirm PIN</label>

          <input
            id="setup-confirm-pin"
            type={showPin ? 'text' : 'password'}
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            autoComplete="new-password"
            placeholder="Enter your PIN again"
            value={confirmPin}
            onChange={event =>
              setConfirmPin(
                event.target.value.replace(/\D/g, '').slice(0, 4)
              )
            }
            required
          />

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="primary-button"
            disabled={loading}
          >
            {loading ? 'Setting up...' : 'Set up PIN'}
          </button>
        </form>

        <p className="welcome-footer">
          Your PIN will unlock CHERRY on this device.
        </p>
      </section>
    </main>
  );
}
