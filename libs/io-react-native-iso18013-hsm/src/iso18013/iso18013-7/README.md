# ISO18013-7

This library provides a React Native module based on [iso18013-android](https://github.com/pagopa/iso18013-android) and [iso18013-ios](https://github.com/pagopa/iso18013-ios) which allows mDL remote presentation according to the ISO 18013-7 standard.

```typescript
import { ISO18013_7 } from '@io-app-it-wallet/io-react-native-iso18013-hsm';
```

## Methods

> [!IMPORTANT]
> The SDK is agnostic towards the signing process: it never accesses the device keys. The device authentication of each
> document is signed by the caller with any signer (e.g. a hardware-backed key via the [`SIGNER`](../../signer/README.md) module or a remote HSM) in a two-step flow:
>
> 1. a prepare function returns, for each docType to be presented, the base64-encoded data to be signed. The data is the
>    CBOR-encoded COSE `Sig_structure` (`["Signature1", protected, h'', DeviceAuthenticationBytes]`) which must be signed
>    with **ES256** (ECDSA P-256 with SHA-256) by the key bound to the credential (the MSO `deviceKey`). Signers which only
>    sign digests must be given the SHA-256 of the decoded bytes;
> 2. a generate function builds the response from a record mapping each docType to its base64 or base64url-encoded signature,
>    either in raw (`r||s`, 64 bytes) or DER representation. A missing or malformed signature makes the call fail.
>    The signature is not verified against the MSO `deviceKey`.

#### `prepareOID4VPDeviceResponse`

First step of the response generation. Returns a record mapping each docType to be presented to the base64-encoded data to be signed,
bound to the OpenID4VP session transcript.

Uses the OpenID4VP 1.0 session transcript. The fourth argument replaces the former
`mdocGeneratedNonce`: pass the base64url-encoded SHA-256 JWK thumbprint (RFC 7638)
of the verifier key actually used to encrypt the authorization response, or `null`
when the response is not encrypted. The native bridge decodes the thumbprint to
32 bytes; do not pass the old nonce or a JWK JSON string. Include the client ID
prefix in `clientId`.

```typescript
import { ISO18013_7 } from '@io-app-it-wallet/io-react-native-iso18013-hsm';

const documents = [
  {
    issuerSignedContent: 'base64url-or-base64-encoded-content',
    docType: 'docType',
  },
];

const acceptedFields = {
  'org.iso.18013.5.1.mDL': {
    'org.iso.18013.5.1': {
      hair_colour: true,
      given_name_national_character: true,
      family_name_national_character: true,
      given_name: true,
    },
  },
};

// For an unencrypted response; otherwise supply the encryption key thumbprint.
const jwkThumbprint = null;

const toBeSigned = await ISO18013_7.prepareOID4VPDeviceResponse(
  clientId,
  responseUri,
  authorizationRequestNonce,
  jwkThumbprint,
  documents,
  acceptedFields
);
```

#### `generateOID4VPDeviceResponse`

Second step of the response generation. Returns a base64-encoded string containing the CBOR of the **Device Response** object.
It requires the same documents and accepted fields passed to `prepareOID4VPDeviceResponse`, plus the signatures computed over
the data it returned. The OpenID4VP session parameters are not required since the signatures bind the response to the session transcript.

```typescript
import { ISO18013_7 } from '@io-app-it-wallet/io-react-native-iso18013-hsm';

const signatures: Record<string, string> = {};
for (const [docType, data] of Object.entries(toBeSigned)) {
  signatures[docType] = await externalSigner.signES256(data); // e.g. a remote HSM
}

const result = await ISO18013_7.generateOID4VPDeviceResponse(
  documents,
  acceptedFields,
  signatures
);
```

## Errors

This table contains the list of error codes that can be thrown by the `ISO18013_7` module which are mapped via the `ModuleErrorCodes` type:

| Type                           | Platform    | Description                                             |
| ------------------------------ | ----------- | ------------------------------------------------------- |
| PREPARE_OID4VP_RESPONSE_ERROR  | Android/iOS | An error occurred while preparing the data to be signed |
| GENERATE_OID4VP_RESPONSE_ERROR | Android/iOS | An error occurred while generating the response         |

An error can be parsed using the `ModuleErrorSchema` with type `ModuleErrorCodes` exposed by the `ISO18013_7` module. The error can be parsed as follows:

```typescript
import { ISO18013_7 } from '@io-app-it-wallet/io-react-native-iso18013-hsm';
try {
  await ISO18013_7.func();
} catch (error) {
  const parsedError = ISO18013_7.ModuleErrorSchema.parse(error); // Or ModuleErrorSchema.safeParse(error) for safe parsing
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
