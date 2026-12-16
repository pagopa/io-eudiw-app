## COSE

This module provides methods to sign and verify data with COSE.

```typescript
import { COSE } from '@io-app-it-wallet/io-react-native-iso18013-hsm';
```

### Methods

> [!IMPORTANT]
> The SDK is agnostic towards the signing process: it never accesses the signing keys. A COSE-Sign1 object is created in a
> two-step flow which lets the caller sign with any signer (e.g. a hardware-backed key via the [`SIGNER`](../../signer/README.md) module or a remote HSM).

#### `prepareSign1`

First step of the COSE-Sign1 creation. Takes the base64 or base64url-encoded payload and returns a `Promise` which resolves to the
base64-encoded data to be signed or rejects with a `ModuleError` in case of failures.
The data is the CBOR-encoded COSE `Sig_structure` (`["Signature1", protected, h'', payload]`) with the ES256 algorithm in the protected
header, thus it must be signed with **ES256** (ECDSA P-256 with SHA-256). Signers which only sign digests must be given the SHA-256 of the decoded bytes.

#### `generateSign1`

Second step of the COSE-Sign1 creation. Takes the same payload passed to `prepareSign1` and the base64 or base64url-encoded signature,
either in raw (`r||s`, 64 bytes) or DER representation. Returns a `Promise` which resolves to a `string` containing the COSE-Sign1 object,
which includes the payload, in base64 encoding or rejects with a `ModuleError` in case of failures.

```typescript
try {
  const toBeSigned = await COSE.prepareSign1('base64EncodedData');
  const signature = await externalSigner.signES256(toBeSigned); // e.g. a remote HSM
  const coseSign1 = await COSE.generateSign1('base64EncodedData', signature);
} catch (e) {
  const parsedError = COSE.ModuleErrorSchema.parse(e);
  console.log(parsedError.code, parsedError.message);
}
```

#### `verify`

Verifies a COSE-Sign1 object using the provided public key.
Returns a `Promise` which resolves to a `boolean` indicating if the signature is valid or rejects with a `ModuleError` in case of failures.

```typescript
// public key in JWK format
const publicKey = {
  kty: 'EC',
  crv: 'P-256',
  x: '...',
  y: '...',
};

try {
  const isValid = await COSE.verify('coseSign1Base64Data', publicKey);
} catch (e) {
  const parsedError = COSE.ModuleErrorSchema.parse(e);
  console.log(parsedError.code, parsedError.message);
}
```

### Error

This table contains the list of error codes that can be thrown by the `COSE` module which are mapped via the `ModuleErrorCodes` type:
| Type | Platform | Description |
| -------------------------- | ----------- | ------------------------------------------------------------ |
| SIGN_ERROR | Android/iOS | An error occurred while preparing the data to be signed or creating the COSE-Sign1 object |
| VERIFY_ERROR | Android/iOS | An error occurred while verifying the signature |

An error can be parsed using the `ModuleErrorSchema` with type `ModuleErrorCodes` exposed by the `COSE` module. The error can be parsed as follows:

```typescript
import { COSE } from '@io-app-it-wallet/io-react-native-iso18013-hsm';
try {
  await COSE.func();
} catch (error) {
  const parsedError = COSE.ModuleErrorSchema.parse(error); // Or ModuleErrorSchema.safeParse(error) for safe parsing
  console.log(JSON.stringify(parsedError, null, 2));
}
```

The parsed object will contain properties from both iOS and Android platforms:

```typescript
{
  code: string; // Defined in ModuleErrorCodes
  message: string;
  name: string;
  userInfo?: Record<string, any> | null;
  nativeStackAndroid?: Array<{
    lineNumber: number;
    file: string | null
    methodName: string;
    class: string;
  }>;
  domain?: string;
  nativeStackIOS?: Array<string>;
};
```
