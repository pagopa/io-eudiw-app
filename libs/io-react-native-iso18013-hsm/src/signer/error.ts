import z from 'zod';

import { GenericModuleErrorSchema } from '../schema';

/**
 * Error codes which the SIGNER module uses to reject a promise.
 */
const ModuleErrorCodesSchema = z.enum([
  'KEY_NOT_FOUND',
  'KEY_NOT_HARDWARE_BACKED',
  'SIGN_ERROR'
]);

export type ModuleErrorCodes = z.infer<typeof ModuleErrorCodesSchema>;

/**
 * Schema which can be used to parse a rejected promise error by the SIGNER module.
 */
export const ModuleErrorSchema = GenericModuleErrorSchema(
  ModuleErrorCodesSchema
);

export type ModuleError = z.infer<typeof ModuleErrorSchema>;
