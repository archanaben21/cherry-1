
import { useEffect, useState } from 'react';

import App from '../App';
import WelcomeScreen from './WelcomeScreen';
import SetupPinScreen from './SetupPinScreen';
import LoginScreen from './LoginScreen';
import RecoveryKeyScreen from './RecoveryKeyScreen';

import { setupPin, verifyPin } from '../services/pinService';

import {
  createLocalMasterKey,
  hasLocalMasterKey,
  unlockLocalMasterKey,
  clearActiveMasterKey
} from '../services/localKeyService';

import {
  hasEncryptedUserData
} from '../services/masterKeySafetyService';

import {
  findLocalAccountByName,
  getLegacyLocalOwnerId,
  getLocalAccounts,
  isLocalPinInUse,
  saveLocalAccount
} from '../services/localAccountsService';

const MISSING_MASTER_KEY_MESSAGE =
  'CHERRY found encrypted personal data but could not access its original master-key record. It will not create a replacement key because that could make your existing data inaccessible. Restore the original CHERRY database and master-key record from a backup before continuing. A recovery key alone cannot restore a missing master-key record.';

function makeLocalUser(account) {
  return {
    id: account.id,
    email: '',
    user_metadata: {
      full_name: account.name,
      username: ''
    },
    isLocal: true
  };
}

export default function AuthGate() {
  const [screen, setScreen] = useState('loading');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [pendingAccount, setPendingAccount] = useState(null);
  const [isAddingProfile, setIsAddingProfile] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function prepare() {
      try {
        const accounts = getLocalAccounts();

        if (mounted) {
          setScreen(accounts.length ? 'login' : 'onboarding');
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

  async function ensureSafeToCreateMasterKey(ownerId) {
    const encryptedDataExists =
      await hasEncryptedUserData(ownerId);

    if (encryptedDataExists) {
      throw new Error(MISSING_MASTER_KEY_MESSAGE);
    }
  }

  async function handleSetupPin({ name, pin }) {
    setLoading(true);

    try {
      const cleanName = name.trim();
      const accounts = getLocalAccounts();

      if (accounts.some(account =>
        account.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase()
      )) {
        throw new Error('That name already has a CHERRY profile on this device.');
      }

      if (await isLocalPinInUse(pin)) {
        throw new Error('That PIN is already connected to another profile. Choose a different 4-digit PIN.');
      }

      const ownerId = accounts.length
        ? crypto.randomUUID()
        : getLegacyLocalOwnerId();

      await ensureSafeToCreateMasterKey(ownerId);

      await setupPin(ownerId, pin);

      const result = await createLocalMasterKey(pin, ownerId);
      const account = saveLocalAccount({ id: ownerId, name: cleanName });

      setPendingAccount(account);
      setRecoveryKey(result.recoveryKey);
      setScreen('recovery');
    } catch (error) {
      setLoading(false);
      throw error;
    } finally {
      setLoading(false);
    }
  }

  async function handleUnlock({ name, pin }) {
    setLoading(true);
    clearActiveMasterKey();

    try {
      const account = findLocalAccountByName(name);
      if (!account) {
        throw new Error('No CHERRY profile was found with that name.');
      }

      const validPin = await verifyPin(account.id, pin);

      if (!validPin) {
        throw new Error('Incorrect PIN.');
      }

      const masterKeyExists = await hasLocalMasterKey(account.id);

      if (masterKeyExists) {
        await unlockLocalMasterKey(pin, account.id);

        setUser(makeLocalUser(account));
        setScreen('app');
      } else {
        await ensureSafeToCreateMasterKey(account.id);

        const result = await createLocalMasterKey(pin, account.id);

        setPendingAccount(account);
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
    if (pendingAccount) setUser(makeLocalUser(pendingAccount));
    setScreen('app');
    setPendingAccount(null);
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
        onBack={() => {
          setIsAddingProfile(false);
          setScreen(isAddingProfile ? 'login' : 'onboarding');
        }}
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
        nameRequired
        onAddProfile={() => {
          setIsAddingProfile(true);
          setScreen('setup-pin');
        }}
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
