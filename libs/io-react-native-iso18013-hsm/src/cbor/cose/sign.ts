import type { PublicKey } from '@pagopa/io-react-native-crypto';

import { IoReactNativeCborHsm } from '..';

/**
 * First step of the COSE-Sign1 creation. The SDK doesn't sign the payload, which must be signed by an external signer (e.g. a remote HSM).
 * Computes the data to be signed, which is the CBOR encoded COSE Sig_structure of the payload with the ES256 algorithm
 * in the protected header, thus it must be signed with ECDSA P-256 with SHA-256.
 * The signature must then be provided to {@link generateSign1} along with the same payload.
 *
 * @param data - The base64 or base64url encoded payload to sign
 * @throws {ModuleError} in case of failure which can be parsed with {@link ModuleErrorSchema}
 * @returns The base64 encoded data to be signed
 */
export const prepareSign1 = async (data: string): Promise<string> =>
  await IoReactNativeCborHsm.prepareSign1(data);

/**
 * Second step of the COSE-Sign1 creation.
 * Creates a COSE-Sign1 object, which includes the payload, from the signature computed over the data returned by {@link prepareSign1}.
 *
 * @param data - The same base64 or base64url encoded payload provided to {@link prepareSign1}
 * @param signature - The base64 or base64url encoded ES256 signature, either in raw (r||s) or DER representation
 * @throws {ModuleError} in case of failure which can be parsed with {@link ModuleErrorSchema}
 * @returns The COSE-Sign1 object in base64 encoding
 */
export const generateSign1 = async (
  data: string,
  signature: string
): Promise<string> => await IoReactNativeCborHsm.generateSign1(data, signature);

/**
 * Verifies a COSE-Sign1 object with the provided public key
 *
 * @param data - The COSE-Sign1 object in base64 or base64url encoding
 * @param publicKey - The public key in JWK format
 * @throws {ModuleError} in case of failure which can be parsed with {@link ModuleErrorSchema}
 * @returns true if the signature is valid, false otherwise
 */
export const verify = async (
  data: string,
  publicKey: PublicKey
): Promise<boolean> => await IoReactNativeCborHsm.verify(data, publicKey);
