import { confirm } from '@inquirer/prompts';
import chalk from 'chalk';
import { Command } from 'commander';
import { getClient } from '../../lib/api/client.js';
import { getDomainInfo, renewDomain } from '../../lib/api/domains.js';
import { formatDate, isJsonOutput, output, type OutputOptions, success } from '../../lib/output.js';
import { handleError, parseIntOption, validateDomain } from '../../utils/errors.js';
import { withSpinner } from '../../utils/spinner.js';

export const renewCommand = new Command('renew')
  .description('Renew a domain')
  .argument('<domain>', 'Domain to renew')
  .option('--years <n>', 'Renewal period (1-10)', '1')
  .option('--promo-code <code>', 'Promotional code')
  .option('--json', 'Output as JSON')
  .option('-y, --yes', 'Skip confirmation')
  .action(
    async (
      domain: string,
      options: OutputOptions & {
        years: string;
        promoCode?: string;
        yes?: boolean;
      },
    ) => {
      try {
        validateDomain(domain);

        const years = parseIntOption(options.years, 'Years', { min: 1, max: 10 });
        const jsonOutput = isJsonOutput(options);

        const client = getClient();

        if (!jsonOutput || !options.yes) {
          // Get current domain info for display/confirmation
          const domainInfo = await withSpinner('Fetching domain info...', async () => {
            return getDomainInfo(client, domain);
          });

          if (!jsonOutput) {
            console.log(chalk.cyan('Domain:'), domain);
            console.log(chalk.cyan('Current expiry:'), formatDate(domainInfo.expiredDate));
            console.log(chalk.cyan('Renewal period:'), `${years} year${years > 1 ? 's' : ''}`);
            console.log();
          }
        }

        // Confirm renewal
        if (!options.yes) {
          const confirmed = await confirm({
            message: `Renew ${domain} for ${years} year${years > 1 ? 's' : ''}?`,
            default: false,
          });

          if (!confirmed) {
            console.log(chalk.dim('Renewal cancelled.'));
            return;
          }
        }

        // Renew the domain
        const result = await withSpinner('Renewing domain...', async () => {
          return renewDomain(client, domain, years, options.promoCode);
        });

        if (jsonOutput) {
          output(result, { ...options, json: true });
        } else {
          success(`Domain ${domain} renewed successfully!`);
          console.log();
          console.log(`  Order ID: ${result.orderId}`);
          console.log(`  Charged: $${result.chargedAmount.toFixed(2)}`);
          if (result.expireDate) {
            console.log(`  New expiry: ${formatDate(result.expireDate)}`);
          }
        }
      } catch (error) {
        handleError(error);
      }
    },
  );
