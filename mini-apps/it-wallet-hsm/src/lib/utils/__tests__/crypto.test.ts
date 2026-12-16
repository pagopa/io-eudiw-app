import { sign } from '@pagopa/io-react-native-crypto';
import crypto from 'crypto';

import { createLocalSignerFor } from '../crypto';

const mockSignWithKeyTag = jest.fn();

jest.mock('@craftzdog/react-native-buffer', () => ({
  Buffer: jest.requireActual('buffer').Buffer
}));

jest.mock('@pagopa/io-react-native-crypto', () => ({
  getPublicKeyFixed: jest.fn(),
  sign: jest.fn()
}));

jest.mock('@io-app-it-wallet/io-react-native-iso18013-hsm', () => ({
  SIGNER: {
    signWithKeyTag: (data: string, keyTag: string) =>
      mockSignWithKeyTag(data, keyTag)
  }
}));

jest.mock('@pagopa/io-react-native-jwt', () => ({ thumbprint: jest.fn() }));

const p256Key = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });

describe('createLocalSignerFor', () => {
  it('signs the decoded bytes of a base64 value as DER', async () => {
    const data = Buffer.from([0x84, 0x6a, 0xff, 0x00]);
    mockSignWithKeyTag.mockImplementation(async (value: string) =>
      crypto
        .sign('sha256', Buffer.from(value, 'base64'), {
          dsaEncoding: 'ieee-p1363',
          key: p256Key.privateKey
        })
        .toString('base64')
    );
    const signer = createLocalSignerFor('key-tag');

    const signature = await signer.sign(data.toString('base64'), {
      encoding: 'base64'
    });

    expect(mockSignWithKeyTag).toHaveBeenCalledWith(
      data.toString('base64'),
      'key-tag'
    );
    expect(
      crypto.verify(
        'sha256',
        data,
        { dsaEncoding: 'der', key: p256Key.publicKey },
        Buffer.from(signature, 'base64')
      )
    ).toBe(true);
  });

  it('returns the raw signature of a base64 value when requested', async () => {
    const raw = Buffer.alloc(64, 0x01);
    mockSignWithKeyTag.mockResolvedValue(raw.toString('base64'));
    const signer = createLocalSignerFor('key-tag');

    await expect(
      signer.sign('AA==', { encoding: 'base64', format: 'raw' })
    ).resolves.toBe(raw.toString('base64'));
  });

  it('converts the DER signature of a string to raw when requested', async () => {
    jest
      .mocked(sign)
      .mockResolvedValue(
        crypto
          .sign('sha256', Buffer.from('value'), p256Key.privateKey)
          .toString('base64')
      );
    const signer = createLocalSignerFor('key-tag');

    const signature = await signer.sign('value', { format: 'raw' });

    expect(
      crypto.verify(
        'sha256',
        Buffer.from('value'),
        { dsaEncoding: 'ieee-p1363', key: p256Key.publicKey },
        Buffer.from(signature, 'base64')
      )
    ).toBe(true);
  });

  it('restores the stripped leading zeros and drops the sign padding of the DER integers', async () => {
    // `r` loses its leading zero in DER, `s` gains a sign padding byte
    const r = Buffer.concat([Buffer.alloc(1), Buffer.alloc(31, 0x02)]);
    const s = Buffer.alloc(32, 0x80);
    const der = Buffer.concat([
      Buffer.from([0x30, 0x44, 0x02, 0x1f]),
      r.subarray(1),
      Buffer.from([0x02, 0x21, 0x00]),
      s
    ]);
    jest.mocked(sign).mockResolvedValue(der.toString('base64'));
    const signer = createLocalSignerFor('key-tag');

    await expect(signer.sign('value', { format: 'raw' })).resolves.toBe(
      Buffer.concat([r, s]).toString('base64')
    );
  });

  it('rejects a DER signature that is not ES256', async () => {
    jest.mocked(sign).mockResolvedValue(Buffer.alloc(8).toString('base64'));
    const signer = createLocalSignerFor('key-tag');

    await expect(signer.sign('value', { format: 'raw' })).rejects.toThrow(
      'The signature is not an ES256 signature'
    );
  });
});
