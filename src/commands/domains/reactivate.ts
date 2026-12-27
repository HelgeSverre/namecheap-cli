import { confirm } from '@inquirer/prompts';
import chalk from 'chalk';
import { Command } from 'commander';
import { getClient } from '../../lib/api/client.js';
import { reactivateDomain } from '../../lib/api/domains.js';
import { isJsonOutput, output, type OutputOptions, success } from '../../lib/output.js';
import { handleError, parseIntOption, validateDomain } from '../../utils/errors.js';
import { withSpinner } from '../../utils/spinner.js';

export const reactivateCommand = new Command('reactivate')
  .description('Reactivate an expired domain')
  .argument('<domain>', 'Domain to reactivate')
  .option('--years <n>', 'Renewal period after reactivation (1-10)', '1')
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

        if (!jsonOutput) {
          console.log(chalk.yellow('Warning:'), 'Domain reactivation may have additional fees.');
          console.log(chalk.cyan('Domain:'), domain);
          console.log(chalk.cyan('Renewal period:'), `${years} year${years > 1 ? 's' : ''}`);
          console.log();
        }

        // Confirm reactivation
        if (!options.yes) {
          const confirmed = await confirm({
            message: `Reactivate ${domain}? This will charge your account.`,
            default: false,
          });

          if (!confirmed) {
            console.log(chalk.dim('Reactivation cancelled.'));
            return;
          }
        }

        // Reactivate the domain
        const result = await withSpinner('Reactivating domain...', async () => {
          return reactivateDomain(client, domain, years, options.promoCode);
        });

        if (jsonOutput) {
          output(result, { ...options, json: true });
        } else {
          if (result.charged) {
            success(`Domain ${domain} reactivated successfully!`);
          } else {
            console.log(chalk.yellow(`Domain ${domain} reactivation initiated.`));
          }
          console.log();
          console.log(`  Order ID: ${result.orderId}`);
          console.log(`  Charged: $${result.chargedAmount.toFixed(2)}`);
        }
      } catch (error) {
        handleError(error);
      }
    },
  );
