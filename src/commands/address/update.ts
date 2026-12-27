import { Command } from 'commander';
import { getClient } from '../../lib/api/client.js';
import { updateAddress } from '../../lib/api/address.js';
import { error as outputError, isJsonOutput, output, success } from '../../lib/output.js';
import { handleError } from '../../utils/errors.js';
import { withSpinner } from '../../utils/spinner.js';
import {
  addAddressMutationOptions,
  toAddressInput,
  type AddressMutationOptions,
} from './shared.js';

export const updateCommand = addAddressMutationOptions(
  new Command('update')
    .description('Update an existing address')
    .argument('<id>', 'Address ID to update'),
).action(async (id: string, options: AddressMutationOptions) => {
  try {
    const client = getClient();
    const input = toAddressInput(options);

    const result = await withSpinner('Updating address...', async () => {
      return updateAddress(client, id, input);
    });

    if (!result.success) {
      process.exitCode = 1;
    }

    if (isJsonOutput(options)) {
      output(result, { ...options, json: true });
    } else if (result.success) {
      success(`Address "${result.addressName}" (ID ${result.addressId}) updated`);
    } else {
      outputError(`Failed to update address ${id}`);
    }
  } catch (error) {
    handleError(error);
  }
});
