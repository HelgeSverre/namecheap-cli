import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getHomeDir } from '../utils/home.js';
import type { ApiCredentials } from './api/types.js';

interface ConfigSchema {
  credentials?: ApiCredentials;
  sandbox: boolean;
  defaultOutput: 'table' | 'json';
}

export type CredentialSource = 'env' | 'file' | 'none';

export const CREDENTIAL_ENV_VARS = [
  'NAMECHEAP_API_USER',
  'NAMECHEAP_API_KEY',
  'NAMECHEAP_USERNAME',
  'NAMECHEAP_CLIENT_IP',
] as const;

/**
 * Directory holding the CLI's config file. `NAMECHEAP_CLI_CONFIG_DIR` overrides
 * the default `~/.config/namecheap-cli`. Resolved on every call so tests (and
 * users) can redirect it without re-importing the module.
 */
export function getConfigDir(): string {
  return process.env.NAMECHEAP_CLI_CONFIG_DIR || join(getHomeDir(), '.config', 'namecheap-cli');
}

function getConfigFile(): string {
  return join(getConfigDir(), 'config.json');
}

const DEFAULT_CONFIG: ConfigSchema = {
  sandbox: false,
  defaultOutput: 'table',
};

function ensureConfigDir(): void {
  const configDir = getConfigDir();
  const created = !existsSync(configDir);
  if (created) {
    mkdirSync(configDir, { recursive: true, mode: 0o700 });
  }
  // Enforce 0o700 on newly created dirs and the default config dir (upgrading
  // older 0o755 installs), while leaving pre-existing custom directories intact.
  if (created || !process.env.NAMECHEAP_CLI_CONFIG_DIR) {
    chmodSync(configDir, 0o700);
  }
}

function getEnvCredentials(): ApiCredentials | undefined {
  const apiUser = process.env.NAMECHEAP_API_USER?.trim();
  const apiKey = process.env.NAMECHEAP_API_KEY?.trim();
  const userName = process.env.NAMECHEAP_USERNAME?.trim();
  const clientIp = process.env.NAMECHEAP_CLIENT_IP?.trim();

  if (apiUser && apiKey && userName && clientIp) {
    return { apiUser, apiKey, userName, clientIp };
  }
  return undefined;
}

function getEnvSandbox(): boolean | undefined {
  const raw = process.env.NAMECHEAP_SANDBOX?.trim().toLowerCase();
  if (raw === 'true' || raw === '1') {
    return true;
  }
  if (raw === 'false' || raw === '0') {
    return false;
  }
  return undefined;
}

function hasCompleteCredentials(creds: ApiCredentials | undefined): creds is ApiCredentials {
  return !!(creds?.apiUser && creds?.apiKey && creds?.userName && creds?.clientIp);
}

function readConfig(): ConfigSchema {
  try {
    const configFile = getConfigFile();
    if (existsSync(configFile)) {
      const content = readFileSync(configFile, 'utf-8');
      const parsed = JSON.parse(content) as Partial<ConfigSchema>;
      return { ...DEFAULT_CONFIG, ...parsed };
    }
  } catch {
    // Ignore parse errors, return defaults
  }
  return { ...DEFAULT_CONFIG };
}

function writeConfig(config: ConfigSchema): void {
  ensureConfigDir();
  const configFile = getConfigFile();
  writeFileSync(configFile, JSON.stringify(config, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });
  chmodSync(configFile, 0o600);
}

export function getCredentialSource(): CredentialSource {
  if (getEnvCredentials()) {
    return 'env';
  }
  if (hasCompleteCredentials(readConfig().credentials)) {
    return 'file';
  }
  return 'none';
}

export function getCredentials(): ApiCredentials | undefined {
  return getEnvCredentials() ?? readConfig().credentials;
}

export function setCredentials(credentials: ApiCredentials): void {
  const config = readConfig();
  config.credentials = credentials;
  writeConfig(config);
}

export function clearCredentials(): void {
  const config = readConfig();
  delete config.credentials;
  writeConfig(config);
}

export function isAuthenticated(): boolean {
  return hasCompleteCredentials(getCredentials());
}

export function isSandboxMode(): boolean {
  return getEnvSandbox() ?? readConfig().sandbox;
}

export function setSandboxMode(enabled: boolean): void {
  const config = readConfig();
  config.sandbox = enabled;
  writeConfig(config);
}

export function getDefaultOutput(): 'table' | 'json' {
  return readConfig().defaultOutput;
}

export function setDefaultOutput(format: 'table' | 'json'): void {
  const config = readConfig();
  config.defaultOutput = format;
  writeConfig(config);
}

export function getConfigPath(): string {
  return getConfigFile();
}

export function getAllConfig(): ConfigSchema {
  return readConfig();
}

export function setConfigValue(key: string, value: string | boolean): void {
  const config = readConfig();

  if (key === 'sandbox') {
    if (value === true || value === 'true') {
      config.sandbox = true;
    } else if (value === false || value === 'false') {
      config.sandbox = false;
    } else {
      throw new Error('Invalid sandbox value. Use "true" or "false".');
    }
  } else if (key === 'defaultOutput') {
    if (value === 'table' || value === 'json') {
      config.defaultOutput = value;
    } else {
      throw new Error('Invalid output format. Use "table" or "json".');
    }
  } else {
    throw new Error(`Unknown config key: ${key}`);
  }

  writeConfig(config);
}

export function getConfigValue(key: string): string | boolean | undefined {
  const config = readConfig();
  const credentials = getCredentials();

  if (key === 'sandbox') {
    return isSandboxMode();
  } else if (key === 'defaultOutput') {
    return config.defaultOutput;
  } else if (key === 'credentials.apiUser') {
    return credentials?.apiUser;
  } else if (key === 'credentials.userName') {
    return credentials?.userName;
  } else if (key === 'credentials.clientIp') {
    return credentials?.clientIp;
  }
  throw new Error(`Unknown config key: ${key}`);
}
