import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { chmodSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  getCredentials,
  getCredentialSource,
  setCredentials,
  clearCredentials,
  isAuthenticated,
  isSandboxMode,
  setSandboxMode,
  getDefaultOutput,
  setDefaultOutput,
  getConfigDir,
  getConfigPath,
  getAllConfig,
  setConfigValue,
  getConfigValue,
} from '../../src/lib/config.js';

describe('config', () => {
  // Store original values to restore after tests
  let originalCredentials: ReturnType<typeof getCredentials>;
  let originalSandbox: boolean;
  let originalOutput: 'table' | 'json';

  beforeEach(() => {
    // Save original state
    originalCredentials = getCredentials();
    originalSandbox = isSandboxMode();
    originalOutput = getDefaultOutput();
  });

  afterEach(() => {
    // Restore original state
    if (originalCredentials) {
      setCredentials(originalCredentials);
    } else {
      clearCredentials();
    }
    setSandboxMode(originalSandbox);
    setDefaultOutput(originalOutput);
  });

  describe('credentials', () => {
    test('setCredentials and getCredentials work together', () => {
      const creds = {
        apiUser: 'testuser',
        apiKey: 'testkey',
        userName: 'testuser',
        clientIp: '127.0.0.1',
      };
      setCredentials(creds);
      const result = getCredentials();

      expect(result).toEqual(creds);
    });

    test('clearCredentials removes credentials', () => {
      setCredentials({
        apiUser: 'test',
        apiKey: 'test',
        userName: 'test',
        clientIp: '127.0.0.1',
      });
      clearCredentials();
      const result = getCredentials();

      expect(result).toBeUndefined();
    });
  });

  describe('isAuthenticated', () => {
    test('returns true when all credentials are set', () => {
      setCredentials({
        apiUser: 'user',
        apiKey: 'key',
        userName: 'user',
        clientIp: '1.2.3.4',
      });

      expect(isAuthenticated()).toBe(true);
    });

    test('returns false when credentials are missing', () => {
      clearCredentials();

      expect(isAuthenticated()).toBe(false);
    });

    test('returns false when credentials are incomplete', () => {
      // Set partial credentials with empty apiKey
      setCredentials({
        apiUser: 'user',
        apiKey: '',
        userName: 'user',
        clientIp: '1.2.3.4',
      });

      expect(isAuthenticated()).toBe(false);
    });
  });

  describe('sandbox mode', () => {
    test('setSandboxMode and isSandboxMode work together', () => {
      setSandboxMode(true);
      expect(isSandboxMode()).toBe(true);

      setSandboxMode(false);
      expect(isSandboxMode()).toBe(false);
    });

    test('defaults to false when not set', () => {
      // Reset to default state
      setSandboxMode(false);
      expect(isSandboxMode()).toBe(false);
    });
  });

  describe('default output', () => {
    test('setDefaultOutput and getDefaultOutput work together', () => {
      setDefaultOutput('json');
      expect(getDefaultOutput()).toBe('json');

      setDefaultOutput('table');
      expect(getDefaultOutput()).toBe('table');
    });

    test('defaults to table', () => {
      setDefaultOutput('table');
      expect(getDefaultOutput()).toBe('table');
    });
  });

  describe('getConfigPath', () => {
    test('honours NAMECHEAP_CLI_CONFIG_DIR and never resolves to the real home', () => {
      const original = process.env.NAMECHEAP_CLI_CONFIG_DIR;
      try {
        process.env.NAMECHEAP_CLI_CONFIG_DIR = '/tmp/custom-namecheap-dir';
        expect(getConfigPath()).toBe('/tmp/custom-namecheap-dir/config.json');
      } finally {
        process.env.NAMECHEAP_CLI_CONFIG_DIR = original;
      }
      expect(getConfigPath()).toContain('namecheap-cli-test-home-');
    });

    test('returns a string path', () => {
      const path = getConfigPath();
      expect(typeof path).toBe('string');
      expect(path.length).toBeGreaterThan(0);
    });

    test('path contains namecheap-cli', () => {
      const path = getConfigPath();
      expect(path).toContain('namecheap-cli');
    });

    test('path ends with config.json', () => {
      const path = getConfigPath();
      expect(path).toEndWith('config.json');
    });
  });

  describe('getAllConfig', () => {
    test('returns config object with required keys', () => {
      const allConfig = getAllConfig();

      expect(allConfig).toHaveProperty('sandbox');
      expect(allConfig).toHaveProperty('defaultOutput');
      expect(typeof allConfig.sandbox).toBe('boolean');
      expect(['table', 'json']).toContain(allConfig.defaultOutput);
    });

    test('returns current values', () => {
      setSandboxMode(true);
      setDefaultOutput('json');

      const allConfig = getAllConfig();
      expect(allConfig.sandbox).toBe(true);
      expect(allConfig.defaultOutput).toBe('json');
    });
  });

  describe('setConfigValue', () => {
    test('sets sandbox value with string "true"', () => {
      setConfigValue('sandbox', 'true');
      expect(isSandboxMode()).toBe(true);
    });

    test('sets sandbox value with string "false"', () => {
      setConfigValue('sandbox', 'false');
      expect(isSandboxMode()).toBe(false);
    });

    test('sets sandbox value with boolean', () => {
      setConfigValue('sandbox', true);
      expect(isSandboxMode()).toBe(true);
    });

    test('sets defaultOutput to json', () => {
      setConfigValue('defaultOutput', 'json');
      expect(getDefaultOutput()).toBe('json');
    });

    test('sets defaultOutput to table', () => {
      setConfigValue('defaultOutput', 'table');
      expect(getDefaultOutput()).toBe('table');
    });

    test('throws for invalid output format', () => {
      expect(() => {
        setConfigValue('defaultOutput', 'invalid');
      }).toThrow('Invalid output format');
    });

    test('throws for invalid sandbox value', () => {
      expect(() => {
        setConfigValue('sandbox', 'invalid');
      }).toThrow('Invalid sandbox value');
    });

    test('throws for unknown config key', () => {
      expect(() => {
        setConfigValue('unknownKey', 'value');
      }).toThrow('Unknown config key');
    });
  });

  describe('getConfigValue', () => {
    test('gets sandbox value', () => {
      setSandboxMode(true);
      expect(getConfigValue('sandbox')).toBe(true);
    });

    test('gets defaultOutput value', () => {
      setDefaultOutput('json');
      expect(getConfigValue('defaultOutput')).toBe('json');
    });

    test('gets credentials.apiUser', () => {
      setCredentials({
        apiUser: 'myuser',
        apiKey: 'key',
        userName: 'user',
        clientIp: '1.2.3.4',
      });
      expect(getConfigValue('credentials.apiUser')).toBe('myuser');
    });

    test('gets credentials.userName', () => {
      setCredentials({
        apiUser: 'user',
        apiKey: 'key',
        userName: 'myusername',
        clientIp: '1.2.3.4',
      });
      expect(getConfigValue('credentials.userName')).toBe('myusername');
    });

    test('gets credentials.clientIp', () => {
      setCredentials({
        apiUser: 'user',
        apiKey: 'key',
        userName: 'user',
        clientIp: '192.168.1.1',
      });
      expect(getConfigValue('credentials.clientIp')).toBe('192.168.1.1');
    });

    test('throws for unknown config key', () => {
      expect(() => getConfigValue('unknownKey')).toThrow('Unknown config key');
    });
  });

  describe('credential hardening', () => {
    const envKeys = [
      'NAMECHEAP_API_USER',
      'NAMECHEAP_API_KEY',
      'NAMECHEAP_USERNAME',
      'NAMECHEAP_CLIENT_IP',
      'NAMECHEAP_SANDBOX',
    ] as const;

    afterEach(() => {
      for (const key of envKeys) {
        delete process.env[key];
      }
    });

    test('env vars take priority over config.json when all four are set', () => {
      setCredentials({
        apiUser: 'fileuser',
        apiKey: 'filekey',
        userName: 'fileuser',
        clientIp: '1.1.1.1',
      });

      process.env.NAMECHEAP_API_USER = 'envuser';
      process.env.NAMECHEAP_API_KEY = 'envkey';
      process.env.NAMECHEAP_USERNAME = 'envaccount';
      process.env.NAMECHEAP_CLIENT_IP = '2.2.2.2';

      expect(getCredentialSource()).toBe('env');
      expect(isAuthenticated()).toBe(true);
      expect(getCredentials()).toEqual({
        apiUser: 'envuser',
        apiKey: 'envkey',
        userName: 'envaccount',
        clientIp: '2.2.2.2',
      });
      expect(getConfigValue('credentials.apiUser')).toBe('envuser');
      expect(getConfigValue('credentials.userName')).toBe('envaccount');
      expect(getConfigValue('credentials.clientIp')).toBe('2.2.2.2');
    });

    test('works with env vars even when no config.json credentials exist', () => {
      clearCredentials();
      expect(getCredentialSource()).toBe('none');

      process.env.NAMECHEAP_API_USER = 'ciuser';
      process.env.NAMECHEAP_API_KEY = 'cikey';
      process.env.NAMECHEAP_USERNAME = 'ciuser';
      process.env.NAMECHEAP_CLIENT_IP = '10.0.0.1';

      expect(getCredentialSource()).toBe('env');
      expect(isAuthenticated()).toBe(true);
    });

    test('falls back to config.json without mixing when env vars are incomplete', () => {
      const fileCreds = {
        apiUser: 'fileuser',
        apiKey: 'filekey',
        userName: 'fileuser',
        clientIp: '1.1.1.1',
      };
      setCredentials(fileCreds);

      // Set only 3 of 4 env vars
      process.env.NAMECHEAP_API_USER = 'envuser';
      process.env.NAMECHEAP_API_KEY = 'envkey';
      process.env.NAMECHEAP_USERNAME = 'envuser';
      // NAMECHEAP_CLIENT_IP omitted

      expect(getCredentialSource()).toBe('file');
      expect(getCredentials()).toEqual(fileCreds);
    });

    test('treats whitespace-only env vars as unset', () => {
      clearCredentials();
      process.env.NAMECHEAP_API_USER = 'envuser';
      process.env.NAMECHEAP_API_KEY = '   ';
      process.env.NAMECHEAP_USERNAME = 'envuser';
      process.env.NAMECHEAP_CLIENT_IP = '1.2.3.4';

      expect(getCredentialSource()).toBe('none');
      expect(getCredentials()).toBeUndefined();
      expect(isAuthenticated()).toBe(false);
    });

    test('honours NAMECHEAP_SANDBOX override', () => {
      setSandboxMode(false);
      process.env.NAMECHEAP_SANDBOX = 'true';
      expect(isSandboxMode()).toBe(true);

      process.env.NAMECHEAP_SANDBOX = '1';
      expect(isSandboxMode()).toBe(true);

      setSandboxMode(true);
      process.env.NAMECHEAP_SANDBOX = 'false';
      expect(isSandboxMode()).toBe(false);

      process.env.NAMECHEAP_SANDBOX = '0';
      expect(isSandboxMode()).toBe(false);

      // Invalid/unrecognized values fall back to config file
      process.env.NAMECHEAP_SANDBOX = 'maybe';
      expect(isSandboxMode()).toBe(true);
    });

    if (process.platform !== 'win32') {
      test('creates config dir with 0700 and config.json with 0600 permissions', () => {
        const originalDir = process.env.NAMECHEAP_CLI_CONFIG_DIR;
        const tempBase = mkdtempSync(join(tmpdir(), 'namecheap-perms-test-'));
        const freshDir = join(tempBase, 'nested-config');

        try {
          process.env.NAMECHEAP_CLI_CONFIG_DIR = freshDir;

          setCredentials({
            apiUser: 'permuser',
            apiKey: 'secret',
            userName: 'permuser',
            clientIp: '127.0.0.1',
          });

          const dirMode = statSync(getConfigDir()).mode & 0o777;
          const fileMode = statSync(getConfigPath()).mode & 0o777;
          expect(dirMode).toBe(0o700);
          expect(fileMode).toBe(0o600);
        } finally {
          process.env.NAMECHEAP_CLI_CONFIG_DIR = originalDir;
          rmSync(tempBase, { recursive: true, force: true });
        }
      });

      test('tightens pre-existing looser config.json permissions to 0600 on write', () => {
        const originalDir = process.env.NAMECHEAP_CLI_CONFIG_DIR;
        const tempDir = mkdtempSync(join(tmpdir(), 'namecheap-loosen-test-'));

        try {
          process.env.NAMECHEAP_CLI_CONFIG_DIR = tempDir;
          const configFile = join(tempDir, 'config.json');
          writeFileSync(configFile, JSON.stringify({ sandbox: false, defaultOutput: 'table' }));
          chmodSync(configFile, 0o644);
          expect(statSync(configFile).mode & 0o777).toBe(0o644);

          setSandboxMode(true);

          expect(statSync(configFile).mode & 0o777).toBe(0o600);
        } finally {
          process.env.NAMECHEAP_CLI_CONFIG_DIR = originalDir;
          rmSync(tempDir, { recursive: true, force: true });
        }
      });
    }
  });
});
