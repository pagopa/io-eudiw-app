import { Errors } from '@pagopa/io-react-native-wallet';
import crypto from 'crypto';

import {
  changeRemoteKeyPin,
  createRemoteSignerFor,
  enrollRemoteKey,
  type RemoteKey
} from '../remoteCrypto';

const mockPost = jest.fn();
const mockDigests: Buffer[] = [];
let mockIsSignedByMaster = true;

jest.mock('@craftzdog/react-native-buffer', () => ({
  Buffer: jest.requireActual('buffer').Buffer
}));

jest.mock('@io-eudiw-app/env', () => ({
  getEnv: () => ({
    EXPO_PUBLIC_NSSAM_MASTER_PUBLIC_KEY: 'master-public-key',
    EXPO_PUBLIC_WALLET_PROVIDER_BASE_URL: 'https://wallet-provider.example'
  })
}));

jest.mock('@pagopa/io-react-native-jwt', () => ({ thumbprint: jest.fn() }));

jest.mock('@pagopa/io-react-native-wallet', () => {
  class WalletProviderResponseError extends Error {
    code: string;
    constructor({ code, message }: { code: string; message: string }) {
      super(message);
      this.code = code;
    }
  }
  return {
    Errors: {
      isWalletProviderResponseError: (error: unknown) =>
        error instanceof WalletProviderResponseError,
      WalletProviderResponseError,
      WalletProviderResponseErrorCodes: {
        WalletProviderGenericError: 'ERR_IO_WALLET_PROVIDER_GENERIC_ERROR'
      }
    },
    getWalletProviderClient: () => ({ post: mockPost })
  };
});

jest.mock('react-native-quick-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    // Records the digests to check the bytes signed by NSSAM, as the requests are encrypted
    createHash: (algorithm: string) => {
      const hash = nodeCrypto.createHash(algorithm);
      return {
        digest: () => {
          const digest = hash.digest();
          mockDigests.push(digest);
          return digest;
        },
        update(data: string, encoding: BufferEncoding) {
          hash.update(data, encoding);
          return this;
        }
      };
    },
    // The NSSAM Master private key is not available to sign the test sessions
    createVerify: () => ({
      update() {
        return this;
      },
      verify: () => mockIsSignedByMaster
    }),
    randomBytes: nodeCrypto.randomBytes,
    webcrypto: {
      // Node exposes CryptoKey only as a global, untyped without the DOM lib
      CryptoKey: Reflect.get(globalThis, 'CryptoKey'),
      subtle: nodeCrypto.webcrypto.subtle
    }
  };
});

const xUserId = 'user-id';
const cancellation = {
  body: { jwtToken: 'jwt-token', sessionId: 'session-id' },
  header: { 'x-user-id': xUserId }
};

/** Answers like the Wallet Provider, with `operation` answering the NSSAM operation. */
const mockWalletProvider = (operation: () => Promise<unknown>) =>
  mockPost.mockImplementation(async (path: string, { body }) => {
    switch (path) {
      case '/auth/token-exchanges':
        return { access_token: 'jwt-token' };
      case '/remote-wscd/session-cancellations':
        return '';
      case '/remote-wscd/sessions': {
        const clientKey = await crypto.subtle.importKey(
          'jwk',
          {
            e: Buffer.from(body.clientPubKey.exponent, 'base64').toString(
              'base64url'
            ),
            kty: 'RSA',
            n: Buffer.from(body.clientPubKey.modulus, 'base64').toString(
              'base64url'
            )
          },
          { hash: 'SHA-256', name: 'RSA-OAEP' },
          false,
          ['encrypt']
        );
        const encryptionKey = await crypto.subtle.encrypt(
          { name: 'RSA-OAEP' },
          clientKey,
          crypto.randomBytes(32)
        );
        return {
          encryptionKey: Buffer.from(encryptionKey).toString('base64'),
          sessionId: 'session-id',
          signature: 'c2lnbmF0dXJl'
        };
      }
      default:
        return operation();
    }
  });

const enrolledKey = (publicKey: object) => async () => ({
  encryptedKey: 'key-blob',
  kec: 'kec',
  publicKey
});

const p256Key = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const { x = '', y = '' } = p256Key.publicKey.export({ format: 'jwk' });
const remoteKey: RemoteKey = {
  encryptedKey: 'key-blob',
  kec: 'kec',
  publicKey: { crv: 'P-256', kty: 'EC', x, y }
};
const enrollP256Key = enrolledKey({
  exponent: Buffer.from(y, 'base64url').toString('base64'),
  keyType: 'EC',
  modulus: Buffer.from(x, 'base64url').toString('base64')
});
const pinErrors = [
  ['PIN_INCORRECT', 403],
  ['KEY_LOCKED', 423]
] as const;

beforeEach(() => {
  mockPost.mockReset();
  mockDigests.length = 0;
  mockIsSignedByMaster = true;
});

describe('Remote WSCD sessions', () => {
  it('runs concurrent signatures one at a time in FIFO order', async () => {
    const signatures = [1, 2, 3].map(byte =>
      Buffer.alloc(64, byte).toString('base64')
    );
    mockWalletProvider(
      jest
        .fn()
        .mockResolvedValueOnce({ signature: signatures[0] })
        .mockResolvedValueOnce({ signature: signatures[1] })
        .mockResolvedValueOnce({ signature: signatures[2] })
    );
    const signer = createRemoteSignerFor(remoteKey, async () => 'pin', xUserId);

    const requests = ['first', 'second', 'third'].map(value =>
      signer.sign(value, { format: 'raw' })
    );

    await expect(Promise.all(requests)).resolves.toEqual(signatures);
    expect(mockPost.mock.calls.map(([path]) => path)).toEqual(
      signatures.flatMap(() => [
        '/auth/token-exchanges',
        '/remote-wscd/sessions',
        '/remote-wscd/signatures'
      ])
    );
  });

  it('appends a request received during signing behind the already queued requests', async () => {
    const raw = Buffer.alloc(64, 1).toString('base64');
    const signing = new Promise<void>(resolve => {
      mockWalletProvider(
        jest
          .fn()
          .mockImplementationOnce(async () => {
            resolve();
            return { signature: raw };
          })
          .mockImplementationOnce(enrollP256Key)
          .mockResolvedValueOnce({ signature: raw })
      );
    });
    const signer = createRemoteSignerFor(remoteKey, async () => 'pin', xUserId);
    const first = signer.sign('first', { format: 'raw' });
    const enrollment = enrollRemoteKey('pin', xUserId);

    await signing;
    const late = signer.sign('late', { format: 'raw' });

    await expect(Promise.all([first, enrollment, late])).resolves.toEqual([
      raw,
      remoteKey,
      raw
    ]);
  });

  it.each(pinErrors)(
    'keeps enrollment and PIN changes queued after %s',
    async (code, statusCode) => {
      const error = new Errors.WalletProviderResponseError({
        code,
        message: code,
        reason: {},
        statusCode
      });
      mockWalletProvider(
        jest
          .fn()
          .mockRejectedValueOnce(error)
          .mockImplementationOnce(enrollP256Key)
          .mockResolvedValueOnce({ encryptedKey: 'new-key' })
      );
      const signer = createRemoteSignerFor(
        remoteKey,
        async () => 'pin',
        xUserId
      );

      await Promise.all([
        expect(signer.sign('first')).rejects.toBe(error),
        expect(enrollRemoteKey('pin', xUserId)).resolves.toEqual(remoteKey),
        expect(signer.sign('queued')).rejects.toBe(error),
        expect(
          changeRemoteKeyPin(remoteKey, 'pin', 'new-pin', xUserId)
        ).resolves.toEqual({
          ...remoteKey,
          encryptedKey: 'new-key'
        })
      ]);
    }
  );

  it('opens the next session only after the previous operation finishes, even on a network error', async () => {
    const error = new TypeError('Network request failed');
    const operation = jest
      .fn()
      .mockImplementationOnce(async () => {
        expect(mockPost.mock.calls.map(([path]) => path)).toEqual([
          '/auth/token-exchanges',
          '/remote-wscd/sessions',
          '/remote-wscd/signatures'
        ]);
        throw error;
      })
      .mockResolvedValueOnce({ encryptedKey: 'new-key' });
    mockWalletProvider(operation);
    const signer = createRemoteSignerFor(remoteKey, async () => 'pin', xUserId);

    const signature = signer.sign('value');
    const change = changeRemoteKeyPin(remoteKey, 'pin', 'new-pin', xUserId);

    await expect(signature).rejects.toBe(error);
    await expect(change).resolves.toEqual({
      ...remoteKey,
      encryptedKey: 'new-key'
    });
  });

  it.each(pinErrors)(
    'rejects queued signatures with the same %s without contacting the provider',
    async (code, statusCode) => {
      const error = new Errors.WalletProviderResponseError({
        code,
        message: code,
        reason: {},
        statusCode
      });
      mockWalletProvider(() => Promise.reject(error));
      const signer = createRemoteSignerFor(
        remoteKey,
        async () => 'pin',
        xUserId
      );
      const other = createRemoteSignerFor(
        remoteKey,
        async () => 'pin',
        xUserId
      );

      const signatures = [
        signer.sign('first'),
        other.sign('second'),
        signer.sign('third')
      ];
      await Promise.all(signatures.map(p => expect(p).rejects.toBe(error)));
      expect(mockPost.mock.calls.map(([path]) => path)).toEqual([
        '/auth/token-exchanges',
        '/remote-wscd/sessions',
        '/remote-wscd/signatures'
      ]);

      const raw = Buffer.alloc(64, 1).toString('base64');
      mockWalletProvider(async () => ({ signature: raw }));
      const retry = createRemoteSignerFor(
        remoteKey,
        async () => 'new-pin',
        xUserId
      );
      await expect(retry.sign('retry', { format: 'raw' })).resolves.toBe(raw);
    }
  );

  it('cancels the session when it fails before the operation', async () => {
    mockIsSignedByMaster = false;
    mockWalletProvider(enrolledKey({}));

    await expect(enrollRemoteKey('pin', xUserId)).rejects.toThrow(
      'The session key is not signed by the NSSAM Master key'
    );
    expect(mockPost).not.toHaveBeenCalledWith(
      '/remote-wscd/keys',
      expect.anything()
    );
    expect(mockPost).toHaveBeenCalledWith(
      '/remote-wscd/session-cancellations',
      cancellation
    );
  });

  it.each([
    ['a network error', new TypeError('Network request failed')],
    [
      'a gateway error',
      new Errors.WalletProviderResponseError({
        code: 'ERR_IO_WALLET_PROVIDER_GENERIC_ERROR',
        message: 'Gateway Timeout',
        reason: {},
        statusCode: 504
      })
    ]
  ])(
    'cancels the session when the operation fails with %s',
    async (_, error) => {
      mockWalletProvider(() => Promise.reject(error));

      await expect(enrollRemoteKey('pin', xUserId)).rejects.toBe(error);
      expect(mockPost).toHaveBeenCalledWith(
        '/remote-wscd/session-cancellations',
        cancellation
      );
    }
  );

  it('does not cancel the session when the operation fails with a Remote WSCD problem', async () => {
    const error = new Errors.WalletProviderResponseError({
      code: 'PIN_INCORRECT',
      message: 'Wrong PIN',
      reason: {},
      statusCode: 403
    });
    mockWalletProvider(() => Promise.reject(error));

    await expect(enrollRemoteKey('pin', xUserId)).rejects.toBe(error);
    expect(mockPost).not.toHaveBeenCalledWith(
      '/remote-wscd/session-cancellations',
      expect.anything()
    );
  });
});

describe('enrollRemoteKey', () => {
  it('encodes the coordinates in the P-256 size', async () => {
    const expectedX = Buffer.alloc(32, 0xff);
    const expectedY = Buffer.concat([Buffer.alloc(1), Buffer.alloc(31, 0x01)]);
    mockWalletProvider(
      // Big-endian integers: a sign byte before X and no leading zero in Y
      enrolledKey({
        exponent: expectedY.subarray(1).toString('base64'),
        keyType: 'EC',
        modulus: Buffer.concat([Buffer.alloc(1), expectedX]).toString('base64')
      })
    );

    await expect(enrollRemoteKey('pin', xUserId)).resolves.toEqual({
      encryptedKey: 'key-blob',
      kec: 'kec',
      publicKey: {
        crv: 'P-256',
        kty: 'EC',
        x: expectedX.toString('base64url'),
        y: expectedY.toString('base64url')
      }
    });
  });

  it.each([
    ['an RSA key', { exponent: 'AQAB', keyType: 'RSA', modulus: 'AQID' }],
    [
      'a P-521 key',
      {
        exponent: Buffer.alloc(66, 0x01).toString('base64'),
        keyType: 'EC',
        modulus: Buffer.alloc(66, 0x01).toString('base64')
      }
    ]
  ])('rejects %s', async (_, publicKey) => {
    mockWalletProvider(enrolledKey(publicKey));

    await expect(enrollRemoteKey('pin', xUserId)).rejects.toThrow(
      'The Remote WSCD key is not an EC P-256 key'
    );
  });
});

describe('createRemoteSignerFor', () => {
  it('encodes the ES256 signature as DER', async () => {
    mockWalletProvider(async () => ({
      signature: crypto
        .sign('sha256', Buffer.from('value'), {
          dsaEncoding: 'ieee-p1363',
          key: p256Key.privateKey
        })
        .toString('base64')
    }));
    const signer = createRemoteSignerFor(remoteKey, async () => 'pin', xUserId);

    const signature = await signer.sign('value');

    expect(
      crypto.verify(
        'sha256',
        Buffer.from('value'),
        { dsaEncoding: 'der', key: p256Key.publicKey },
        Buffer.from(signature, 'base64')
      )
    ).toBe(true);
  });

  it('signs the decoded bytes of a base64 value', async () => {
    const data = Buffer.from([0x84, 0x6a, 0xff, 0x00]);
    mockWalletProvider(async () => ({
      signature: Buffer.alloc(64, 0x01).toString('base64')
    }));
    const signer = createRemoteSignerFor(remoteKey, async () => 'pin', xUserId);

    await signer.sign(data.toString('base64'), { encoding: 'base64' });

    expect(mockDigests).toContainEqual(
      crypto.createHash('sha256').update(data).digest()
    );
  });

  it('returns the raw signature of the HSM when requested', async () => {
    const raw = Buffer.alloc(64, 0x01);
    mockWalletProvider(async () => ({ signature: raw.toString('base64') }));
    const signer = createRemoteSignerFor(remoteKey, async () => 'pin', xUserId);

    await expect(signer.sign('value', { format: 'raw' })).resolves.toBe(
      raw.toString('base64')
    );
  });

  it('rejects a signature that is not ES256', async () => {
    mockWalletProvider(async () => ({
      signature: Buffer.alloc(132, 0x01).toString('base64')
    }));
    const signer = createRemoteSignerFor(remoteKey, async () => 'pin', xUserId);

    await expect(signer.sign('value')).rejects.toThrow(
      'The signature is not an ES256 signature'
    );
  });
});
