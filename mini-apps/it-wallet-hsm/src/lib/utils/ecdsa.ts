import type { SignOptions } from '@pagopa/io-react-native-wallet';

import { Buffer } from '@craftzdog/react-native-buffer';

/** Size in bytes of a P-256 coordinate and of the `r` and `s` values of an ES256 signature. */
export const P256_SIZE = 32;

/**
 * Encodes a raw `r || s` ES256 signature as DER, as required by the `Signer` for EC keys.
 * @param signature - The raw signature
 * @returns the base64 DER signature
 * @throws if the signature is not an ES256 signature
 */
export const rawSignatureToDer = (signature: Buffer) => {
  // Also guarantees that every DER length below fits the short form
  if (signature.length !== 2 * P256_SIZE) {
    throw new Error('The signature is not an ES256 signature');
  }
  const toDerInteger = (value: Buffer) => {
    const unsigned = stripLeadingZeros(value);
    // A leading zero keeps the integer positive when its most significant bit is set
    const integer =
      unsigned.readUInt8(0) >= 0x80
        ? Buffer.concat([Buffer.from([0]), unsigned])
        : unsigned;
    return Buffer.concat([Buffer.from([0x02, integer.length]), integer]);
  };
  const r = toDerInteger(signature.subarray(0, P256_SIZE));
  const s = toDerInteger(signature.subarray(P256_SIZE));

  return Buffer.concat([
    Buffer.from([0x30, r.length + s.length]),
    r,
    s
  ]).toString('base64');
};

/**
 * Strips the leading zeros of a big-endian integer, keeping at least one byte.
 */
export const stripLeadingZeros = (value: Buffer) => {
  const firstNonZero = value.findIndex(byte => byte !== 0);
  return value.subarray(firstNonZero === -1 ? value.length - 1 : firstNonZero);
};

/**
 * Decodes a DER ES256 signature to its raw `r || s` representation.
 * @param signature - The DER signature
 * @returns the base64 raw signature
 * @throws if the signature is not a DER ES256 signature
 */
export const derSignatureToRaw = (signature: Buffer) => {
  const invalid = () => new Error('The signature is not an ES256 signature');
  // A P-256 DER signature is at most 72 bytes long, thus every length uses the short form
  if (
    signature.length < 2 ||
    signature.readUInt8(0) !== 0x30 ||
    signature.readUInt8(1) !== signature.length - 2
  ) {
    throw invalid();
  }
  let offset = 2;
  const readInteger = () => {
    if (offset + 2 > signature.length || signature.readUInt8(offset) !== 0x02) {
      throw invalid();
    }
    const length = signature.readUInt8(offset + 1);
    const start = offset + 2;
    offset = start + length;
    if (length === 0 || offset > signature.length) {
      throw invalid();
    }
    const unsigned = stripLeadingZeros(signature.subarray(start, offset));
    if (unsigned.length > P256_SIZE) {
      throw invalid();
    }
    return Buffer.concat([Buffer.alloc(P256_SIZE - unsigned.length), unsigned]);
  };
  const r = readInteger();
  const s = readInteger();
  if (offset !== signature.length) {
    throw invalid();
  }

  return Buffer.concat([r, s]).toString('base64');
};

/**
 * Represents a raw `r || s` ES256 signature as requested by {@link SignOptions.format}.
 * @param signature - The raw signature
 * @param format - The requested representation, DER by default
 * @returns the base64 signature
 * @throws if the signature is not an ES256 signature
 */
export const formatRawSignature = (
  signature: Buffer,
  format: SignOptions['format'] = 'der'
) => {
  if (format === 'der') {
    return rawSignatureToDer(signature);
  }
  if (signature.length !== 2 * P256_SIZE) {
    throw new Error('The signature is not an ES256 signature');
  }
  return signature.toString('base64');
};
