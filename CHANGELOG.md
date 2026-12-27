# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.0] - 2026-12-27

### Added

- **Credential Storage Hardening** ([ADR 0001](docs/adr/0001-credential-hardening.md)):
  - Config directory is now created/enforced with `0700` permissions, and `config.json` is written with `0600` permissions and unconditionally `chmod 600`'d on every write
  - Environment-variable credential override via `NAMECHEAP_API_USER`, `NAMECHEAP_API_KEY`, `NAMECHEAP_USERNAME`, and `NAMECHEAP_CLIENT_IP` (all four must be set; partial sets fall back to `config.json` without mixing)
  - Optional `NAMECHEAP_SANDBOX` (`true`/`1` or `false`/`0`) override to switch environments without modifying `config.json`
  - `auth status`, `auth logout`, `auth login`, and `config list` report when credentials are loaded from environment variables
- **CLI Options**:
  - Added `-y, --yes` to `domains contacts set` for non-interactive updates with `--file`
  - Added `--homebrew` to `completions uninstall` and `completions path`

### Fixed

- **API Wire-Format Parity** (verified against `namecheap/go-namecheap-sdk`):
  - `domains.reactivate` now sends `YearsToAdd` instead of `Years`
  - `domains.getInfo` parses `Whoisguard/ID` as a child element and handles tri-state `Enabled` (`True`/`False`/`NotAlloted`)
  - `domains.dns.getEmailForwarding` reads the forwarding destination from element text (`#text`) instead of an attribute
  - `domains.dns.setHosts` now throws when `IsSuccess="false"` despite `Status="OK"`
  - `users.address.getInfo` reads `AddressId`, `AddressName`, and `Default_YN` from child elements; `users.address.delete` handles lowercase `Username`
  - `users.changePassword`, `users.create`, and `users.login` send passwords in HTTP `POST` form bodies rather than `GET` query strings
  - `users.changePassword`, `users.createaddfundsrequest`, `users.getAddFundsStatus`, and `users.login` handle official response attribute casing (`UserID`, `TokenID`, `TransactionID`, `Username`)
  - `whoisguard.getList` reads sibling `<Paging>`, parses `Expires` / `Status`-derived enabled state, and `findWhoisGuardByDomain()` paginates past the first 100 items
  - `parseApiResponse()` now throws a descriptive error on non-API HTML/malformed XML responses, and boolean XML parsing handles PascalCase `"True"`/`"False"` and `"1"`/`"0"`
- **JSON Output & `defaultOutput`**:
  - Fixed `dns list --json` printing trailing `Total:` text after JSON output
  - Fixed `domains contacts --type auxbilling --json` outputting `undefined`
  - Commands now honour `config set defaultOutput json`, emit `[]` for empty list results, and suppress human-readable headers/warnings in JSON mode
  - `uninstall --json` returns a consistent `{ dryRun: false, removed: [], failed: [] }` schema when nothing is present
- **Validation & Exit Codes**:
  - Strict integer/number validation for `--page`, `--page-size`, `--years`, `--ttl`, `--mx-pref`, and `--amount`
  - `config set sandbox <value>` rejects invalid values instead of coercing them to `false`
  - `users/*` and `address/*` mutations check `result.success` and set non-zero exit codes on failure (including `users login --json`)
  - `auth login` surfaces structured `ApiError` suggestions and rejects partial `--api-user`/`--api-key` flags
  - `domains list` displays total domain count instead of current page count; `updateDnsRecord()` throws if record ID is not found
  - Fixed Zsh completion single-quote escaping and `local -a` scoping
  - Fixed `README.md` documenting `config set output json` instead of `defaultOutput`
- **CI / Tooling**:
  - `bun run lint` now performs a read-only ESLint check instead of auto-fixing in CI (`bun run lint:fix` added for auto-fix), workflows use `--frozen-lockfile` and minimal `permissions: { contents: read }`, and all 18 ESLint warnings have been resolved

## [0.2.1] - 2026-10-10

### Changed

- **npm releases**: Published from GitHub Actions with npm trusted publishing (OIDC) and provenance; no npm token involved. 0.2.0 was only released on GitHub.
- `repository.url` casing now matches `HelgeSverre/namecheap-cli`

## [0.2.0] - 2026-10-10

### Changed

- **Node.js 22.12+ required**: `commander` 15 and `chalk` 6 require Node.js 22.12 or newer (Node 18 and 20 are end-of-life); `engines` updated accordingly
- **Dependencies**: Updated to latest releases
  - `commander` 14 → 15, `chalk` 5 → 6, `@inquirer/prompts` 8.7, `fast-xml-parser` 5.11, `ora` 9.4, `tldts` 7.4
  - Dev: `eslint` / `@eslint/js` 9 → 10, `typescript` 5.9 → 6.0, `typescript-eslint` 8.71, `prettier` 3.9, `@types/bun` 1.4; added `@types/update-notifier`
  - TypeScript stays on 6.0: `typescript-eslint` does not support TypeScript 7 yet
  - Docs site: `vue` 3.5.43

- **Domain Parsing**: Added `tldts` library for proper public suffix domain parsing
  - Correctly handles multi-part TLDs like `.co.uk`, `.com.au`
  - Automatically strips subdomains (e.g., `www.example.com` → `example.com`)
  - Centralized parsing in `src/utils/domain.ts`

- **Error Handling**: Replaced stringly-typed API errors with structured `ApiError` class
  - `ApiError.errors[]` contains structured error codes and messages
  - Better error formatting in CLI output
  - Consistent error handling across all API modules

- **API Consistency**: 
  - `users.ts` now uses `NamecheapClient.handleResponse()` like other modules
  - Standardized WhoisGuard parameter naming to `WhoisguardID`

### Fixed

- **Update Check**: The update notifier now uses the CLI's own package name and version instead of reading `package.json` from the current working directory (which checked for updates to whatever project you ran it in)
- **Version**: `namecheap --version` is read from `package.json` instead of a hard-coded string
- **Test Isolation**: The test suite no longer reads or writes the real `~/.config/namecheap-cli/config.json` or real shell completion files; a preload redirects `HOME` and the config directory to a temp sandbox (previously a test run could wipe stored credentials)
- **Config Location**: `NAMECHEAP_CLI_CONFIG_DIR` overrides the config directory (default `~/.config/namecheap-cli`)
- **DNS MX Records** ([#4](https://github.com/HelgeSverre/namecheap-cli/issues/4)): `dns add/set/rm` now send `EmailType` to `namecheap.domains.dns.setHosts`
  - `EmailType=MX` is sent whenever the record list contains an MX record, so Namecheap no longer silently drops MX records
  - Otherwise the domain's existing email type (FWD, MXE, OX, GMAIL) is read from `getHosts` and preserved instead of being reset
  - New `--email-type` option on `dns add` to set it explicitly
- **IP Validation**: Now properly rejects invalid IPs like `999.999.999.999` and accepts IPv6 shorthand like `::1`
- **Date Formatting**: `formatDate()` properly handles invalid date strings

### Added

- **Uninstall** ([#3](https://github.com/HelgeSverre/namecheap-cli/issues/3)): `namecheap uninstall` removes stored config/credentials, installed shell completions (user and Homebrew locations) and the update-check cache
  - Lists what will be removed and asks for confirmation; `--force`/`--yes` skips it, `--dry-run` previews, `--json` for scripts
  - Refuses to delete without confirmation in non-interactive shells
  - Prints the command to remove the package itself for npm, bun, pnpm, yarn or a standalone binary
- **Test Coverage**: Added 97 new tests (379 → 476 total)
  - `tests/lib/api/ns.test.ts` - Nameserver API tests
  - `tests/lib/api/whoisguard.test.ts` - WhoisGuard API tests
  - `tests/lib/api/users.test.ts` - Users API tests
  - `tests/utils/domain.test.ts` - Domain parsing tests

## [0.1.0] - 2026-01-21

### Installation

- Published to npm as `namecheap-cli`
- Global installation via npm, yarn, pnpm, or bun
- Run without installing using npx or bunx
- Requires Node.js 18.0.0 or higher

### Added

- **Shell Completions**
  - `completions bash` - Bash completion script
  - `completions zsh` - Zsh completion script
  - `completions fish` - Fish completion script

- **Authentication**
  - `auth login` - Interactive authentication with Namecheap API
  - `auth logout` - Clear stored credentials
  - `auth status` - Check current authentication status

- **Configuration**
  - `config list` - Display all configuration settings
  - `config get <key>` - Get a specific config value
  - `config set <key> <value>` - Set a config value
  - `config path` - Show config file location
  - Support for sandbox mode toggle
  - Configurable default output format (table/json)

- **Domain Management**
  - `domains list` - List all domains with expiry and status
  - `domains info <domain>` - Get detailed domain information
  - `domains check <domain>` - Check domain availability
  - `domains lock <domain>` - Enable registrar lock
  - `domains unlock <domain>` - Disable registrar lock
  - `domains register <domain>` - Register new domains
  - `domains renew <domain>` - Renew existing domains
  - `domains reactivate <domain>` - Reactivate expired domains
  - `domains contacts <domain>` - View and update domain contacts

- **DNS Management**
  - `dns list <domain>` - List all DNS records
  - `dns add <domain>` - Add DNS records (interactive)
  - `dns set <domain>` - Update existing DNS records
  - `dns rm <domain>` - Delete DNS records
  - `dns email list <domain>` - List email forwarding rules
  - `dns email add <domain>` - Add email forwarding
  - `dns email rm <domain> <mailbox>` - Remove email forwarding

- **Nameserver Management**
  - `ns list <domain>` - List current nameservers
  - `ns set <domain> <ns...>` - Set custom nameservers
  - `ns reset <domain>` - Reset to Namecheap defaults
  - `ns create <domain> <ns> <ip>` - Create child nameserver
  - `ns delete <domain> <ns>` - Delete child nameserver
  - `ns info <domain> <ns>` - Get nameserver details
  - `ns update <domain> <ns> <ip>` - Update nameserver IP

- **Account**
  - `users balances` - Display account balances
  - `users pricing <action> [tld]` - Get domain pricing

- **WhoisGuard**
  - `whoisguard list` - List WhoisGuard subscriptions
  - `whoisguard enable <domain>` - Enable domain privacy
  - `whoisguard disable <domain>` - Disable domain privacy
  - `whoisguard allot <id> <domain>` - Assign WhoisGuard to domain
  - `whoisguard unallot <id>` - Remove WhoisGuard from domain
  - `whoisguard renew <id>` - Renew WhoisGuard subscription

- **Output Options**
  - Table output with colored status indicators
  - JSON output with `--json` flag
  - Loading spinners for async operations

- **Error Handling**
  - User-friendly error messages for common API errors
  - Helpful suggestions for fixing issues
  - Validation for domain names and IP addresses

### Infrastructure

- Built with Bun runtime
- Uses Commander.js for CLI framework
- Uses fast-xml-parser for API response parsing
- Supports both production and sandbox Namecheap API endpoints
- Comprehensive test suite with Bun test runner
- Full TypeScript support with strict type checking
- ESLint and Prettier for code quality
- Automated CI/CD with GitHub Actions
