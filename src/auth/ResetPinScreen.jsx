
import { useState } from 'react';
import { ArrowLeft, ShieldCheck, Eye, EyeOff } from 'lucide-react';

export default function ResetPinScreen({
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
      setError('Your new PIN must contain exactly 4 digits.');
      return;
    }

    if (pin !== confirmPin) {
      setError('Your PINs do not match.');
      return;
    }

    try {
      await onComplete(pin);
    } catch (err) {
      setError(err.message || 'Could not reset your PIN.');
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
          <ShieldCheck size={46} color="#397d76" />
        </div>

        <h1>Create a new PIN</h1>

        <p className="welcome-tagline">
          Your email has verified your identity.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="reset-pin">New 4-digit PIN</label>

          <div className="auth-pin-field">
            <input
              id="reset-pin"
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              value={pin}
              onChange={event =>
                setPin(event.target.value.replace(/\D/g, '').slice(0, 4))
              }
              placeholder="••••"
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

          <label htmlFor="reset-confirm-pin">Confirm new PIN</label>

          <input
            id="reset-confirm-pin"
            type={showPin ? 'text' : 'password'}
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            value={confirmPin}
            onChange={event =>
              setConfirmPin(
                event.target.value.replace(/\D/g, '').slice(0, 4)
              )
            }
            placeholder="Enter your PIN again"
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
            {loading ? 'Updating PIN...' : 'Save new PIN'}
          </button>
        </form>

        <p className="welcome-footer">
          Your new PIN will replace the PIN on this device.
        </p>
      </section>
    </main>
  );
}
