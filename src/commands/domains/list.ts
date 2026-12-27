import { Command } from 'commander';
import { getClient } from '../../lib/api/client.js';
import { listDomains } from '../../lib/api/domains.js';
import {
  formatExpiry,
  isJsonOutput,
  output,
  type OutputOptions,
  statusBadge,
} from '../../lib/output.js';
import { handleError, parseIntOption } from '../../utils/errors.js';
import { withSpinner } from '../../utils/spinner.js';

export const listCommand = new Command('list')
  .description('List all domains in your account')
  .option('--json', 'Output as JSON')
  .option('--page <number>', 'Page number', '1')
  .option('--page-size <number>', 'Results per page', '20')
  .action(async (options: OutputOptions & { page: string; pageSize: string }) => {
    try {
      const page = parseIntOption(options.page, 'Page', { min: 1 });
      const pageSize = parseIntOption(options.pageSize, 'Page size', { min: 1, max: 100 });
      const jsonOutput = isJsonOutput(options);

      const client = getClient();

      const result = await withSpinner('Fetching domains...', async () => {
        return listDomains(client, { page, pageSize });
      });

      const { domains, total } = result;

      if (domains.length === 0) {
        if (jsonOutput) {
          output([], { ...options, json: true });
        } else {
          console.log('No domains found in your account.');
        }
        return;
      }

      output(domains, options, {
        headers: ['Domain', 'Expires', 'Auto-Renew', 'Locked', 'WhoisGuard', 'DNS'],
        rows: (domain: unknown) => {
          const d = domain as {
            name: string;
            expires: string;
            autoRenew: boolean;
            isLocked: boolean;
            whoisGuard: string;
            isOurDns: boolean;
          };
          return [
            d.name,
            formatExpiry(d.expires),
            statusBadge(d.autoRenew),
            statusBadge(d.isLocked, 'Locked', 'Unlocked'),
            statusBadge(d.whoisGuard === 'ENABLED', 'Enabled', 'Disabled'),
            d.isOurDns ? 'Namecheap' : 'Custom',
          ];
        },
      });

      if (!jsonOutput) {
        console.log(`\nTotal: ${total} domain(s)`);
      }
    } catch (error) {
      handleError(error);
    }
  });
