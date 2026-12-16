
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';

export default function SignupScreen({
  onSignup,
  onBack,
  loading = false
}) {
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: ''
  });

  const [error, setError] = useState('');

  function updateField(field, value) {
    setForm(previous => ({
      ...previous,
      [field]: value
    }));

    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const fullName = form.fullName.trim();
    const username = form.username.trim().toLowerCase();
    const email = form.email.trim().toLowerCase();

    if (!fullName || !username || !email) {
      setError('Please complete all fields.');
      return;
    }

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setError(
        'Username must contain 3–20 letters, numbers or underscores.'
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      await onSignup({
        fullName,
        username,
        email
      });
    } catch (err) {
      setError(err.message || 'Could not create your account.');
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

        <h1>Create account</h1>

        <p className="welcome-tagline">
          Let's make CHERRY yours.
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          <label htmlFor="signup-name">Full name</label>

          <input
            id="signup-name"
            value={form.fullName}
            onChange={event =>
              updateField('fullName', event.target.value)
            }
            placeholder="Your full name"
            autoComplete="name"
            required
          />

          <label htmlFor="signup-username">Username</label>

          <input
            id="signup-username"
            value={form.username}
            onChange={event =>
              updateField('username', event.target.value)
            }
            placeholder="Choose a username"
            autoComplete="username"
            maxLength={20}
            required
          />

          <label htmlFor="signup-email">Email address</label>

          <input
            id="signup-email"
            type="email"
            value={form.email}
            onChange={event =>
              updateField('email', event.target.value)
            }
            placeholder="you@example.com"
            autoComplete="email"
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
            {loading ? 'Creating account...' : 'Continue'}
          </button>
        </form>

        <p className="welcome-footer">
          Your email will be used for account verification and recovery.
          You will create your device PIN after verification.
        </p>
      </section>
    </main>
  );
}
