import chalk from 'chalk';
import { Command } from 'commander';
import { getClient } from '../../lib/api/client.js';
import { getWhoisGuardList } from '../../lib/api/whoisguard.js';
import {
  formatDate,
  isJsonOutput,
  output,
  type OutputOptions,
  outputTable,
  statusBadge,
} from '../../lib/output.js';
import { handleError, parseIntOption } from '../../utils/errors.js';
import { withSpinner } from '../../utils/spinner.js';

export const listCommand = new Command('list')
  .description('List WhoisGuard subscriptions')
  .option('--json', 'Output as JSON')
  .option('--page <n>', 'Page number', '1')
  .option('--page-size <n>', 'Results per page', '20')
  .action(async (options: OutputOptions & { page: string; pageSize: string }) => {
    try {
      const page = parseIntOption(options.page, 'Page', { min: 1 });
      const pageSize = parseIntOption(options.pageSize, 'Page size', { min: 1, max: 100 });
      const jsonOutput = isJsonOutput(options);

      const client = getClient();

      const result = await withSpinner('Fetching WhoisGuard subscriptions...', async () => {
        return getWhoisGuardList(client, { page, pageSize });
      });

      if (result.items.length === 0) {
        if (jsonOutput) {
          output([], { ...options, json: true });
        } else {
          console.log(chalk.dim('No WhoisGuard subscriptions found.'));
        }
        return;
      }

      if (jsonOutput) {
        output(result.items, { ...options, json: true });
      } else {
        outputTable(
          ['ID', 'Domain', 'Status', 'Enabled', 'Expires'],
          result.items.map((item) => [
            chalk.dim(item.id),
            item.domainName || chalk.dim('(unassigned)'),
            statusBadge(item.status),
            statusBadge(item.enabled, 'Yes', 'No'),
            formatDate(item.expireDate),
          ]),
        );

        console.log();
        console.log(chalk.dim(`Total: ${result.totalItems} subscription(s)`));
      }
    } catch (error) {
      handleError(error);
    }
  });
