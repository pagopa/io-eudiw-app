import {
  AsyncStatusValues,
  setError,
  setInitial,
  setLoading,
  setSuccess
} from '@io-eudiw-app/commons';
import {
  preferencesReset,
  preferencesSetIsFirstStartupFalse
} from '@io-eudiw-app/preferences';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import { createInstanceThunk } from '../middleware/instance';
import { ResolvedCredentialOffer } from '../types';
import { StoredCredential } from '../utils/itwTypesUtils';
import { RequestedCredential } from './credentialIssuance';
import { resetLifecycle } from './lifecycle';

/**
 * A credential whose issuance is deferred until the PID has been obtained.
 * Besides the credential configuration id, it optionally carries the issuer URL
 * and, when the issuance was started from a credential offer, the whole resolved
 * offer (e.g. coming from a credential offer) so the issuance can resume against
 * the right issuer once the PID is available.
 */
export type PendingCredential =
  | undefined
  | {
      credential: RequestedCredential;
      issuerUrl?: string;
      offer?: ResolvedCredentialOffer;
    };

/* State type definition for the pidIssuance slice
 * issuanceCreation - Async status for the instance creation
 * issuance - Async status for the PID issuance
 */
/**
 * Discriminates the phase of the PID issuance flow an error originates from:
 * `issuance` for the OID4VCI exchange, `persist` for the vault write.
 */
export type PidIssuanceErrorType = 'issuance' | 'persist';

/**
 * Steps of the PID issuance flow while it is loading:
 * `authorization` until the user is authenticated and the access is authorized,
 * `hsmPasswordRequired` while waiting for the HSM password chosen by the user,
 * `issuing` while the PID key is enrolled on the Remote WSCD and the PID is obtained.
 */
export type PidIssuanceStep =
  | 'authorization'
  | 'hsmPasswordRequired'
  | 'issuing';

type PidIssuanceStatusSlice = {
  instanceCreation: AsyncStatusValues;
  // Whether the PID obtained by the current issuance flow has been stored, which ends the flow
  isPidStored: boolean;
  issuance: AsyncStatusValues<
    StoredCredential,
    PidIssuanceErrorType,
    PidIssuanceStep
  >;
  pendingCredential: PendingCredential;
};

// Initial state for the pidIssuance slice
const initialState: PidIssuanceStatusSlice = {
  instanceCreation: setInitial(),
  isPidStored: false,
  issuance: setInitial(),
  pendingCredential: undefined
};

/**
 * Redux slice for the pidIssuance state. It holds the status of flows related to the PID issuance
 * allowing to handle the UI accordingly with a request, loading and success/error states along with their data, if necessary.
 */
const pidIssuanceStatusSlice = createSlice({
  extraReducers: builder => {
    // Instance creation thunk
    builder.addCase(createInstanceThunk.fulfilled, state => {
      state.instanceCreation = setSuccess();
    });
    builder.addCase(createInstanceThunk.pending, state => {
      state.instanceCreation = setLoading();
    });
    builder.addCase(createInstanceThunk.rejected, (state, action) => {
      if (action.meta.aborted) {
        state.instanceCreation = setInitial();
      } else {
        state.instanceCreation = setError(action.error);
      }
    });
    // Reset the state when the preferences are reset, if it's the first startup or if the wallet lifecycle is reset. This is required to clear the persisted storage.
    builder.addCase(preferencesReset, () => initialState);
    builder.addCase(resetLifecycle, () => initialState);
    builder.addCase(preferencesSetIsFirstStartupFalse, () => initialState);
  },
  initialState,
  name: 'hsm/pidIssuanceStatus',
  reducers: {
    resetInstanceCreation: state => {
      state.instanceCreation = setInitial();
    },
    resetPidIssuance: state => {
      state.issuance = setInitial();
      state.isPidStored = false;
    },
    setPendingCredential: (
      state,
      action: PayloadAction<{
        credential: RequestedCredential;
        issuerUrl?: string;
        offer?: ResolvedCredentialOffer;
      }>
    ) => {
      state.pendingCredential = action.payload;
    },
    // Sets the issuance error, discriminated by the phase it originates from
    // (OID4VCI exchange in the obtainPidListener or vault persistence in the
    // addPidWithIdentification listener), so the UI can surface it through
    // selectPidIssuanceStatus.
    setPidIssuanceError: (
      state,
      action: PayloadAction<{ error: unknown; type: PidIssuanceErrorType }>
    ) => {
      state.issuance = setError(action.payload.error, action.payload.type);
    },
    // Triggers the PID issuance flow handled by the obtainPidListener and moves
    // the issuance status to loading.
    // Hands the HSM password chosen by the user over to the obtainPidListener.
    // The password is the Remote WSCD PIN of the PID key, thus it is only carried by the action and never stored in the state.
    setPidIssuanceHsmPassword: (
      _state,
      _action: PayloadAction<{ hsmPassword: string }>
    ) => undefined,
    setPidIssuanceRequest: state => {
      state.issuance = setLoading('authorization');
    },
    // Moves the PID issuance flow to the given step, so the UI can react to its progress
    // (e.g. asking the user for the HSM password).
    setPidIssuanceStep: (state, action: PayloadAction<PidIssuanceStep>) => {
      state.issuance = setLoading(action.payload);
    },
    // Marks the PID obtained by the current issuance flow as stored
    setPidIssuanceStored: state => {
      state.isPidStored = true;
    },
    setPidIssuanceSuccess: (state, action: PayloadAction<StoredCredential>) => {
      state.issuance = setSuccess(action.payload);
    }
  }
});

/**
 * Exports the actions for the pidIssuance slice.
 */
export const {
  resetInstanceCreation,
  resetPidIssuance,
  setPendingCredential,
  setPidIssuanceError,
  setPidIssuanceHsmPassword,
  setPidIssuanceRequest,
  setPidIssuanceStep,
  setPidIssuanceStored,
  setPidIssuanceSuccess
} = pidIssuanceStatusSlice.actions;

/**
 * Exports the reducer for the pidIssuance slice.
 */
export const { reducer: pidIssuanceStatusReducer } = pidIssuanceStatusSlice;
