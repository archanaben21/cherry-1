
import { useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';

export default function ForgotPinScreen({
  onSubmit,
  onBack,
  loading = false
}) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();

    setMessage('');
    setError('');

    if (!email.trim()) {
      setError('Please enter your account email.');
      return;
    }

    try {
      await onSubmit(email.trim().toLowerCase());

      setMessage(
        'If an account exists for this email, recovery instructions will be sent.'
      );
    } catch (err) {
      setError(err.message || 'Could not request account recovery.');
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
          <Mail size={44} color="#963d50" strokeWidth={1.5} />
        </div>

        <h1>Forgot your PIN?</h1>

        <p className="welcome-tagline">
          Let's help you get back into CHERRY.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="recovery-email">Account email</label>

          <input
            id="recovery-email"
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

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <button
            type="submit"
            className="primary-button"
            disabled={loading}
          >
            {loading ? 'Sending...' : 'Send recovery email'}
          </button>
        </form>

        <p className="welcome-footer">
          We'll use your email to verify your identity before resetting your PIN.
        </p>
      </section>
    </main>
  );
}
