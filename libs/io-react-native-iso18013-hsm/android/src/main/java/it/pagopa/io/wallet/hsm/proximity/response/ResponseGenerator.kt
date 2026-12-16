package it.pagopa.io.wallet.hsm.proximity.response

import androidx.annotation.VisibleForTesting
import com.android.identity.cbor.Bstr
import com.android.identity.cbor.Cbor
import com.android.identity.cbor.CborArray
import com.android.identity.cbor.CborMap
import com.android.identity.cbor.DataItem
import com.android.identity.cbor.RawCbor
import com.android.identity.cbor.Tagged
import com.android.identity.document.DocumentRequest
import com.android.identity.document.NameSpacedData
import com.android.identity.mdoc.mso.StaticAuthDataParser
import com.android.identity.mdoc.response.DeviceResponseGenerator
import com.android.identity.mdoc.util.MdocUtil
import com.android.identity.util.Constants
import it.pagopa.io.wallet.hsm.cbor.CborLogger
import it.pagopa.io.wallet.hsm.cbor.cose.COSEManager
import it.pagopa.io.wallet.hsm.cbor.model.IssuerSigned
import it.pagopa.io.wallet.hsm.proximity.ProximityLogger
import it.pagopa.io.wallet.hsm.proximity.request.DocRequested
import org.json.JSONObject

/**
 * Generates mdoc device responses whose device authentication is signed by an external signer
 * (e.g. a remote HSM), thus no signing key is ever accessed.
 * The generation happens in two steps:
 * 1. [deviceAuthenticationToBeSigned] returns, for each document to be presented, the ES256 ToBeSigned of the
 * DeviceAuthentication COSE-Sign1 object;
 * 2. [createResponse] creates the device response from the ES256 signatures computed over those data.
 *
 * Both steps select the documents whose docType is present in `fieldRequestedAndAccepted`, which is a JSON
 * with values to share (I.E.:{
 *  "org.iso.18013.5.1.mDL": {
 *  "org.iso.18013.5.1": {
 *  "portrait": true,
 *  "birth_date": true,
 *  "given_name": true,
 *  "issue_date": true,
 *  "expiry_date": true,
 *  "family_name": true,
 *  "document_number": true,
 *  "issuing_country": true,
 *  "issuing_authority": true,
 *  "driving_privileges": true,
 *  "un_distinguishing_sign": true
 *  }
 *  }
 *  }). Documents whose issuerSigned content can't be decoded are skipped.
 */
class ResponseGenerator {
    /**
     * First step of the response generation.
     * It creates the ES256 ToBeSigned (COSE Sig_structure) of the DeviceAuthentication of each document to be
     * presented. Each value must be signed with ES256 (ECDSA P-256 with SHA-256) using the device key of the
     * corresponding document.
     * @param documents the documents which can be presented
     * @param fieldRequestedAndAccepted a JSON with values to share
     * @param sessionTranscript the CBOR encoded session transcript
     * @return a map from each selected docType to the data to be signed
     */
    fun deviceAuthenticationToBeSigned(
        documents: Array<DocRequested>,
        fieldRequestedAndAccepted: String,
        sessionTranscript: ByteArray
    ): Map<String, ByteArray> {
        val coseManager = COSEManager()
        return selectDocuments(documents, JSONObject(fieldRequestedAndAccepted))
            .associate { (docType, _) ->
                docType to coseManager.sign1ToBeSigned(
                    deviceAuthenticationBytes(sessionTranscript, docType)
                )
            }
    }

    /**
     * Second step of the response generation.
     * It creates a mdoc response in ByteArray format respect documents requested and disclosed, using the
     * signatures computed over the data returned by [deviceAuthenticationToBeSigned].
     * @param documents the same documents provided to [deviceAuthenticationToBeSigned]
     * @param fieldRequestedAndAccepted the same JSON provided to [deviceAuthenticationToBeSigned]
     * @param signatures a map from each docType returned by [deviceAuthenticationToBeSigned] to its ES256
     * signature, either in raw (r||s) or DER representation
     * @return the CBOR encoded device response
     * @throws IllegalArgumentException if a signature is missing or not valid
     */
    fun createResponse(
        documents: Array<DocRequested>,
        fieldRequestedAndAccepted: String,
        signatures: Map<String, ByteArray>
    ): ByteArray {
        val deviceResponse = DeviceResponseGenerator(Constants.DEVICE_RESPONSE_STATUS_OK)
        CborLogger.i("Fields requested initially:", fieldRequestedAndAccepted)
        val fieldsRequested = JSONObject(fieldRequestedAndAccepted)
        selectDocuments(documents, fieldsRequested).forEach { (docType, issuerSigned) ->
            val signature = requireNotNull(signatures[docType]) {
                "Missing signature for docType $docType"
            }
            ProximityLogger.i("ADDING DOC", "adding doc to response")
            addDocToResponse(
                responseGenerator = deviceResponse,
                issuerSignedObj = issuerSigned,
                fieldsRequested = fieldsRequested,
                signature = signature,
                docType = docType
            )
        }
        return deviceResponse.generate()
    }

    private fun selectDocuments(
        documents: Array<DocRequested>,
        fieldsRequested: JSONObject
    ): List<Pair<String, IssuerSigned>> = documents.filter {
        fieldsRequested.has(it.docType)
    }.mapNotNull { doc ->
        IssuerSigned.issuerSignedFromByteArray(doc.issuerSignedContent)?.let { doc.docType to it }
    }

    private fun deviceAuthenticationBytes(sessionTranscript: ByteArray, docType: String): ByteArray {
        val deviceAuthentication = Cbor.encode(
            CborArray.builder()
                .add("DeviceAuthentication")
                .add(RawCbor(sessionTranscript))
                .add(docType)
                .addTaggedEncodedCbor(encodedDeviceNameSpaces())
                .end()
                .build()
        )
        return Cbor.encode(Tagged(24, Bstr(deviceAuthentication)))
    }

    private fun encodedDeviceNameSpaces(): ByteArray {
        val dataElements = NameSpacedData.Builder().build()
        val mapBuilder = CborMap.builder()
        for (nameSpaceName in dataElements.nameSpaceNames) {
            val nsBuilder = mapBuilder.putMap(nameSpaceName)
            for (dataElementName in dataElements.getDataElementNames(
                nameSpaceName
            )) {
                nsBuilder.put(
                    dataElementName,
                    RawCbor(
                        dataElements.getDataElement(
                            nameSpaceName,
                            dataElementName
                        )
                    )
                )
            }
        }
        return Cbor.encode(mapBuilder.end().build())
    }

    private fun setDeviceNamespaces(signature: ByteArray, docType: String): DataItem {
        val encodedDeviceSignature = try {
            COSEManager().sign1(payload = byteArrayOf(), signature = signature, isDetached = true)
        } catch (e: IllegalArgumentException) {
            throw IllegalArgumentException("Invalid signature for docType $docType", e)
        }
        val deviceAuthType = "deviceSignature"
        val deviceAuthDataItem = Cbor.decode(encodedDeviceSignature)
        return CborMap.builder()
            .putTaggedEncodedCbor("nameSpaces", encodedDeviceNameSpaces())
            .putMap("deviceAuth")
            .put(deviceAuthType, deviceAuthDataItem)
            .end()
            .end()
            .build()
    }

    @VisibleForTesting
    fun createDataElements(
        issuerSignedObj: IssuerSigned,
        fieldsRequested: JSONObject,
        docType: String
    ): ArrayList<DocumentRequest.DataElement> {
        val dataElements = ArrayList<DocumentRequest.DataElement>()
        val nameSpacesObj = fieldsRequested.optJSONObject(docType)
        nameSpacesObj?.keys()?.forEach { nameSpace ->
            val json = nameSpacesObj.optJSONObject(nameSpace)
            json?.keys()?.forEach { elementIdentifier ->
                val isRequested = json.optBoolean(elementIdentifier) == true
                if (isRequested) {
                    issuerSignedObj.nameSpaces?.get(nameSpace)?.filter {
                        it.elementIdentifier == elementIdentifier
                    }?.forEach {
                        dataElements.add(
                            DocumentRequest.DataElement(
                                nameSpace,
                                it.elementIdentifier!!,
                                false
                            )
                        )
                    }
                }
            }
        }
        return dataElements
    }

    private fun addDocToResponse(
        responseGenerator: DeviceResponseGenerator,
        issuerSignedObj: IssuerSigned,
        fieldsRequested: JSONObject,
        signature: ByteArray,
        docType: String
    ) {
        val dataElements = this.createDataElements(issuerSignedObj, fieldsRequested, docType)
        CborLogger.i("dataElements", dataElements.toString())
        val deviceSigned = setDeviceNamespaces(signature, docType)
        val staticAuthData = StaticAuthDataParser(issuerSignedObj.rawValue!!).parse()
        val request = DocumentRequest(dataElements)
        val issuerNamespaces = MdocUtil.mergeIssuerNamesSpaces(
            request,
            NameSpacedData.fromDataItem(nameSpacedData(issuerSignedObj.nameSpacedData)),
            staticAuthData
        )
        val issuerSignedMapBuilder = CborMap.builder()
        val insOuter = CborMap.builder()
        for (ns in issuerNamespaces.keys) {
            val insInner = insOuter.putArray(ns)
            for (encodedIssuerSignedItemBytes in issuerNamespaces[ns]!!) {
                insInner.add(RawCbor(encodedIssuerSignedItemBytes))
            }
            insInner.end()
        }
        insOuter.end()
        issuerSignedMapBuilder.put("nameSpaces", insOuter.end().build())
        issuerSignedMapBuilder.put("issuerAuth", RawCbor(issuerSignedObj.issuerAuth!!.rawValue!!))
        val issuerSigned = issuerSignedMapBuilder.end().build()
        val mapBuilder = CborMap.builder().apply {
            put("docType", docType)
            put("issuerSigned", issuerSigned)
            put("deviceSigned", deviceSigned)
        }
        responseGenerator.addDocument(Cbor.encode(mapBuilder.end().build()))
    }

    private fun nameSpacedData(map: Map<String, Map<String, ByteArray>>): DataItem {
        CborMap.builder().run {
            for (namespaceName in map.keys) {
                val innerMapBuilder = putMap(namespaceName)
                val namespace = map[namespaceName]!!
                for ((dataElementName, dataElementValue) in namespace) {
                    innerMapBuilder.putTagged(
                        dataElementName,
                        Tagged.ENCODED_CBOR,
                        Bstr(dataElementValue)
                    )
                }
            }
            return end().build()
        }
    }
}