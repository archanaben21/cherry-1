
import { useEffect, useState } from 'react';

import App from '../App';
import WelcomeScreen from './WelcomeScreen';
import SetupPinScreen from './SetupPinScreen';
import LoginScreen from './LoginScreen';
import RecoveryKeyScreen from './RecoveryKeyScreen';

import { setupPin, hasPin, verifyPin } from '../services/pinService';

import {
  createLocalMasterKey,
  hasLocalMasterKey,
  unlockLocalMasterKey,
  clearActiveMasterKey
} from '../services/localKeyService';

import {
  hasEncryptedUserData
} from '../services/masterKeySafetyService';

const LOCAL_DEVICE_ID = 'cherry-development';

const MISSING_MASTER_KEY_MESSAGE =
  'CHERRY found encrypted personal data but could not access its original master-key record. It will not create a replacement key because that could make your existing data inaccessible. Restore the original CHERRY database and master-key record from a backup before continuing. A recovery key alone cannot restore a missing master-key record.';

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
  const [recoveryKey, setRecoveryKey] = useState('');

  useEffect(() => {
    let mounted = true;

    async function prepare() {
      try {
        const pinExists = hasPin(LOCAL_DEVICE_ID);

        if (mounted) {
          setScreen(pinExists ? 'login' : 'onboarding');
        }
      } catch {
        if (mounted) {
          setScreen('setup-pin');
        }
      }
    }

    prepare();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    function handleVisibilityChange() {
      if (
        document.visibilityState === 'hidden' &&
        user
      ) {
        clearActiveMasterKey();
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

  async function ensureSafeToCreateMasterKey() {
    const encryptedDataExists =
      await hasEncryptedUserData(LOCAL_DEVICE_ID);

    if (encryptedDataExists) {
      throw new Error(MISSING_MASTER_KEY_MESSAGE);
    }
  }

  async function handleSetupPin(pin) {
    setLoading(true);

    try {
      await ensureSafeToCreateMasterKey();

      await setupPin(LOCAL_DEVICE_ID, pin);

      const result = await createLocalMasterKey(pin);

      setRecoveryKey(result.recoveryKey);
      setScreen('recovery');
    } finally {
      setLoading(false);
    }
  }

  async function handleUnlock({ pin }) {
    setLoading(true);
    clearActiveMasterKey();

    try {
      const validPin = await verifyPin(LOCAL_DEVICE_ID, pin);

      if (!validPin) {
        throw new Error('Incorrect PIN.');
      }

      const masterKeyExists = await hasLocalMasterKey();

      if (masterKeyExists) {
        await unlockLocalMasterKey(pin);

        setUser(localUser);
        setScreen('app');
      } else {
        await ensureSafeToCreateMasterKey();

        const result = await createLocalMasterKey(pin);

        setRecoveryKey(result.recoveryKey);
        setScreen('recovery');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleRecoveryContinue() {
    if (!recoveryKey) {
      return;
    }

    setRecoveryKey('');
    setUser(localUser);
    setScreen('app');
  }

  function handleLock() {
    clearActiveMasterKey();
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
          <p className="auth-message">
            Preparing your personal space...
          </p>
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

  if (screen === 'onboarding') {
    return (
      <WelcomeScreen onComplete={() => setScreen('setup-pin')} />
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

  if (screen === 'recovery') {
    return (
      <RecoveryKeyScreen
        recoveryKey={recoveryKey}
        onContinue={handleRecoveryContinue}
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
