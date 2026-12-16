import { generate, getPublicKeyFixed } from '@pagopa/io-react-native-crypto';
import { Errors } from '@pagopa/io-react-native-wallet';
import * as Crypto from 'expo-crypto';

import type { HsmCrypto, HsmCryptoContext } from './hsmCrypto';

import { selectLocalKey, setLocalKey } from '../store/debug';
import {
  selectHsmPasswordRemainingAttempts,
  selectInstanceKeyTag,
  selectIsInstanceLocked,
  selectIsWalletInstanceLocked
} from '../store/instance';
import { createLocalSignerFor } from './crypto';

/**
 * Creates a debug replacement of the Remote WSCD operations of `remoteCrypto`, with the same signatures and errors.
 * The key lives in the device keystore and its `encryptedKey` is the keytag, while the KEC is empty, thus the key is attested as a local one.
 * Every key has its own PIN, emulated with an IT-Wallet password stored in the debug slice,
 * while the attempts and the lock are shared by the keys of a wallet instance, as on the Wallet Provider.
 * @param context - Reads and updates the store
 * @returns the local implementation
 */
export const createLocalCrypto = ({
  dispatch,
  getState
}: HsmCryptoContext): HsmCrypto => {
  /**
   * @throws the same `KEY_INVALID`, `KEY_LOCKED` and `PIN_INCORRECT` errors of the Wallet Provider
   */
  const verifyPin = (keyTag: string, pin: string) => {
    const state = getState();
    const localKey = selectLocalKey(keyTag)(state);
    if (!localKey) {
      throw remoteWscdError('KEY_INVALID', 422);
    }
    if (selectIsWalletInstanceLocked(localKey.instanceKeyTag)(state)) {
      throw remoteWscdError('KEY_LOCKED', 423);
    }
    if (pin === localKey.password) {
      return localKey;
    }
    // The third consecutive wrong PIN locks the wallet instance
    const remainingAttempts = selectHsmPasswordRemainingAttempts(state) - 1;
    throw remainingAttempts > 0
      ? remoteWscdError('PIN_INCORRECT', 403, remainingAttempts)
      : remoteWscdError('KEY_LOCKED', 423);
  };

  return {
    changeRemoteKeyPin: async (remoteKey, pin, newPin) => {
      const keyTag = remoteKey.encryptedKey;
      const localKey = verifyPin(keyTag, pin);
      dispatch(
        setLocalKey({ keyTag, localKey: { ...localKey, password: newPin } })
      );
      return remoteKey;
    },
    createRemoteSignerFor: (remoteKey, getPin) => {
      let pinPromise: Promise<string> | undefined;
      const pin = () => (pinPromise ??= getPin());
      const signer = createLocalSignerFor(remoteKey.encryptedKey);
      return {
        ...signer,
        sign: async (value, options) => {
          verifyPin(remoteKey.encryptedKey, await pin());
          return signer.sign(value, options);
        }
      };
    },
    enrollRemoteKey: async pin => {
      // A locked wallet instance can't enroll new keys
      if (selectIsInstanceLocked(getState())) {
        throw remoteWscdError('KEY_LOCKED', 423);
      }
      const keyTag = Crypto.randomUUID();
      await generate(keyTag);
      const publicKey = await getPublicKeyFixed(keyTag);
      if (publicKey.kty !== 'EC') {
        throw new Error('The local key is not an EC P-256 key');
      }
      dispatch(
        setLocalKey({
          keyTag,
          localKey: {
            instanceKeyTag: selectInstanceKeyTag(getState()),
            password: pin
          }
        })
      );
      return {
        encryptedKey: keyTag,
        kec: '',
        publicKey: { crv: 'P-256', kty: 'EC', x: publicKey.x, y: publicKey.y }
      };
    }
  };
};

const remoteWscdError = (
  code: 'KEY_INVALID' | 'KEY_LOCKED' | 'PIN_INCORRECT',
  statusCode: number,
  remainingAttempts?: number
) => {
  // The Wallet Provider adds the remaining attempts to the problem
  const reason = { remainingAttempts, title: code };
  return new Errors.WalletProviderResponseError({
    code,
    message: code,
    reason,
    statusCode
  });
};
