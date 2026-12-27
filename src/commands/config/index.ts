import chalk from 'chalk';
import { Command } from 'commander';
import {
  getAllConfig,
  getConfigPath,
  getConfigValue,
  getCredentials,
  getCredentialSource,
  isSandboxMode,
  setConfigValue,
} from '../../lib/config.js';
import { isJsonOutput, outputJson, success, type OutputOptions } from '../../lib/output.js';
import { handleError } from '../../utils/errors.js';

const getCommand = new Command('get')
  .description('Get a configuration value')
  .argument(
    '<key>',
    'Configuration key (sandbox, defaultOutput, credentials.apiUser, credentials.userName, credentials.clientIp)',
  )
  .action((key: string) => {
    try {
      const value = getConfigValue(key);
      if (value !== undefined) {
        console.log(String(value));
      }
    } catch (error) {
      handleError(error);
    }
  });

const setCommand = new Command('set')
  .description('Set a configuration value')
  .argument('<key>', 'Configuration key (sandbox, defaultOutput)')
  .argument('<value>', 'Value to set')
  .action((key: string, value: string) => {
    try {
      setConfigValue(key, value);
      success(`Set ${key} = ${value}`);
    } catch (error) {
      handleError(error);
    }
  });

const listCommand = new Command('list')
  .description('List all configuration values')
  .option('--json', 'Output as JSON')
  .action((options: OutputOptions) => {
    try {
      const config = getAllConfig();
      const source = getCredentialSource();
      const activeCredentials = source === 'env' ? getCredentials() : config.credentials;
      const effectiveSandbox =
        process.env.NAMECHEAP_SANDBOX !== undefined ? isSandboxMode() : config.sandbox;

      if (isJsonOutput(options)) {
        outputJson({
          ...config,
          sandbox: effectiveSandbox,
          configPath: getConfigPath(),
          ...(source === 'env' ? { credentialSource: 'env' } : {}),
          // Don't expose API key in JSON output
          credentials: activeCredentials
            ? {
                apiUser: activeCredentials.apiUser,
                userName: activeCredentials.userName,
                clientIp: activeCredentials.clientIp,
                apiKey: '***hidden***',
              }
            : undefined,
        });
        return;
      }

      console.log();
      console.log(chalk.bold('Configuration'));
      console.log();
      console.log(`  ${chalk.dim('Config file:')} ${getConfigPath()}`);
      console.log();
      console.log(
        `  ${chalk.dim('sandbox:')}       ${effectiveSandbox}${
          process.env.NAMECHEAP_SANDBOX !== undefined ? chalk.dim(' (from NAMECHEAP_SANDBOX)') : ''
        }`,
      );
      console.log(`  ${chalk.dim('defaultOutput:')} ${config.defaultOutput}`);

      if (activeCredentials) {
        console.log();
        console.log(chalk.dim(source === 'env' ? 'Credentials (from environment)' : 'Credentials'));
        console.log(`  ${chalk.dim('apiUser:')}  ${activeCredentials.apiUser}`);
        console.log(`  ${chalk.dim('userName:')} ${activeCredentials.userName}`);
        console.log(`  ${chalk.dim('clientIp:')} ${activeCredentials.clientIp}`);
        console.log(`  ${chalk.dim('apiKey:')}   ***hidden***`);
      }

      console.log();
    } catch (error) {
      handleError(error);
    }
  });

const pathCommand = new Command('path')
  .description('Show the configuration file path')
  .action(() => {
    console.log(getConfigPath());
  });

export const configCommand = new Command('config')
  .description('Manage CLI configuration')
  .addCommand(getCommand)
  .addCommand(setCommand)
  .addCommand(listCommand)
  .addCommand(pathCommand);
