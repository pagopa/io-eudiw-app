import {
  itwCredentialsPidSelector,
  setCredentialRemoteKey
} from '../store/credentials';
import {
  selectSessionId,
  setHsmPasswordRemainingAttempts,
  setRemoteKeyLocked
} from '../store/instance';
import { getHsmCrypto } from '../utils/hsmCrypto';
import {
  getHsmPasswordRemainingAttempts,
  isRemoteKeyLockedError
} from '../utils/remoteCrypto';
import { createAppAsyncThunk } from './thunk';

export type ChangeHsmPasswordError = 'generic' | 'locked' | 'wrongHsmPassword';

/**
 * Thunk which changes the IT-Wallet password, which is the PIN of the Remote WSCD key bound to the PID.
 * The Remote WSCD verifies the current password only along with the new one.
 * It rejects with the reason of the failure, keeping the attempts left and the lock state up to date.
 */
export const changeHsmPasswordThunk = createAppAsyncThunk<
  undefined,
  { currentHsmPassword: string; newHsmPassword: string },
  { rejectValue: ChangeHsmPasswordError }
>(
  'hsm/changeHsmPassword',
  async (
    { currentHsmPassword, newHsmPassword },
    { dispatch, getState, rejectWithValue }
  ) => {
    const pid = itwCredentialsPidSelector(getState());
    if (!pid?.remoteKey) {
      return rejectWithValue('generic');
    }
    try {
      const remoteKey = await getHsmCrypto({
        dispatch,
        getState
      }).changeRemoteKeyPin(
        pid.remoteKey,
        currentHsmPassword,
        newHsmPassword,
        selectSessionId(getState())
      );
      dispatch(
        setCredentialRemoteKey({
          credentialType: pid.credentialType,
          remoteKey
        })
      );
      // A correct password resets the attempts
      dispatch(setHsmPasswordRemainingAttempts(undefined));
      return undefined;
    } catch (error) {
      if (isRemoteKeyLockedError(error)) {
        dispatch(setRemoteKeyLocked());
        return rejectWithValue('locked');
      }
      const remainingAttempts = getHsmPasswordRemainingAttempts(error);
      if (remainingAttempts !== undefined) {
        dispatch(setHsmPasswordRemainingAttempts(remainingAttempts));
        return rejectWithValue('wrongHsmPassword');
      }
      return rejectWithValue('generic');
    }
  }
);
