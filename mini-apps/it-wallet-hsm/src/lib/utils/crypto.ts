import type { LocalKeySigner, Signer } from '@pagopa/io-react-native-wallet';

import { Buffer } from '@craftzdog/react-native-buffer';
import { SIGNER } from '@io-app-it-wallet/io-react-native-iso18013-hsm';
import { getPublicKeyFixed, sign } from '@pagopa/io-react-native-crypto';
import { thumbprint } from '@pagopa/io-react-native-jwt';

import type { HsmCrypto } from './hsmCrypto';
import type { CredentialKey } from './itwTypesUtils';

import { derSignatureToRaw, formatRawSignature } from './ecdsa';
import { requestRemotePin } from './pinPrompt';

/**
 * Constant for the keytag used for the WIA key.
 * It gets regenerated every time it's needed.
 */
export const WIA_KEYTAG = 'HSM_WIA_KEYTAG';

/**
 * Constant for the keytag used for the DPOP key.
 * It gets regenerated every time it's needed.
 */
export const DPOP_KEYTAG = 'HSM_DPOP_KEYTAG';

/**
 * Creates a local {@link LocalKeySigner} bound to a key pair stored in the device's keystore.
 * The key pair must already exist and is identified by its keytag.
 * @param keyTag - The keytag of the key pair
 * @returns the signer
 */
export const createLocalSignerFor = (keyTag: string): LocalKeySigner => ({
  async getPublicKey() {
    const jwk = await getPublicKeyFixed(keyTag);
    // Keys in the keystore are not stored with a KID, so the thumbprint of the public key is used.
    return { ...jwk, kid: await thumbprint(jwk) };
  },
  keyTag,
  kind: 'LOCAL',
  // `io-react-native-crypto` signs only strings, thus binary data is signed by the ISO 18013 signer.
  // The former returns DER signatures, the latter raw ones: each is converted only when the other representation is requested.
  sign: async (value, options) => {
    if (options?.encoding === 'base64') {
      return formatRawSignature(
        Buffer.from(await SIGNER.signWithKeyTag(value, keyTag), 'base64'),
        options.format
      );
    }
    const signature = await sign(value, keyTag);
    return options?.format === 'raw'
      ? derSignatureToRaw(Buffer.from(signature, 'base64'))
      : signature;
  }
});

/**
 * Creates the {@link Signer} bound to a credential key.
 * Remote keys ask the user for the Remote WSCD PIN when the first signature is needed.
 * @param credentialKey - The key bound to the credential
 * @param xUserId - The user identifier sent as `x-user-id` to the Wallet Provider
 * @param hsmCrypto - The Remote WSCD implementation
 * @returns the signer
 */
export const createCredentialSigner = (
  credentialKey: CredentialKey,
  xUserId: string,
  hsmCrypto: HsmCrypto
): Signer =>
  credentialKey.remoteKey !== undefined
    ? hsmCrypto.createRemoteSignerFor(
        credentialKey.remoteKey,
        () => requestRemotePin(),
        xUserId
      )
    : createLocalSignerFor(credentialKey.keyTag);
