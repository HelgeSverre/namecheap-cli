import { confirm } from '@inquirer/prompts';
import chalk from 'chalk';
import { Command } from 'commander';
import { readFileSync } from 'node:fs';
import { getClient } from '../../lib/api/client.js';
import {
  checkDomainAvailability,
  type ContactInfo,
  registerDomain,
  type RegisterDomainOptions,
} from '../../lib/api/domains.js';
import { isJsonOutput, output, type OutputOptions, success } from '../../lib/output.js';
import {
  handleError,
  parseIntOption,
  validateDomain,
  ValidationError,
} from '../../utils/errors.js';
import { promptContactInfo } from '../../utils/prompts.js';
import { withSpinner } from '../../utils/spinner.js';

export const registerCommand = new Command('register')
  .description('Register a new domain')
  .argument('<domain>', 'Domain to register (e.g., example.com)')
  .option('--years <n>', 'Registration period (1-10)', '1')
  .option('--nameservers <ns1,ns2>', 'Custom nameservers (comma-separated)')
  .option('--no-whoisguard', 'Disable WhoisGuard')
  .option('--promo-code <code>', 'Promotional code')
  .option('--contact-file <path>', 'JSON file with contact info')
  .option('--dry-run', 'Check availability and price without registering')
  .option('--json', 'Output as JSON')
  .option('-y, --yes', 'Skip confirmation prompts')
  .action(
    async (
      domain: string,
      options: OutputOptions & {
        years: string;
        nameservers?: string;
        whoisguard: boolean;
        promoCode?: string;
        contactFile?: string;
        dryRun?: boolean;
        yes?: boolean;
      },
    ) => {
      try {
        validateDomain(domain);

        const years = parseIntOption(options.years, 'Years', { min: 1, max: 10 });
        const jsonOutput = isJsonOutput(options);

        const client = getClient();

        // Check availability first
        const availability = await withSpinner('Checking availability...', async () => {
          return checkDomainAvailability(client, [domain]);
        });

        const domainInfo = availability[0];
        if (!domainInfo?.available) {
          if (jsonOutput) {
            output(
              {
                domain,
                available: false,
                premium: domainInfo?.premium ?? false,
                dryRun: Boolean(options.dryRun),
              },
              { ...options, json: true },
            );
          } else {
            console.log(chalk.red(`Domain ${domain} is not available for registration.`));
            if (domainInfo?.premium) {
              console.log(chalk.dim('This is a premium domain.'));
            }
          }
          process.exit(1);
        }

        if (!jsonOutput) {
          console.log(chalk.green(`Domain ${domain} is available!`));

          if (domainInfo.premium && domainInfo.premiumPrice) {
            console.log(chalk.yellow(`Premium domain price: $${domainInfo.premiumPrice}`));
          }
        }

        // Dry run - just show availability
        if (options.dryRun) {
          if (jsonOutput) {
            output({ ...domainInfo, dryRun: true }, { ...options, json: true });
          } else {
            console.log(chalk.dim('Dry run - domain not registered.'));
          }
          return;
        }

        // Build registration options
        const regOptions: RegisterDomainOptions = {
          years,
          addFreeWhoisguard: options.whoisguard,
          enableWhoisguard: options.whoisguard,
          promoCode: options.promoCode,
        };

        if (options.nameservers) {
          regOptions.nameservers = options.nameservers.split(',').map((ns) => ns.trim());
        }

        // Load contacts from file or prompt
        let contacts: { registrant: ContactInfo } | undefined;

        if (options.contactFile) {
          try {
            const contactData = JSON.parse(readFileSync(options.contactFile, 'utf-8'));
            contacts = { registrant: contactData };
          } catch (_err) {
            throw new ValidationError(`Failed to read contact file: ${options.contactFile}`);
          }
        } else if (!options.yes) {
          // Interactive contact entry
          console.log(chalk.cyan('\nEnter registrant contact information:'));

          const registrant = await promptContactInfo();
          contacts = { registrant };
        } else {
          throw new ValidationError(
            'Contact information required',
            'Use --contact-file <path> or remove -y flag for interactive mode',
          );
        }

        regOptions.contacts = contacts;

        // Confirm registration
        if (!options.yes) {
          console.log();
          console.log(chalk.cyan('Registration summary:'));
          console.log(`  Domain: ${chalk.bold(domain)}`);
          console.log(`  Years: ${years}`);
          console.log(`  WhoisGuard: ${options.whoisguard ? 'Enabled' : 'Disabled'}`);
          if (regOptions.nameservers) {
            console.log(`  Nameservers: ${regOptions.nameservers.join(', ')}`);
          }
          console.log();

          const confirmed = await confirm({
            message: 'Proceed with registration?',
            default: false,
          });

          if (!confirmed) {
            console.log(chalk.dim('Registration cancelled.'));
            return;
          }
        }

        // Register the domain
        const result = await withSpinner('Registering domain...', async () => {
          return registerDomain(client, domain, regOptions);
        });

        if (jsonOutput) {
          output(result, { ...options, json: true });
        } else {
          success(`Domain ${domain} registered successfully!`);
          console.log();
          console.log(`  Order ID: ${result.orderId}`);
          console.log(`  Domain ID: ${result.domainId}`);
          console.log(`  Charged: $${result.chargedAmount.toFixed(2)}`);
          console.log(`  WhoisGuard: ${result.whoisguardEnabled ? 'Enabled' : 'Disabled'}`);
        }
      } catch (error) {
        handleError(error);
      }
    },
  );
