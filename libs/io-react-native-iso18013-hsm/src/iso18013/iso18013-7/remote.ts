import type {
  AcceptedFields,
  DataToBeSigned,
  RequestedDocument,
  Signatures
} from '../types';

import { IoReactNativeIso18013Hsm } from '..';

/**
 * First step of the ISO 18013-7 mDL remote presentation using OID4VP.
 * The SDK doesn't sign the device authentication, which must be signed by an external signer (e.g. a remote HSM).
 * Computes, for each document to be presented, the data which must be signed to produce its device authentication,
 * bound to the OID4VP session transcript.
 * The signatures must then be provided to {@link generateOID4VPDeviceResponse} along with the same documents and accepted fields.
 * @param clientId - the client id extracted from OID4VP session
 * @param responseUri - the response URI extracted from OID4VP session
 * @param authorizationRequestNonce - the authorization request nonce extracted from OID4VP session
 * @param jwkThumbprint - the base64url-encoded SHA-256 thumbprint (RFC 7638) of the response encryption key, or null for an unencrypted response
 * @param documents - an array of {@link RequestedDocument}
 * @param acceptedFields - a record of claims accepted for disclosure extracted from OID4VP session
 * @throws {ModuleError} in case of failure which can be parsed with {@link ModuleErrorSchema}
 * @returns a record mapping each docType to be presented to the base64 encoded data to be signed with ES256
 */
export const prepareOID4VPDeviceResponse = async (
  clientId: string,
  responseUri: string,
  authorizationRequestNonce: string,
  jwkThumbprint: null | string,
  documents: RequestedDocument[],
  acceptedFields: AcceptedFields
): Promise<DataToBeSigned> =>
  await IoReactNativeIso18013Hsm.prepareOID4VPDeviceResponse(
    clientId,
    responseUri,
    authorizationRequestNonce,
    jwkThumbprint,
    documents,
    acceptedFields
  );

/**
 * Second step of the ISO 18013-7 mDL remote presentation using OID4VP.
 * Generates a CBOR device response using the signatures computed over the data returned by {@link prepareOID4VPDeviceResponse}.
 * The OID4VP session parameters are not required since the signatures already bind the response to the session transcript.
 * @param documents - the same documents provided to {@link prepareOID4VPDeviceResponse}
 * @param acceptedFields - the same accepted fields provided to {@link prepareOID4VPDeviceResponse}
 * @param signatures - a record mapping each docType returned by {@link prepareOID4VPDeviceResponse} to its base64 or base64url encoded ES256 signature, either in raw (r||s) or DER representation
 * @throws {ModuleError} in case of failure which can be parsed with {@link ModuleErrorSchema}
 * @returns a base64 encoded device response
 */
export const generateOID4VPDeviceResponse = async (
  documents: RequestedDocument[],
  acceptedFields: AcceptedFields,
  signatures: Signatures
): Promise<string> =>
  await IoReactNativeIso18013Hsm.generateOID4VPDeviceResponse(
    documents,
    acceptedFields,
    signatures
  );
