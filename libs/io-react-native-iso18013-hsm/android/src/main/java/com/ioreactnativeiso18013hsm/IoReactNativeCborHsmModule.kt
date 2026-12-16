package com.ioreactnativeiso18013hsm

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReadableMap
import it.pagopa.io.wallet.hsm.cbor.cose.COSEManager
import it.pagopa.io.wallet.hsm.cbor.parser.CBorParser

class IoReactNativeCborHsmModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String {
    return NAME
  }

  /**
   * Decode base64 or base64url encoded CBOR data to JSON object.
   * Resolves with a string containing the parsed data or rejects with an error code
   * defined in [ModuleErrorCodes].
   * This method does not handle nested CBOR data, which will need additional parsing.
   * @param data the base64 or base64url encoded CBOR string
   */
  @ReactMethod
  fun decode(data: String, promise: Promise) {
    try {
      val buffer = Base64Utils.decodeBase64AndBase64Url(data)
      val result = CBorParser(buffer).toJson()
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject(ModuleErrorCodes.DECODE_ERROR, e.message, e)
    }
  }

  /**
   * Decode base64 or base64url encoded mDOC-CBOR data to a JSON object.
   * Resolves with a string containing the parsed data or rejects with an error code
   * @param data the base64 or base64url encoded mDOC-CBOR string
   */
  @ReactMethod
  fun decodeDocuments(data: String, promise: Promise) {
    try {
      val buffer = Base64Utils.decodeBase64AndBase64Url(data)
      CBorParser(buffer).documentsCborToJson(separateElementIdentifier = true, onComplete = {
        promise.resolve(it)
      }, onError = { e ->
        promise.reject(ModuleErrorCodes.DECODE_DOCUMENTS_ERROR, e.message, e)
      })
    } catch (e: Exception) {
      promise.reject(ModuleErrorCodes.DECODE_DOCUMENTS_ERROR, e.message, e)
    }
  }

  /**
   * Decode base64 or base64url encoded issuerSigned attribute part of an mDOC-CBOR.
   * @param data the base64 or base64url encoded mDOC-CBOR containing the issuerSigned data string
   * Resolves with a string containing the parsed data or rejects with an error code
   * defined in [ModuleErrorCodes].
   */
  @ReactMethod
  fun decodeIssuerSigned(data: String, promise: Promise) {
    try {
      val buffer =
        Base64Utils.decodeBase64AndBase64Url(data)
      val result =
        CBorParser(buffer).issuerSignedCborToJson(separateElementIdentifier = true) ?: run {
          // We don't have the exact error here for some reason
          promise.reject(
            ModuleErrorCodes.DECODE_ISSUER_SIGNED_ERROR,
            "An error occurred while decoding the issuer signed content"
          )
        }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject(ModuleErrorCodes.DECODE_ISSUER_SIGNED_ERROR, e.message, e)
    }
  }

  /**
   * Generates the data to be signed by an external signer (e.g. a remote HSM) in order to create a COSE-Sign1 object.
   * Resolves with the base64 encoded ES256 ToBeSigned (COSE Sig_structure) which must be signed with ES256
   * (ECDSA P-256 with SHA-256) or rejects with an error code defined in [ModuleErrorCodes].
   * The signature must then be provided to {generateSign1} along with the same payload.
   * @param data the base64 or base64url encoded payload to sign
   */
  @ReactMethod
  fun prepareSign1(data: String, promise: Promise) {
    try {
      val payload = Base64Utils.decodeBase64AndBase64Url(data)
      promise.resolve(Base64Utils.encodeBase64(COSEManager().sign1ToBeSigned(payload)))
    } catch (e: Exception) {
      promise.reject(ModuleErrorCodes.SIGN_ERROR, e.message, e)
    }
  }

  /**
   * Creates a COSE-Sign1 object with the payload included from a signature computed by an external signer
   * over the data returned by {prepareSign1}.
   * Resolves with a string containing the COSE-Sign1 object in base64 encoding or rejects with an
   * error code defined in [ModuleErrorCodes].
   * @param data the base64 or base64url encoded payload which has been signed. It must be the same payload provided to {prepareSign1}.
   * @param signature the base64 or base64url encoded ES256 signature either in raw (r||s) or DER representation.
   */
  @ReactMethod
  fun generateSign1(data: String, signature: String, promise: Promise) {
    try {
      val payload = Base64Utils.decodeBase64AndBase64Url(data)
      val signatureBytes = Base64Utils.decodeBase64AndBase64Url(signature)
      val result = COSEManager().sign1(payload = payload, signature = signatureBytes)
      promise.resolve(Base64Utils.encodeBase64(result))
    } catch (e: Exception) {
      promise.reject(ModuleErrorCodes.SIGN_ERROR, e.message, e)
    }
  }

  /**
   * Verifies a COSE-Sign1 object with the provided public key.
   * Resolves with a boolean indicating whether or not the verification succeeded or not or rejects
   * with an error code defined in [ModuleErrorCodes].
   * @param data the COSE-Sign1 object in base64 or base64url encoding
   * @param publicKey the public key in JWK format
   */
  @ReactMethod
  fun verify(data: String, publicKey: ReadableMap, promise: Promise) {
    try {
      val buffer = Base64Utils.decodeBase64AndBase64Url(data)
      val result = COSEManager().verifySign1FromJWK(
        dataSigned = buffer,
        jwk = publicKey.toString()
      )
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject(ModuleErrorCodes.VERIFY_ERROR, e.message, e)
    }
  }

  companion object {
    const val NAME = "IoReactNativeCborHsm"

    // Errors which this module uses to reject a promise
    private object ModuleErrorCodes {
      const val DECODE_ERROR = "DECODE_ERROR"
      const val DECODE_DOCUMENTS_ERROR = "DECODE_DOCUMENTS_ERROR"
      const val DECODE_ISSUER_SIGNED_ERROR = "DECODE_ISSUER_SIGNED_ERROR"
      const val SIGN_ERROR = "SIGN_ERROR"
      const val VERIFY_ERROR = "VERIFY_ERROR"
    }
  }
}
