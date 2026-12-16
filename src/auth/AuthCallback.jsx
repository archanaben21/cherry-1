
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

export default function AuthCallback({
  onVerified,
  onRecovery,
  onError
}) {
  const [message, setMessage] = useState(
    'Verifying your email address...'
  );

  const [failed, setFailed] = useState(false);

  const callbacks = useRef({
    onVerified,
    onRecovery,
    onError
  });

  const verificationPromise = useRef(null);
  const completed = useRef(false);

  useEffect(() => {
    callbacks.current = {
      onVerified,
      onRecovery,
      onError
    };
  }, [onVerified, onRecovery, onError]);

  useEffect(() => {
    let active = true;

    async function completeVerification() {
      try {
        if (!verificationPromise.current) {
          verificationPromise.current = (async () => {
            const { data, error } =
              await supabase.auth.getSession();

            if (error) throw error;

            const user = data.session?.user;

            if (!user) {
              throw new Error(
                'We could not verify your session. Please open the latest email link again.'
              );
            }

            if (!user.email_confirmed_at) {
              throw new Error(
                'Your email has not been verified. Please check your inbox.'
              );
            }

            return user;
          })();
        }

        const user = await verificationPromise.current;

        if (!active || completed.current) return;

        completed.current = true;

        const isRecovery =
          new URLSearchParams(window.location.search)
            .get('auth') === 'recovery';

        if (isRecovery) {
          setMessage('Email verified. Preparing your PIN reset...');

          if (!callbacks.current.onRecovery) {
            throw new Error(
              'PIN recovery is not connected yet. Please try again later.'
            );
          }

          await callbacks.current.onRecovery(user);
        } else {
          setMessage(
            'Email verified. Preparing your CHERRY account...'
          );

          await callbacks.current.onVerified(user);
        }
      } catch (error) {
        if (!active) return;

        completed.current = false;
        setFailed(true);
        setMessage(
          error.message || 'Email verification failed.'
        );

        callbacks.current.onError?.(error);
      }
    }

    completeVerification();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="cherry-welcome-screen">
      <section className="welcome-card">
        <div className="welcome-logo">
          <span style={{ fontSize: 42 }}>🍒</span>
        </div>

        <h1>CHERRY</h1>

        <p className={failed ? 'auth-error' : 'auth-message'}>
          {message}
        </p>
      </section>
    </main>
  );
}
