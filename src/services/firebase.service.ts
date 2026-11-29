import { initializeApp, getApps } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';

import { resolveFirebaseConfig, runtimeConfig } from '@/config/env';

const resolvedFirebase = resolveFirebaseConfig({
  apiKey: runtimeConfig?.VITE_FIREBASE_API_KEY ?? import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: runtimeConfig?.VITE_FIREBASE_AUTH_DOMAIN ?? import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: runtimeConfig?.VITE_FIREBASE_PROJECT_ID ?? import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: runtimeConfig?.VITE_FIREBASE_APP_ID ?? import.meta.env.VITE_FIREBASE_APP_ID,
  authEmulatorUrl: runtimeConfig ? undefined : import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL,
});

export const firebaseConfigurationAvailable = resolvedFirebase.available;

let authInstance: Auth | null = null;

if (resolvedFirebase.available) {
  const app = getApps()[0] ?? initializeApp(resolvedFirebase.config);
  authInstance = getAuth(app);

  if (resolvedFirebase.emulatorUrl) {
    connectAuthEmulator(authInstance, resolvedFirebase.emulatorUrl, {
      disableWarnings: true,
    });
  }
}

export const auth = authInstance;

export function requireAuth(): Auth {
  if (!auth) {
    throw new Error('firebaseNotConfigured');
  }
  return auth;
}
