import chalk from 'chalk';
import { Command } from 'commander';
import { NamecheapClient } from '../../lib/api/client.js';
import { getBalances } from '../../lib/api/users.js';
import {
  getConfigPath,
  getCredentials,
  getCredentialSource,
  isAuthenticated,
  isSandboxMode,
} from '../../lib/config.js';
import { dim, error, info, outputJson, success } from '../../lib/output.js';
import { handleError } from '../../utils/errors.js';
import { withSpinner } from '../../utils/spinner.js';

export const statusCommand = new Command('status')
  .description('Check authentication status and account info')
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    try {
      const credentials = getCredentials();
      if (!isAuthenticated() || !credentials) {
        if (options.json) {
          outputJson({ authenticated: false });
        } else {
          error('Not authenticated');
          dim('Run "namecheap auth login" to authenticate');
        }
        process.exit(1);
      }

      const sandbox = isSandboxMode();
      const source = getCredentialSource();

      if (options.json) {
        // Try to get balance for full status
        let balance: { available: number; total: number; currency: string } | null = null;
        try {
          const client = new NamecheapClient(credentials, sandbox);
          const balances = await getBalances(client);
          balance = {
            available: balances.availableBalance,
            total: balances.accountBalance,
            currency: balances.currency,
          };
        } catch {
          balance = null;
        }

        outputJson({
          authenticated: true,
          source,
          user: credentials.userName,
          apiUser: credentials.apiUser,
          clientIp: credentials.clientIp,
          sandbox,
          configPath: getConfigPath(),
          balance,
        });
        return;
      }

      success('Authenticated');
      console.log();
      console.log(`  ${chalk.dim('User:')}      ${credentials.userName}`);
      console.log(`  ${chalk.dim('API User:')}  ${credentials.apiUser}`);
      console.log(`  ${chalk.dim('Client IP:')} ${credentials.clientIp}`);
      console.log(
        `  ${chalk.dim('Mode:')}      ${sandbox ? chalk.yellow('Sandbox') : chalk.green('Production')}`,
      );
      if (source === 'env') {
        console.log(`  ${chalk.dim('Source:')}    Environment variables`);
      }
      console.log();

      // Try to fetch and display account balance
      try {
        const balances = await withSpinner('Fetching account info...', async () => {
          const client = new NamecheapClient(credentials, sandbox);
          return getBalances(client);
        });

        console.log(
          `  ${chalk.dim('Balance:')}   ${balances.currency} ${balances.availableBalance.toFixed(2)}`,
        );
      } catch {
        info('Could not fetch account balance');
      }

      console.log();
      if (source === 'env') {
        dim('Credentials loaded from environment variables (NAMECHEAP_API_USER, ...)');
      } else {
        dim(`Config: ${getConfigPath()}`);
      }
    } catch (err) {
      handleError(err);
    }
  });
