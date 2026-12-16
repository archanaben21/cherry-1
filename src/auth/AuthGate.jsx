
import { useEffect, useState } from 'react';

import App from '../App';
import SetupPinScreen from './SetupPinScreen';
import LoginScreen from './LoginScreen';

import {
  setupPin,
  hasPin,
  verifyPin
} from '../services/pinService';

const LOCAL_DEVICE_ID = 'cherry-development';

const localUser = {
  id: LOCAL_DEVICE_ID,
  email: '',
  user_metadata: {
    full_name: 'Your name',
    username: ''
  },
  isLocal: true
};

export default function AuthGate() {
  const [screen, setScreen] = useState('loading');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    setScreen(
      hasPin(LOCAL_DEVICE_ID) ? 'login' : 'setup-pin'
    );
  }, []);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden' && user) {
        setUser(null);
        setScreen('login');
      }
    }

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    );

    return () => {
      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      );
    };
  }, [user]);

  async function handleSetupPin(pin) {
    setLoading(true);

    try {
      await setupPin(LOCAL_DEVICE_ID, pin);
      setUser(localUser);
      setScreen('app');
    } finally {
      setLoading(false);
    }
  }

  async function handleUnlock({ pin }) {
    setLoading(true);

    try {
      await verifyPin(LOCAL_DEVICE_ID, pin);
      setUser(localUser);
      setScreen('app');
    } finally {
      setLoading(false);
    }
  }

  function handleLock() {
    setUser(null);
    setScreen('login');
  }

  function handleLogout() {
    handleLock();
  }

  if (screen === 'loading') {
    return (
      <main className="cherry-welcome-screen">
        <section className="welcome-card">
          <h1>CHERRY</h1>
          <p className="auth-message">Preparing your personal space...</p>
        </section>
      </main>
    );
  }

  if (screen === 'setup-pin') {
    return (
      <SetupPinScreen
        onComplete={handleSetupPin}
        onBack={() => {}}
        loading={loading}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginScreen
        onLogin={handleUnlock}
        onBack={() => {}}
        onForgotPin={() => {
          window.alert(
            'PIN recovery will be available when account signup and email verification are added.'
          );
        }}
        usernameRequired={false}
        loading={loading}
      />
    );
  }

  if (screen === 'app' && user) {
    return (
      <App
        user={user}
        onLogout={handleLogout}
        onLock={handleLock}
      />
    );
  }

  return null;
}
