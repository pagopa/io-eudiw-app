import type { RemotePresentation } from '@pagopa/io-react-native-wallet';

import { ISO18013_7 } from '@io-app-it-wallet/io-react-native-iso18013-hsm';

/**
 * Generates the ISO 18013-7 DeviceResponse of an mdoc for a remote presentation.
 * The device authentication is signed by the signer of the credential, which can be bound to a local or a Remote WSCD key.
 */
export const generateMdocDeviceResponse: RemotePresentation.MdocDeviceResponseGenerator =
  async ({
    clientId,
    docType,
    issuerSignedContent,
    jwkThumbprint,
    presentationFrame,
    requestNonce,
    responseUri,
    signer
  }) => {
    const documents = [{ docType, issuerSignedContent }];
    const acceptedFields = presentationFrame as ISO18013_7.AcceptedFields;

    const dataToBeSigned = await ISO18013_7.prepareOID4VPDeviceResponse(
      clientId,
      responseUri,
      requestNonce,
      jwkThumbprint,
      documents,
      acceptedFields
    );

    // The Remote WSCD limits the open sessions, thus the documents are signed one at a time.
    // COSE uses raw signatures, which the HSM returns without any conversion.
    const signatures: ISO18013_7.Signatures = {};
    for (const [signedDocType, data] of Object.entries(dataToBeSigned)) {
      signatures[signedDocType] = await signer.sign(data, {
        encoding: 'base64',
        format: 'raw'
      });
    }

    return ISO18013_7.generateOID4VPDeviceResponse(
      documents,
      acceptedFields,
      signatures
    );
  };
