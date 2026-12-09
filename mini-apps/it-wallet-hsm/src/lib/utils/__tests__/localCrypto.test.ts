import { Errors } from '@pagopa/io-react-native-wallet';

import { createLocalCrypto } from '../localCrypto';

type FakeState = {
  instanceKeyTag: string;
  localKeys: Record<string, { instanceKeyTag?: string; password: string }>;
  lockedKeyTag?: string;
  remainingAttempts: number;
};

let mockState: FakeState;
let mockKeyTag: string;
const mockSign = jest.fn();

jest.mock('@pagopa/io-react-native-crypto', () => ({
  generate: jest.fn(),
  getPublicKeyFixed: async () => ({ crv: 'P-256', kty: 'EC', x: 'x', y: 'y' })
}));

jest.mock('expo-crypto', () => ({ randomUUID: () => mockKeyTag }));

jest.mock('@pagopa/io-react-native-wallet', () => {
  class WalletProviderResponseError extends Error {
    code: string;
    reason: object;
    constructor(params: { code: string; message: string; reason: object }) {
      super(params.message);
      this.code = params.code;
      this.reason = params.reason;
    }
  }
  return { Errors: { WalletProviderResponseError } };
});

jest.mock('../crypto', () => ({
  createLocalSignerFor: (keyTag: string) => ({
    keyTag,
    kind: 'LOCAL',
    sign: mockSign
  })
}));

jest.mock('../../store/debug', () => ({
  selectLocalKey: (keyTag: string) => (state: FakeState) =>
    state.localKeys[keyTag],
  setLocalKey: (payload: object) => payload
}));

jest.mock('../../store/instance', () => {
  const isLocked = (instanceKeyTag?: string) => (state: FakeState) =>
    state.lockedKeyTag !== undefined && state.lockedKeyTag === instanceKeyTag;
  return {
    selectHsmPasswordRemainingAttempts: (state: FakeState) =>
      state.remainingAttempts,
    selectInstanceKeyTag: (state: FakeState) => state.instanceKeyTag,
    selectIsInstanceLocked: (state: FakeState) =>
      isLocked(state.instanceKeyTag)(state),
    selectIsWalletInstanceLocked: isLocked
  };
});

const dispatch = jest.fn(
  ({ keyTag, localKey }: { keyTag: string; localKey: never }) => {
    mockState.localKeys[keyTag] = localKey;
  }
);
const localCrypto = createLocalCrypto({
  dispatch: dispatch as never,
  getState: () => mockState as never
});

const enroll = (pin = 'password', keyTag = 'key-tag') => {
  mockKeyTag = keyTag;
  return localCrypto.enrollRemoteKey(pin, 'user');
};

const signWith = async (pin: string) =>
  localCrypto
    .createRemoteSignerFor(await enroll(), async () => pin, 'user')
    .sign('value');

describe('createLocalCrypto', () => {
  beforeEach(() => {
    mockState = {
      instanceKeyTag: 'instance',
      localKeys: {},
      remainingAttempts: 3
    };
    mockSign.mockReset().mockResolvedValue('signature');
  });

  it('enrolls a local key bound to the keytag and stores the password', async () => {
    await expect(enroll()).resolves.toEqual({
      encryptedKey: 'key-tag',
      kec: '',
      publicKey: { crv: 'P-256', kty: 'EC', x: 'x', y: 'y' }
    });
    expect(mockState.localKeys['key-tag']).toEqual({
      instanceKeyTag: 'instance',
      password: 'password'
    });
  });

  it('signs with the correct password', async () => {
    await expect(signWith('password')).resolves.toBe('signature');
  });

  it('rejects a wrong password with the remaining attempts', async () => {
    await expect(signWith('wrong')).rejects.toMatchObject({
      code: 'PIN_INCORRECT',
      reason: { remainingAttempts: 2 }
    });
    expect(mockSign).not.toHaveBeenCalled();
  });

  it('locks the key on the last wrong attempt', async () => {
    mockState.remainingAttempts = 1;
    await expect(signWith('wrong')).rejects.toMatchObject({
      code: 'KEY_LOCKED'
    });
  });

  it('rejects the correct password when the wallet instance of the key is locked', async () => {
    const key = await enroll();
    mockState.lockedKeyTag = 'instance';
    await expect(
      localCrypto
        .createRemoteSignerFor(key, async () => 'password', 'user')
        .sign('value')
    ).rejects.toMatchObject({ code: 'KEY_LOCKED' });
  });

  it('enrolls and signs on a new wallet instance after the lock', async () => {
    mockState.lockedKeyTag = 'instance';
    await expect(enroll()).rejects.toMatchObject({ code: 'KEY_LOCKED' });
    mockState.instanceKeyTag = 'new-instance';
    await expect(signWith('password')).resolves.toBe('signature');
  });

  it('keeps the password of each key', async () => {
    const key = await enroll('old', 'old-key');
    await enroll('new', 'new-key');
    await expect(
      localCrypto
        .createRemoteSignerFor(key, async () => 'old', 'user')
        .sign('value')
    ).resolves.toBe('signature');
  });

  it('rejects a key which is not enrolled', async () => {
    const key = await enroll();
    mockState.localKeys = {};
    await expect(
      localCrypto
        .createRemoteSignerFor(key, async () => 'password', 'user')
        .sign('value')
    ).rejects.toBeInstanceOf(Errors.WalletProviderResponseError);
  });

  it('changes the password only when the current one is correct', async () => {
    const key = await enroll();
    await expect(
      localCrypto.changeRemoteKeyPin(key, 'wrong', 'new', 'user')
    ).rejects.toMatchObject({ code: 'PIN_INCORRECT' });
    await expect(
      localCrypto.changeRemoteKeyPin(key, 'password', 'new', 'user')
    ).resolves.toBe(key);
    expect(mockState.localKeys['key-tag']?.password).toBe('new');
  });
});
