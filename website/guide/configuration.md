# Configuration

## Config Commands

Manage your CLI configuration with the `config` command group:

```bash
namecheap config list              # Show all config values
namecheap config get <key>         # Get a specific value
namecheap config set <key> <value> # Set a value
namecheap config path              # Show the config file path
```

## Config Options

| Option | Values | Description |
|---|---|---|
| `sandbox` | `true` / `false` | Use the sandbox API for testing |
| `defaultOutput` | `table` / `json` | Default output format |

## Output Formats

### Table Output (Default)

By default, all commands display results in a formatted table:

```bash
namecheap domains list
```

### JSON Output

Add the `--json` flag to any command to get JSON output instead:

```bash
namecheap domains list --json
```

### Setting the Default Format

If you prefer JSON output by default, set it in the config:

```bash
namecheap config set defaultOutput json
```

You can still override the default with the `--json` flag on individual commands.

## Sandbox Mode

Namecheap provides a sandbox environment for testing API calls without affecting your production account.

### Enable Sandbox Mode

```bash
namecheap config set sandbox true
```

### Authenticate with Sandbox Credentials

After enabling sandbox mode, authenticate with your sandbox account credentials:

```bash
namecheap auth login
```

::: tip
Sandbox credentials are separate from your production credentials. Create a sandbox account at [sandbox.namecheap.com](https://www.sandbox.namecheap.com).
:::

### Test Commands

Once authenticated, all commands will use the sandbox API:

```bash
namecheap domains list
```

### Disable Sandbox Mode

To switch back to production:

```bash
namecheap config set sandbox false
```

## Environment Variables

For CI pipelines, containers, or secret managers (such as 1Password), you can inject credentials via environment variables without writing secrets to disk:

| Variable | Description |
|---|---|
| `NAMECHEAP_API_USER` | Namecheap API username |
| `NAMECHEAP_API_KEY` | Namecheap API key |
| `NAMECHEAP_USERNAME` | Namecheap account username |
| `NAMECHEAP_CLIENT_IP` | Whitelisted client IP address |
| `NAMECHEAP_SANDBOX` | Optional (`true`/`false` or `1`/`0`) to override sandbox mode |
| `NAMECHEAP_CLI_CONFIG_DIR` | Optional directory override for `config.json` |

All four credential variables must be set together — partial sets are ignored and fall back to `config.json`.

::: info
When storing credentials locally via `namecheap auth login`, `~/.config/namecheap-cli` is created with `0700` permissions and `config.json` is written with `0600` permissions (owner read/write only).
:::
