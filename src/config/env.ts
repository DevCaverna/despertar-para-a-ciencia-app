const DEFAULT_TEST_API_URL = 'http://localhost:3000';

type RuntimeConfig = {
  VITE_API_URL: string;
  VITE_FIREBASE_API_KEY: string;
  VITE_FIREBASE_AUTH_DOMAIN: string;
  VITE_FIREBASE_PROJECT_ID: string;
  VITE_FIREBASE_APP_ID: string;
};

export const runtimeConfig = (
  globalThis as typeof globalThis & {
    despertarConfig?: RuntimeConfig;
  }
).despertarConfig;

export interface FirebaseEnvInput {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
  authEmulatorUrl?: string;
}

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

export type ResolvedFirebaseConfig =
  | {
      available: false;
      config: null;
      emulatorUrl: null;
    }
  | {
      available: true;
      config: FirebaseClientConfig;
      emulatorUrl: string | null;
    };

function parseHttpUrl(value: string, variableName: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${variableName} must be a valid HTTP(S) URL.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${variableName} must be a valid HTTP(S) URL.`);
  }

  return parsed.toString().replace(/\/+$/, '');
}

/**
 * Validates and normalizes the backend base URL configured for the SPA.
 */
export function resolveApiBaseUrl(
  rawUrl: string | undefined,
  options?: { allowTestFallback?: boolean },
): string {
  const trimmed = rawUrl?.trim() ?? '';
  if (!trimmed) {
    if (options?.allowTestFallback) {
      return DEFAULT_TEST_API_URL;
    }
    throw new Error('VITE_API_URL is required.');
  }

  return parseHttpUrl(trimmed, 'VITE_API_URL');
}

/**
 * Validates Firebase Web SDK environment variables while allowing anonymous-only mode when omitted.
 */
export function resolveFirebaseConfig(env: FirebaseEnvInput): ResolvedFirebaseConfig {
  const apiKey = env.apiKey?.trim() ?? '';
  const authDomain = env.authDomain?.trim() ?? '';
  const projectId = env.projectId?.trim() ?? '';
  const appId = env.appId?.trim() ?? '';
  const authEmulatorUrl = env.authEmulatorUrl?.trim() ?? '';

  const coreEntries: Array<[string, string]> = [
    ['VITE_FIREBASE_API_KEY', apiKey],
    ['VITE_FIREBASE_AUTH_DOMAIN', authDomain],
    ['VITE_FIREBASE_PROJECT_ID', projectId],
    ['VITE_FIREBASE_APP_ID', appId],
  ];

  const missingKeys = coreEntries.filter(([, value]) => !value).map(([key]) => key);

  if (missingKeys.length === coreEntries.length) {
    return { available: false, config: null, emulatorUrl: null };
  }

  if (missingKeys.length > 0) {
    throw new Error(
      `Incomplete Firebase configuration. Missing variables: ${missingKeys.join(', ')}.`,
    );
  }

  const emulatorUrl = authEmulatorUrl
    ? parseHttpUrl(authEmulatorUrl, 'VITE_FIREBASE_AUTH_EMULATOR_URL')
    : null;

  return {
    available: true,
    config: { apiKey, authDomain, projectId, appId },
    emulatorUrl,
  };
}
