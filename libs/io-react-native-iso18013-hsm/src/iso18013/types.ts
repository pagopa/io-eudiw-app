/**
 * Common types definition for ISO 18013-5 and ISO 18013-7 modules.
 */

/**
 * This is the type definition for the accepted fields that will be presented to the verifier app.
 * It contains of a nested object structure, where the outermost key represents the credential doctype.
 * The inner dictionary contains namespaces, and for each namespace, there is another dictionary mapping requested claims to a boolean value,
 * which indicates whether the user is willing to present the corresponding claim. Example:
 * `{
 *    "org.iso.18013.5.1.mDL": {
 *      "org.iso.18013.5.1": {
 *        "hair_colour": true, // Indicates the user is willing to present this claim
 *        "given_name_national_character": true,
 *        "family_name_national_character": true,
 *        "given_name": true,
 *     },
 *     {...}
 *    },
 *    {...}
 *  }`
 **/
export type AcceptedFields = Record<
  string,
  Record<string, Record<string, boolean>>
>;

/**
 * Data to be signed for each document to be presented. It maps each docType to the base64 encoded data to be signed.
 * The data is the CBOR encoded COSE Sig_structure of the DeviceAuthentication and must be signed with
 * ES256 (ECDSA P-256 with SHA-256) by the device key bound to the credential.
 */
export type DataToBeSigned = Record<string, string>;

/**
 * Documents type to be used in the ISO18013-5 and ISO18013-7 response generation functions.
 * The SDK doesn't sign the device authentication, thus no key reference is required: the signatures are computed by
 * an external signer (e.g. a remote HSM) over the data returned by the prepare functions.
 * It contains:
 * - issuerSignedContent which is a base64 or base64url encoded string representing the credential;
 * - docType which is the document type.
 */
export type RequestedDocument = {
  docType: string;
  issuerSignedContent: string;
};

/**
 * Signatures computed by an external signer over the {@link DataToBeSigned}.
 * It maps each docType to its base64 or base64url encoded ES256 signature, either in raw (r||s) or DER representation.
 */
export type Signatures = Record<string, string>;
