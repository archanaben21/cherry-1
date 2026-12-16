
import { ArrowLeft, Mail, RefreshCw } from 'lucide-react';

export default function VerifyEmailScreen({
  email,
  onResend,
  onBack,
  loading = false,
  message = ''
}) {
  return (
    <main className="cherry-welcome-screen">
      <section className="welcome-card">
        <div className="welcome-logo">
          <Mail size={48} color="#963d50" strokeWidth={1.5} />
        </div>

        <h1>Check your email</h1>

        <p className="welcome-tagline">
          One little step before joining CHERRY.
        </p>

        <p>
          We've sent a verification link to:
        </p>

        <strong className="verification-email">
          {email}
        </strong>

        <p>
          Open the email and follow its link to verify your account.
          You can return to CHERRY after verification.
        </p>

        {message && (
          <p className="auth-message" role="status">
            {message}
          </p>
        )}

        <button
          className="primary-button"
          onClick={onResend}
          disabled={loading}
        >
          <RefreshCw size={17} />
          {loading ? 'Sending...' : 'Resend verification email'}
        </button>

        <button
          className="secondary-button"
          onClick={onBack}
        >
          <ArrowLeft size={17} />
          Back to signup
        </button>

        <p className="welcome-footer">
          If you don't see the email, check your spam folder.
        </p>
      </section>
    </main>
  );
}
