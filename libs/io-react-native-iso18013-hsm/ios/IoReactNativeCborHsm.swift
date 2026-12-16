import CryptoKit

@objc(IoReactNativeCborHsm)
class IoReactNativeCborHsm: NSObject {
  
  /**
   Decode base64 or base64url encoded CBOR data to JSON object.
   Resolves with a string containing the parsed data or rejects with an error code defined in ``ModuleErrorCodes``.
   This method does not handle nested CBOR data, which will need additional parsing.
   - Parameters:
      - data: The base64 or base64url encoded CBOR string.
      - resolve: The promise to be resolved.
      - reject: The promise to be rejected.
   */
  @objc(decode:withResolver:withRejecter:)
  func decode(
    data: String,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    do{
      let buffer = try Base64Utils.decodeBase64OrBase64URL(base: data)
      guard let json = CborCose.jsonFromCBOR(data: buffer) else {
        // We don't have the exact error here as this method returns nil upon failure
        reject(ModuleErrorCodes.decodeError.rawValue, "Unable to decode CBOR", nil)
        return
      }
      resolve(json);
      
    }catch{
      reject(ModuleErrorCodes.decodeError.rawValue, error.localizedDescription, error)
    }
  }
  
  /**
   Decode base64 or base64url encoded mDOC-CBOR data to a JSON object.
   Resolves with a string containing the parsed data or rejects with an error code defined in ``ModuleErrorCodes``.
   - Parameters:
      - data: The base64 or base64url encoded mDOC-CBOR string.
      - resolve: The promise to be resolved.
      - reject: The promise to be rejected.
   */
  @objc(decodeDocuments:withResolver:withRejecter:)
  func decodeDocuments(
    data: String,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    do{
      let buffer = try Base64Utils.decodeBase64OrBase64URL(base: data)
      guard let json = CborCose.decodeCBOR(data: buffer, true, true) else {
        // We don't have the exact error here as this method returns nil upon failure
        reject(ModuleErrorCodes.decodeDocumentsError.rawValue, "Unable to decode document CBOR", nil)
        return
      }
      resolve(json);
    }catch{
      reject(ModuleErrorCodes.decodeDocumentsError.rawValue, error.localizedDescription, error)
    }
  }
  
  /**
   Decode base64 or base64url encoded issuerSigned attribute part of an mDOC-CBOR.
   Resolves with a string containing the parsed data or rejects with an error code defined in ``ModuleErrorCodes``.
   - Parameters:
      - data: The base64 or base64url encoded mDOC-CBOR containing the issuerSigned data string.
      - resolve: The promise to be resolved.
      - reject: The promise to be rejected.
   */
  @objc(decodeIssuerSigned:withResolver:withRejecter:)
  func decodeIssuerSigned(
    data: String,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    do{
      let buffer = try Base64Utils.decodeBase64OrBase64URL(base: data)
      guard let json = CborCose.issuerSignedCborToJson(data: buffer) else {
        // We don't have the exact error here as this method returns nil upon failure
        reject(ModuleErrorCodes.decodeIssuerSignedError.rawValue, "Unable to decode Issuer Signed CBOR", nil)
        return
      }
      resolve(json);
    }catch{
      reject(ModuleErrorCodes.decodeIssuerSignedError.rawValue, error.localizedDescription, error)
    }
  }
  
  /**
   Computes the data to be signed by an external signer to produce a COSE-Sign1 object of the provided payload.
   The data is the CBOR encoded COSE Sig_structure (ToBeSigned) with the ES256 algorithm in the protected header, thus it must be signed with ECDSA P-256 with SHA-256.
   Resolves with the base64 encoded data to be signed or rejects with an error code defined in ``ModuleErrorCodes``.
   - Parameters:
     - data: The base64 or base64url encoded payload to sign.
     - resolve: The promise to be resolved.
     - reject: The promise to be rejected.
   */
  @objc(prepareSign1:withResolver:withRejecter:)
  func prepareSign1(
    data: String,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    do {
      let payload = try Base64Utils.decodeBase64OrBase64URL(base: data)
      resolve(CborCose.sign1ToBeSigned(payload: payload).base64EncodedString())
    } catch {
      reject(ModuleErrorCodes.signError.rawValue, error.localizedDescription, error)
    }
  }
  
  /**
   Creates a COSE-Sign1 object with the payload included from a signature computed by an external signer over the data returned by ``prepareSign1``.
   Resolves with a string containing the COSE-Sign1 object in base64 encoding or rejects with an error code defined in ``ModuleErrorCodes``.
   - Parameters:
     - data: The base64 or base64url encoded payload which has been signed. It must be the same payload provided to ``prepareSign1``.
     - signature: The base64 or base64url encoded ES256 signature either in raw (r||s) or DER representation.
     - resolve: The promise to be resolved.
     - reject: The promise to be rejected.
   */
  @objc(generateSign1:withSignature:withResolver:withRejecter:)
  func generateSign1(
    data: String,
    signature: String,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    do {
      let payload = try Base64Utils.decodeBase64OrBase64URL(base: data)
      let signatureData = try Base64Utils.decodeBase64OrBase64URL(base: signature)
      let signedPayload = try CborCose.sign1(payload: payload, signature: signatureData)
      resolve(signedPayload.base64EncodedString())
    } catch {
      reject(ModuleErrorCodes.signError.rawValue, error.localizedDescription, error)
    }
  }
  
  /**
   Verifies a COSE-Sign1 object with the provided public key.
   Resolves with boolean indicating whether or not the verification succeeded or not or rejects with an error code defined in ``ModuleErrorCodes``.
   - Parameters:
      - data: The COSE-Sign1 object in base64 or base64url encoding.
      - publicKey: The public key in JWK format.
      - resolve: The promise to be resolved
      - reject: The promise to be rejected..
   */
  @objc(verify:withJwk:withResolver:withRejecter:)
  func verify(
    data: String,
    publicKey: NSDictionary,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    do {
      let buffer = try Base64Utils.decodeBase64OrBase64URL(base: data)
      let publicKeyJson = try JSONSerialization.data(withJSONObject: publicKey, options:[] )
      let publicKeyString = String(data: publicKeyJson, encoding: .utf8)!
      let publicKey = IOWalletCBORCoseKey(jwk: publicKeyString)!
      let verified = CborCose.verify(data: buffer, publicKey: publicKey)
      resolve(verified)
    } catch {
      reject(ModuleErrorCodes.verifyError.rawValue, error.localizedDescription, error)
    }
  }
  
  // Errors which this module uses to reject a promise
  private enum ModuleErrorCodes: String, CaseIterable {
    case decodeError = "DECODE_ERROR"
    case decodeDocumentsError = "DECODE_DOCUMENTS_ERROR"
    case decodeIssuerSignedError = "DECODE_ISSUER_SIGNED_ERROR"
    case signError = "SIGN_ERROR"
    case verifyError = "VERIFY_ERROR"
  }
}
