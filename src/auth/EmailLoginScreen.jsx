
import { useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';

export default function EmailLoginScreen({
  onSubmit,
  onBack,
  loading = false
}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      await onSubmit(cleanEmail);
    } catch (err) {
      setError(err.message || 'Could not send your login link.');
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
          <Mail size={46} color="#963d50" strokeWidth={1.5} />
        </div>

        <h1>Verify your account</h1>

        <p className="welcome-tagline">
          Sign in to CHERRY on this device.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="device-login-email">Account email</label>

          <input
            id="device-login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={event => setEmail(event.target.value)}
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
            {loading ? 'Sending...' : 'Send verification link'}
          </button>
        </form>

        <p className="welcome-footer">
          After verifying your email, create a PIN for this device.
        </p>
      </section>
    </main>
  );
}
