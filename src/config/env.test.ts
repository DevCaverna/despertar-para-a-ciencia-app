import { describe, expect, it } from 'vitest';

import { resolveApiBaseUrl, resolveFirebaseConfig } from '@/config/env';

describe('env configuration validation', () => {
  describe('resolveApiBaseUrl', () => {
    it('accepts valid http and https URLs and normalizes trailing slashes', () => {
      expect(resolveApiBaseUrl('http://localhost:3000/')).toBe('http://localhost:3000');
      expect(resolveApiBaseUrl(' https://api.despertar.org/v1/ ')).toBe(
        'https://api.despertar.org/v1',
      );
    });

    it('throws when VITE_API_URL is missing outside test fallback mode', () => {
      expect(() => resolveApiBaseUrl(undefined)).toThrow('VITE_API_URL is required.');
      expect(() => resolveApiBaseUrl('   ')).toThrow('VITE_API_URL is required.');
    });

    it('falls back to localhost in test mode when VITE_API_URL is empty', () => {
      expect(resolveApiBaseUrl(undefined, { allowTestFallback: true })).toBe(
        'http://localhost:3000',
      );
      expect(resolveApiBaseUrl('', { allowTestFallback: true })).toBe('http://localhost:3000');
    });

    it('rejects non-HTTP(S) or malformed URLs', () => {
      expect(() => resolveApiBaseUrl('not-a-url')).toThrow(
        'VITE_API_URL must be a valid HTTP(S) URL.',
      );
      expect(() => resolveApiBaseUrl('ftp://api.example.com')).toThrow(
        'VITE_API_URL must be a valid HTTP(S) URL.',
      );
    });
  });

  describe('resolveFirebaseConfig', () => {
    it('returns unavailable when all Firebase variables are omitted', () => {
      expect(resolveFirebaseConfig({})).toEqual({
        available: false,
        config: null,
        emulatorUrl: null,
      });
    });

    it('throws listing missing variables when Firebase configuration is partial', () => {
      expect(() =>
        resolveFirebaseConfig({
          apiKey: 'test-key',
          projectId: 'test-project',
        }),
      ).toThrow('VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_APP_ID');
    });

    it('returns normalized config when all core variables are provided', () => {
      expect(
        resolveFirebaseConfig({
          apiKey: ' key ',
          authDomain: ' project.firebaseapp.com ',
          projectId: ' project ',
          appId: ' 1:123:web:abc ',
        }),
      ).toEqual({
        available: true,
        config: {
          apiKey: 'key',
          authDomain: 'project.firebaseapp.com',
          projectId: 'project',
          appId: '1:123:web:abc',
        },
        emulatorUrl: null,
      });
    });

    it('validates VITE_FIREBASE_AUTH_EMULATOR_URL when provided', () => {
      expect(
        resolveFirebaseConfig({
          apiKey: 'key',
          authDomain: 'project.firebaseapp.com',
          projectId: 'project',
          appId: '1:123:web:abc',
          authEmulatorUrl: 'http://127.0.0.1:9099/',
        }).emulatorUrl,
      ).toBe('http://127.0.0.1:9099');

      expect(() =>
        resolveFirebaseConfig({
          apiKey: 'key',
          authDomain: 'project.firebaseapp.com',
          projectId: 'project',
          appId: '1:123:web:abc',
          authEmulatorUrl: 'ws://127.0.0.1:9099',
        }),
      ).toThrow('VITE_FIREBASE_AUTH_EMULATOR_URL must be a valid HTTP(S) URL.');
    });
  });
});

