//
//  MdocAuthentication.swift
//  libIso18013
//
//  Created by Antonio on 17/10/24.
//

import Foundation
internal import SwiftCBOR

/// The security objective of mdoc authentication is to prevent cloning of the mdoc and to mitigate man in the middle attacks.
/// Currently the mdoc side is implemented (generation of device-auth) with device signature only.
/// The device signature is computed by an external signer: this library only computes the data to be signed and assembles the ``DeviceAuth`` from the signature.
struct MdocAuthentication {
    
    /// Computes the bytes which must be signed (COSE Sig_structure) to produce the ``DeviceAuth`` device signature with an external signer.
    /// The signature must be computed with ES256 (ECDSA P-256 with SHA-256) over the returned bytes.
    /// - Parameters:
    ///   - transcript: The session transcript
    ///   - docType: docType of the document to authenticate
    ///   - deviceNameSpacesRawData: device-name spaces raw data. Usually is a CBOR-encoded empty dictionary
    /// - Returns: The CBOR encoded Sig_structure to be signed
    static func getDeviceAuthToBeSigned(transcript: SessionTranscript, docType: String, deviceNameSpacesRawData: [UInt8] = [0xA0]) -> Data {
        let da = DeviceAuthentication(sessionTranscript: transcript, docType: docType, deviceNameSpacesRawData: deviceNameSpacesRawData)
        let contentBytes = da.toCBOR(options: CBOROptions()).taggedEncoded.encode(options: CBOROptions())
        return Cose.makeCoseSign1ToBeSigned(payloadData: Data(contentBytes), alg: .es256)
    }
    
    /// Generates a ``DeviceAuth`` structure from an ES256 signature computed externally over the bytes returned by ``getDeviceAuthToBeSigned(transcript:docType:deviceNameSpacesRawData:)``
    /// - Parameters:
    ///   - signature: ECDSA P-256 signature either in raw (r||s) or in DER representation
    /// - Throws: An error if the signature is not a valid ECDSA P-256 signature
    /// - Returns: DeviceAuth instance
    static func getDeviceAuthForTransferSignature(signature: Data) throws -> DeviceAuth {
        return DeviceAuth(coseMacOrSignature: try Cose.makeDetachedCoseSign1(signature: signature, alg: .es256))
    }
}
