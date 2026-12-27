import { Command } from 'commander';
import { clearClient } from '../../lib/api/client.js';
import {
  clearCredentials,
  CREDENTIAL_ENV_VARS,
  getCredentialSource,
  isAuthenticated,
} from '../../lib/config.js';
import { success, warning } from '../../lib/output.js';
import { handleError } from '../../utils/errors.js';

export const logoutCommand = new Command('logout')
  .description('Clear stored authentication credentials')
  .action(async () => {
    try {
      if (!isAuthenticated()) {
        warning('Not currently authenticated');
        return;
      }

      const source = getCredentialSource();
      clearCredentials();
      clearClient();
      success('Successfully logged out');

      if (source === 'env') {
        warning(
          `Credentials are still active via environment variables (${CREDENTIAL_ENV_VARS.join(', ')}). Unset them in your shell to fully log out.`,
        );
      }
    } catch (error) {
      handleError(error);
    }
  });
