
export default function WelcomeScreen({
  onSignup,
  onLogin,
  onDevelopmentEntry
}) {
  return (
    <main className="cherry-welcome-screen">
      <div className="welcome-card">
        <div className="welcome-logo">
          <svg
            viewBox="0 0 48 48"
            width="64"
            height="64"
            fill="none"
          >
            <path
              d="M23.5 17.5C22 10.5 25 6 31.5 4"
              stroke="#397d76"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M27 10C31 4 37 5 39 8C35 12 31 13 27 10Z"
              fill="#397d76"
            />
            <path
              d="M23.5 17.5C17 13 10 15 8 22C5 31 12 40 20 39C26 38 28 32 25 25"
              fill="#963d50"
            />
            <path
              d="M24 17.5C30 13 38 15 40 22C43 31 36 40 28 39C22 38 20 32 23 25"
              fill="#b64e61"
            />
          </svg>
        </div>

        <h1>CHERRY</h1>

        <p className="welcome-tagline">
          Your personal space.
        </p>

        <span>
          A little space for everything that matters.
        </span>

        <button
          className="primary-button"
          onClick={onSignup}
        >
          Create an account
        </button>

        <button
          className="secondary-button"
          onClick={onLogin}
        >
          I already have an account
        </button>

        {onDevelopmentEntry && (
          <button
            className="secondary-button"
            onClick={onDevelopmentEntry}
          >
            Continue in development mode
          </button>
        )}

        <p className="welcome-footer">
          Your memories. Your moments. Your CHERRY.
        </p>
      </div>
    </main>
  );
}
