
import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, LockKeyhole } from 'lucide-react';

export default function LoginScreen({
  onLogin,
  onBack,
  onForgotPin,
  usernameRequired = true,
  savedUsername = '',
  loading = false
}) {
  const [username, setUsername] = useState(savedUsername);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (usernameRequired && !username.trim()) {
      setError('Please enter your username.');
      return;
    }

    if (!/^\d{4}$/.test(pin)) {
      setError('Please enter your 4-digit PIN.');
      return;
    }

    try {
      await onLogin({
        username: username.trim().toLowerCase(),
        pin
      });
    } catch (err) {
      setError(err.message || 'Could not unlock CHERRY.');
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
          <LockKeyhole size={44} color="#963d50" strokeWidth={1.5} />
        </div>

        <h1>Welcome back</h1>

        <p className="welcome-tagline">
          Your personal space is waiting.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {usernameRequired && (
            <>
              <label htmlFor="login-username">Username</label>

              <input
                id="login-username"
                type="text"
                autoComplete="username"
                placeholder="Your username"
                value={username}
                onChange={event => setUsername(event.target.value)}
                required
              />
            </>
          )}

          <label htmlFor="login-pin">4-digit PIN</label>

          <div className="auth-pin-field">
            <input
              id="login-pin"
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              autoComplete="current-password"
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
            {loading ? 'Please wait...' : 'Unlock CHERRY'}
          </button>
        </form>

        <button
          type="button"
          className="secondary-button"
          onClick={onForgotPin}
        >
          Forgot PIN?
        </button>
      </section>
    </main>
  );
}
