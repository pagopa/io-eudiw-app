## SIGNER

This module provides an optional ES256 signer which uses a hardware-backed EC P-256 private key.

The other modules of the library never access the signing keys: the `ISO18013_5`, `ISO18013_7` and `COSE` prepare functions return
the base64-encoded binary data to be signed, which can be signed by this module or by any other signer (e.g. a remote HSM or a hardware-backed key).
This module signs the decoded bytes of the base64-encoded data.

```typescript
import { SIGNER } from '@io-app-it-wallet/io-react-native-iso18013-hsm';
```

### Methods

#### `signWithKeyTag`

**Decodes the base64 data natively and signs the resulting bytes**, which is what the ISO 18013 and COSE structures require, with **ES256** (ECDSA P-256 with SHA-256) using the hardware-backed private key associated with the provided tag.
Returns a `Promise` which resolves to the base64-encoded raw (`r||s`) signature or rejects with a `ModuleError` in case of failures.

```typescript
import { generate } from '@pagopa/io-react-native-crypto';
import { ISO18013_7, SIGNER } from '@io-app-it-wallet/io-react-native-iso18013-hsm';

await generate('keyTag');

const toBeSigned = await ISO18013_7.prepareOID4VPDeviceResponse(
  clientId,
  responseUri,
  authorizationRequestNonce,
  jwkThumbprint,
  documents,
  acceptedFields
);

const signatures: Record<string, string> = {};
for (const [docType, data] of Object.entries(toBeSigned)) {
  signatures[docType] = await SIGNER.signWithKeyTag(data, 'keyTag');
}

const result = await ISO18013_7.generateOID4VPDeviceResponse(
  documents,
  acceptedFields,
  signatures
);
```

### Error

This table contains the list of error codes that can be thrown by the `SIGNER` module which are mapped via the `ModuleErrorCodes` type:

| Type                    | Platform    | Description                                                                    |
| ----------------------- | ----------- | ------------------------------------------------------------------------------ |
| KEY_NOT_FOUND           | Android/iOS | No private key with the provided tag exists                                    |
| KEY_NOT_HARDWARE_BACKED | Android/iOS | The private key with the provided tag is not hardware-backed                   |
| SIGN_ERROR              | Android/iOS | The data is not valid base64, the key is not an EC P-256 key or signing failed |

An error can be parsed using the `ModuleErrorSchema` with type `ModuleErrorCodes` exposed by the `SIGNER` module:

```typescript
import { SIGNER } from '@io-app-it-wallet/io-react-native-iso18013-hsm';
try {
  await SIGNER.signWithKeyTag(data, keyTag);
} catch (error) {
  const parsedError = SIGNER.ModuleErrorSchema.parse(error); // Or ModuleErrorSchema.safeParse(error) for safe parsing
  console.log(JSON.stringify(parsedError, null, 2));
}
```
