# 0001: Credential storage hardening

## Status

Accepted

## Context

Credential handling in `src/lib/config.ts` had two security gaps:

- `writeConfig()` wrote `config.json` (containing the plaintext Namecheap
  `ApiKey`) with default `fs.writeFileSync` permissions (`0o666` minus umask,
  typically `0o644`) — readable by any local user.
- `~/.config/namecheap-cli` was created with default `mkdirSync` permissions
  (`0o777` minus umask, typically `0o755`) — listable/traversable by any local
  user.
- Credentials had only one source: `config.json` on disk. There was no way to
  inject them via environment variables for CI, containers, or secret managers
  (such as 1Password) without writing secrets to disk.

## Decision

1. **File and directory permissions**:
   - `ensureConfigDir()` creates the config directory with mode `0o700`, and
     enforces `0o700` via `chmodSync` on newly created directories as well as
     pre-existing default `~/.config/namecheap-cli` directories (avoiding
     mutating permissions on an existing custom `NAMECHEAP_CLI_CONFIG_DIR`
     that may be shared with other files).
   - `writeConfig()` passes `{ mode: 0o600 }` to `writeFileSync` (avoiding a
     TOCTOU window on first creation) and calls `chmodSync(configFile, 0o600)`
     after every write unconditionally (tightening pre-existing looser
     `config.json` files created by older versions).

2. **Environment-variable override**:
   - `getCredentials()` checks `NAMECHEAP_API_USER`, `NAMECHEAP_API_KEY`,
     `NAMECHEAP_USERNAME`, and `NAMECHEAP_CLIENT_IP` first. All four must be
     non-empty — no partial mixing with `config.json` — otherwise it falls back
     to `config.json`.
   - `isSandboxMode()` additionally honours an optional `NAMECHEAP_SANDBOX`
     (`true`/`1` or `false`/`0`) override so CI and secret-manager workflows
     can target sandbox or production without modifying `config.json`.
   - `getCredentialSource()` exposes whether active credentials come from
     `'env'`, `'file'`, or `'none'` so `auth status` and `auth logout` accurately
     communicate env-var overrides to the user.
   - This approach adds zero dependencies, follows standard CLI conventions,
     and works uniformly across CI, containers, and secret managers where no
     OS keychain exists. `namecheap auth login` continues to write to
     `config.json` for interactive use; environment variables are purely an
     opt-in override for non-interactive contexts.

## Consequences

- Existing `config.json` files (and default config directories) created by older
  versions get their permissions corrected the next time any command writes
  config (e.g. `auth login`, `config set`) — not on reads. Users on multi-user
  machines relying on file permissions for protection should re-run a
  config-writing command once after upgrading, or run
  `chmod 700 ~/.config/namecheap-cli && chmod 600 ~/.config/namecheap-cli/config.json`
  manually.
- On Windows, POSIX mode bits are largely ignored by the OS; filesystem ACLs
  on `%USERPROFILE%` govern access instead.
- No migration is needed for the env-var path — it is purely additive and
  opt-in.
- OS-keychain support remains a future option if env vars prove insufficient,
  but is out of scope here.
