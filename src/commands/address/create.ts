import { Command } from 'commander';
import { getClient } from '../../lib/api/client.js';
import { createAddress } from '../../lib/api/address.js';
import { error as outputError, isJsonOutput, output, success } from '../../lib/output.js';
import { handleError } from '../../utils/errors.js';
import { withSpinner } from '../../utils/spinner.js';
import {
  addAddressMutationOptions,
  toAddressInput,
  type AddressMutationOptions,
} from './shared.js';

export const createCommand = addAddressMutationOptions(
  new Command('create').description('Create a new address'),
).action(async (options: AddressMutationOptions) => {
  try {
    const client = getClient();
    const input = toAddressInput(options);

    const result = await withSpinner('Creating address...', async () => {
      return createAddress(client, input);
    });

    if (!result.success) {
      process.exitCode = 1;
    }

    if (isJsonOutput(options)) {
      output(result, { ...options, json: true });
    } else if (result.success) {
      success(`Address "${result.addressName}" created with ID ${result.addressId}`);
    } else {
      outputError('Failed to create address');
    }
  } catch (error) {
    handleError(error);
  }
});
