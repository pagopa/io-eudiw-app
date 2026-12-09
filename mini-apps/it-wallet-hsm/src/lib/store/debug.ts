import { secureStoragePersistor } from '@io-eudiw-app/commons';
import {
  preferencesReset,
  preferencesSetIsFirstStartupFalse
} from '@io-eudiw-app/preferences';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { PersistConfig, persistReducer } from 'redux-persist';

import { WalletCombinedRootState } from '.';
import { resetLifecycle } from './lifecycle';

export type LocalKey = {
  instanceKeyTag?: string;
  password: string;
};

/* State type definition for the debug slice
 * isLocalCryptoEnabled - Whether the PID key lives in the device keystore instead of the Remote WSCD (HSM)
 * localKeys - The local keys by keytag, with the wallet instance they are enrolled on and the IT-Wallet password emulating their Remote WSCD PIN
 */
type DebugSlice = {
  isLocalCryptoEnabled: boolean;
  localKeys: Record<string, LocalKey>;
};

// Initial state for the debug slice
const initialState: DebugSlice = {
  isLocalCryptoEnabled: false,
  localKeys: {}
};

/**
 * Redux slice for the debug options of the wallet.
 */
const debugSlice = createSlice({
  extraReducers: builder => {
    builder.addCase(preferencesReset, () => initialState);
    builder.addCase(preferencesSetIsFirstStartupFalse, () => initialState);
    // The local keys are lost along with the wallet, while the flag is kept
    builder.addCase(resetLifecycle, state => {
      state.localKeys = {};
    });
  },
  initialState,
  name: 'hsm/debug',
  reducers: {
    setLocalCryptoEnabled: (state, action: PayloadAction<boolean>) => {
      state.isLocalCryptoEnabled = action.payload;
    },
    setLocalKey: (
      state,
      action: PayloadAction<{ keyTag: string; localKey: LocalKey }>
    ) => {
      state.localKeys[action.payload.keyTag] = action.payload.localKey;
    }
  }
});

/**
 * Redux persist configuration for the debug slice.
 */
const debugPersist: PersistConfig<DebugSlice> = {
  key: 'hsm_debug',
  storage: secureStoragePersistor() // the password is not a real password, it's mocked and not used for anything but local testing
};

/**
 * Persisted reducer for the debug slice.
 */
export const debugReducer = persistReducer(debugPersist, debugSlice.reducer);

export const { setLocalCryptoEnabled, setLocalKey } = debugSlice.actions;

/**
 * Whether the PID key lives in the device keystore instead of the Remote WSCD (HSM).
 * @param state - The root state
 */
export const selectIsLocalCryptoEnabled = (state: WalletCombinedRootState) =>
  state.hsm.debug.isLocalCryptoEnabled;

/**
 * Selects a local key.
 * @param keyTag - The keytag of the key
 */
export const selectLocalKey =
  (keyTag: string) =>
  (state: WalletCombinedRootState): LocalKey | undefined =>
    state.hsm.debug.localKeys[keyTag];
