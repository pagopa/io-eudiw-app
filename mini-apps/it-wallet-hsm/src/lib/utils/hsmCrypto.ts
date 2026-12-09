import type { UnknownAction } from '@reduxjs/toolkit';

import type { WalletCombinedRootState } from '../store';

import { selectIsLocalCryptoEnabled } from '../store/debug';
import { createLocalCrypto } from './localCrypto';
import * as remoteCrypto from './remoteCrypto';

/** The Remote WSCD operations, implemented either by the HSM or locally for debugging. */
export type HsmCrypto = Pick<
  typeof remoteCrypto,
  'changeRemoteKeyPin' | 'createRemoteSignerFor' | 'enrollRemoteKey'
>;

export type HsmCryptoContext = {
  dispatch: (action: UnknownAction) => unknown;
  getState: () => WalletCombinedRootState;
};

/**
 * Returns the Remote WSCD operations to use, which are local when enabled from the debug menu.
 * @param context - The store, e.g. the listener or thunk API
 * @returns the HSM implementation
 */
export const getHsmCrypto = (context: HsmCryptoContext): HsmCrypto =>
  selectIsLocalCryptoEnabled(context.getState())
    ? createLocalCrypto(context)
    : remoteCrypto;
