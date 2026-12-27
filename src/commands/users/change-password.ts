import { Command } from 'commander';
import { getClient } from '../../lib/api/client.js';
import { changePassword } from '../../lib/api/users.js';
import {
  error as outputError,
  isJsonOutput,
  output,
  success,
  type OutputOptions,
} from '../../lib/output.js';
import { handleError, ValidationError } from '../../utils/errors.js';
import { withSpinner } from '../../utils/spinner.js';

interface ChangePasswordOptions extends OutputOptions {
  oldPassword?: string;
  newPassword: string;
  resetCode?: string;
}

export const changePasswordCommand = new Command('change-password')
  .description('Change user password')
  .requiredOption('--new-password <password>', 'New password')
  .option('--old-password <password>', 'Current password (for standard flow)')
  .option('--reset-code <code>', 'Password reset code (for reset flow)')
  .option('--json', 'Output as JSON')
  .action(async (options: ChangePasswordOptions) => {
    try {
      const { oldPassword, resetCode, newPassword } = options;

      if (!oldPassword && !resetCode) {
        throw new ValidationError(
          'Either --old-password or --reset-code is required',
          'Use --old-password for standard password change, or --reset-code if you have a reset code',
        );
      }

      if (oldPassword && resetCode) {
        throw new ValidationError(
          'Cannot use both --old-password and --reset-code',
          'Use only one of these options',
        );
      }

      const client = getClient();

      const result = await withSpinner('Changing password...', async () => {
        if (oldPassword) {
          return changePassword(client, { oldPassword, newPassword });
        }
        return changePassword(client, { resetCode: resetCode ?? '', newPassword });
      });

      if (!result.success) {
        process.exitCode = 1;
      }

      if (isJsonOutput(options)) {
        output(result, { ...options, json: true });
      } else if (result.success) {
        success(`Password changed successfully (User ID: ${result.userId})`);
      } else {
        outputError('Failed to change password');
      }
    } catch (error) {
      handleError(error);
    }
  });
