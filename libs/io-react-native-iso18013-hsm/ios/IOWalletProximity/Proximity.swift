//
//  Proximity.swift
//  IOWalletProximity
//
//  Created by Antonio on 13/11/24.
//
internal import SwiftCBOR
import Foundation

public enum ProximityError : LocalizedError, CustomStringConvertible {
    case nullObject(objectName: String)
    case decodingFailed(objectName: String)
    case error(error: Error)
    case disconnectedWithoutProperSessionTermination
    case nfcNotSupported
    case nfcFailedToStart
    case nfcEngagementWihtEngagementDisabled
    case missingSignature(docType: String)
    case invalidSignature(docType: String)
    
    public var description: String {
        switch(self) {
            case .nullObject(let objectName):
                return "'\(objectName)' should not be null"
            
            case .decodingFailed(let objectName):
                return "'\(objectName)' decoding failed"
                
            case .error(let error):
                return error.localizedDescription
            
            case .disconnectedWithoutProperSessionTermination:
                return "Disconnected without proper Session Termination (END_REQUEST)"
        case .nfcFailedToStart:
            return "NFC HCE Failed to start"
        case .nfcNotSupported:
            return "NFC HCE Not supported"
        case .nfcEngagementWihtEngagementDisabled:
            return "Performing NFC Engagement with disabled engagement"
        case .missingSignature(let docType):
            return "Missing device signature for document '\(docType)'"
        case .invalidSignature(let docType):
            return "Invalid device signature for document '\(docType)', expected an ES256 signature in raw (r||s) or DER representation"
        }
    }
    
    // Exposes `description` through `localizedDescription` when the error is type-erased to `Error`.
    public var errorDescription: String? { description }
}

public enum SessionDataStatus : UInt64 {
    
    /*
     **Table 20 — SessionData status codes**
     __________________________________________________________________________
     | Status code | Description               | Action required                 |
     --------------------------------------------------------------------------
     |     10      | Error: session encryption | The session shall be terminated.|
     |     11      | Error: CBOR decoding      | The session shall be terminated.|
     |     20      | Session termination       | The session shall be terminated.|
     --------------------------------------------------------------------------
     
     */
    
    case errorSessionEncryption = 10
    case errorCborDecoding = 11
    case sessionTermination = 20
    
}

public enum ProximityEvents {
    //The device is done sending documents
    case onDocumentPresentationCompleted
    
    //The device is connecting to the verifier app
    case onDeviceConnecting
    
    //The device has connected to the verifier app
    case onDeviceConnected
    
    //The device has received a new request from the verifier app
    case onDocumentRequestReceived(request: [
        (docType: String,
         nameSpaces: [String: [String: Bool]],
         isAuthenticated: Bool,
         certificateData: [String: String]?)
    ]?)
    
    //The device has received the termination flag from the verifier app
    case onDeviceDisconnected
    
    //An error occurred
    case onError(error: Error)
    
}

//@available(*, deprecated, message: "Use ISO18013")
class Proximity: @unchecked Sendable {
    
    public static let shared: Proximity = Proximity()
    
    public var proximityHandler: ((ProximityEvents) -> Void)?
    
    public var nfcHandler: ((ProximityNfcEvents) -> Void)? {
        didSet {
            LibIso18013Proximity.shared.nfcHandler = nfcHandler
        }
    }
    
    private var proximityListener: ProximityListener?
    private var trustedCertificates: [[SecCertificate]] = []
    
    
    //  Initialize the BLE manager, set the necessary listeners. Start the BLE
    //  - Parameters:
    //      - trustedCertificates: list of trusted certificates to verify reader validity
    public func start(_ trustedCertificates: [[Data]]? = nil) throws {
        
        self.trustedCertificates = trustedCertificates?.compactMap {
            $0.compactMap {
                SecCertificateCreateWithData(nil, $0 as CFData)
            }
        } ?? []
        
        let _proximity = ProximityListener(proximity: self)
        
        LibIso18013Proximity.shared.setListener(_proximity)
        
        self.proximityListener = _proximity
    }
    
    //  Generate the QRCode string
    //  - Returns: A string containing the DeviceEngagement data necessary to start the verification process
    public func getQrCode(deviceRetrivalMethods: [ISO18013DataTransferMode] = [.ble, .nfc], isNfcLateEngagement: Bool = false, allowNfcEngagement: Bool = false) throws -> String {
        do {
            let qrCode = try LibIso18013Proximity.shared.getQrCodePayload(deviceRetrivalMethods, isNfcLateEngagement: isNfcLateEngagement, allowNfcEngagement: allowNfcEngagement)
            
            return qrCode
        }
        catch {
            throw ProximityError.error(error: error)
        }
    }
    
    
    public func startNfc(_ deviceRetrivalMethods: [ISO18013DataTransferMode] = [.ble, .nfc], isLateNfc: Bool, allowEngagement: Bool) async throws -> Bool {
        if #available(iOS 17.4, *) {
            
            return try await LibIso18013Proximity.shared.startNfcEngagement(deviceRetrivalMethods, isLateNfc: isLateNfc, allowEngagement: allowEngagement)
        } else {
            // Fallback on earlier versions
        }
        return false
    }
    
    public func stopNfc() async throws -> Bool {
        print("stopNfc")
        if #available(iOS 17.4, *) {
            return try await LibIso18013Proximity.shared.stopNfc()
        } else {
            // Fallback on earlier versions
        }
        return false
    }
    
    
    //  Responds to a request for data from the reader with deviceResponse.
    //  - Parameters:
    //      - deviceResponse: deviceResponse as cbor encoded
    public func dataPresentation(_ deviceResponse: [UInt8]) throws {
        guard let proximityListener = self.proximityListener else {
            throw ProximityError.nullObject(objectName: "proximityListener")
        }
        
        guard let deviceResponse = try DeviceResponse(data: deviceResponse) else {
            throw ProximityError.decodingFailed(objectName: "deviceResponse")
        }
        
        
        proximityListener.onResponse?(true, deviceResponse, SessionDataStatus.sessionTermination.rawValue)
    }
    
    //  Responds to a request for data from the reader with error.
    //  - Parameters:
    //      - error: SessionDataStatus
    public func errorPresentation(_ error: SessionDataStatus) throws {
        guard let proximityListener = self.proximityListener else {
            throw ProximityError.nullObject(objectName: "proximityListener")
        }
        
        proximityListener.onResponse?(false, nil, error.rawValue)
    }
    
    
    
   /**
    * Generate session transcript with the OpenID4VPHandover of OpenID4VP 1.0 (Appendix B.2.6.1)
    * This method is used for OpenID4VP flows not using the Digital Credentials API.
    *
    * - Parameters:
    *   - clientId: Authorization Request 'client_id', including its prefix
    *   - responseUri: Authorization Request 'response_uri'
    *   - authorizationRequestNonce: Authorization Request 'nonce'
    *   - jwkThumbprint: JWK SHA-256 Thumbprint (RFC 7638) of the Verifier's key used to encrypt the response, nil when the response is not encrypted
    *
    * - Returns: A CBOR-encoded SessionTranscript object
    */
    public func generateOID4VPSessionTranscriptCBOR(
        clientId: String,
        responseUri: String,
        authorizationRequestNonce: String,
        jwkThumbprint: [UInt8]?
    ) -> [UInt8] {
        return generateOID4VPSessionTranscript(
            clientId: clientId,
            responseUri: responseUri,
            authorizationRequestNonce: authorizationRequestNonce,
            jwkThumbprint: jwkThumbprint
        ).encode(options: CBOROptions())
    }
    
    
    private func generateOID4VPSessionTranscript(
        clientId: String,
        responseUri: String,
        authorizationRequestNonce: String,
        jwkThumbprint: [UInt8]?
    ) -> SessionTranscript {
        return SessionTranscript(
            handOver: OID4VPHandover(
                clientId: clientId,
                responseUri: responseUri,
                authorizationRequestNonce: authorizationRequestNonce,
                jwkThumbprint: jwkThumbprint
            ).toCBOR(options: CBOROptions())
        )
    }
    
    /**
     * Generate the data to be signed by an external signer (e.g. a remote HSM) for the device authentication of each document
     * which will be included in the DeviceResponse.
     * Each value is the CBOR encoded COSE Sig_structure of the DeviceAuthentication which must be signed with ES256 (ECDSA P-256 with SHA-256).
     * The signatures can then be fed to ``generateDeviceResponse(items:documents:signatures:)`` with the same items and documents.
     *
     * - Parameters:
     *   - items: json of map of [documentType: [nameSpace: [elementIdentifier: allowed]]]
     *   - documents: List of documents.
     *   - sessionTranscript: CBOR encoded session transcript. When nil, the session transcript of the current proximity session is used.
     *
     * - Returns: A map of [documentType: data to be signed]
     */
    public func generateDeviceAuthenticationToBeSigned(items: [String: [String: [String: Bool]]]?,
                                                       documents: [ProximityDocument]?,
                                                       sessionTranscript: [UInt8]?) throws -> [String: [UInt8]] {
        let transcript = try resolveSessionTranscript(sessionTranscript)
        
        var toBeSigned = [String: [UInt8]]()
        
        try selectRequestedDocuments(items: items, documents: documents).forEach({
            selected in
            toBeSigned[selected.document.docType] = [UInt8](MdocAuthentication.getDeviceAuthToBeSigned(transcript: transcript, docType: selected.msoDocType))
        })
        
        return toBeSigned
    }
    
    /**
     * Generate DeviceResponse to request for data from the reader using device signatures computed by an external signer
     * over the data returned by ``generateDeviceAuthenticationToBeSigned(items:documents:sessionTranscript:)``.
     *
     * - Parameters:
     *   - items: json of map of [documentType: [nameSpace: [elementIdentifier: allowed]]]
     *   - documents: List of documents.
     *   - signatures: map of [documentType: ES256 signature], each signature either in raw (r||s) or DER representation
     *
     * The session transcript is not required since it is bound to the response by the device signatures.
     *
     * - Throws: ``ProximityError/missingSignature(docType:)`` or ``ProximityError/invalidSignature(docType:)`` if a signature for a document to be presented is missing or malformed.
     * - Returns: A CBOR-encoded DeviceResponse object
     */
    public func generateDeviceResponse(items: [String: [String: [String: Bool]]]?,
                                       documents: [ProximityDocument]?,
                                       signatures: [String: [UInt8]]) throws -> [UInt8] {
        let responseDocuments = try selectRequestedDocuments(items: items, documents: documents).map({
            selected in
            let docType = selected.document.docType
            guard let signature = signatures[docType] else {
                throw ProximityError.missingSignature(docType: docType)
            }
            let deviceAuth: DeviceAuth
            do {
                deviceAuth = try MdocAuthentication.getDeviceAuthForTransferSignature(signature: Data(signature))
            } catch {
                throw ProximityError.invalidSignature(docType: docType)
            }
            return buildResponseDocument(request: selected.request, issuerSigned: selected.issuerSigned, docType: selected.msoDocType, deviceAuth: deviceAuth)
        })
        
        let deviceResponse = DeviceResponse(version: DeviceResponse.defaultVersion,
                                            documents: responseDocuments.isEmpty ? nil : responseDocuments,
                                            documentErrors: nil,
                                            status: 0)
        
        return deviceResponse.encode(options: CBOROptions())
    }
    
    /// Decodes the provided session transcript or, when nil, returns the session transcript of the current proximity session.
    private func resolveSessionTranscript(_ sessionTranscript: [UInt8]?) throws -> SessionTranscript {
        guard let sessionTranscript = sessionTranscript else {
            guard let sessionEncryption = proximityListener?.sessionEncryption else {
                throw ProximityError.nullObject(objectName: "sessionEncryption")
            }
            return sessionEncryption.transcript
        }
        guard let transcript = try SessionTranscript(data: sessionTranscript) else {
            throw ProximityError.decodingFailed(objectName: "sessionTranscript")
        }
        return transcript
    }
    
    /// A document which has been requested and accepted for the presentation.
    private struct SelectedDocument {
        let document: ProximityDocument
        let issuerSigned: IssuerSigned
        let msoDocType: String
        let request: [String: [String: Bool]]
    }
    
    /// Selects the documents to be presented: those whose docType is present in both `items` and `documents`.
    private func selectRequestedDocuments(items: [String: [String: [String: Bool]]]?,
                                          documents: [ProximityDocument]?) throws -> [SelectedDocument] {
        guard let items = items else {
            throw ProximityError.nullObject(objectName: "items")
        }
        
        guard let documents = documents else {
            throw ProximityError.nullObject(objectName: "documents")
        }
        
        var documentsByDocType: [String: ProximityDocument] = [:]
        
        documents.forEach({
            item in
            documentsByDocType[item.docType] = item
        })
        
        return try items.compactMap({
            documentType, request in
            
            guard let document = documentsByDocType[documentType] else {
                return nil
            }
            
            guard let issuerSigned = try IssuerSigned(data: document.issuerSigned) else {
                return nil
            }
            
            guard let msoDocType = issuerSigned.issuerAuth?.mobileSecurityObject.docType else {
                throw ProximityError.nullObject(objectName: "issuerAuth")
            }
            
            return SelectedDocument(document: document, issuerSigned: issuerSigned, msoDocType: msoDocType, request: request)
        })
    }
    
    
    //  Stops the BLE manager and closes connections.
    public func stop() {
        LibIso18013Proximity.shared.stop()
    }
    
    
    //  Retrives state of BLE
    //  - Returns: A Bool indicating if BLE is enabled
    public func isBleEnabled() -> Bool {
        let wait = DispatchGroup()
        
        wait.enter()
        
        var success = false
        
        MdocHelpers.checkBleAccess {
            status in
            switch(status) {
                case .success:
                    success = true
                case .failure(_):
                    success = false
                    
            }
            wait.leave()
        }
        
        wait.wait()
        
        return success
    }
    
    
    
    
    func onRequest(request:  [(docType: String, nameSpaces: [String: [String: Bool]], isAuthenticated: Bool, certificateData: [String: String]?)]) {
        proximityHandler?(.onDocumentRequestReceived(request: request))
    }
    
    func onDeviceRequest(_ deviceRequest: DeviceRequest) {
        onRequest(request: buildDeviceRequestJson(item: deviceRequest))
    }
    
    func buildDeviceRequestJson(item: DeviceRequest) -> [(docType: String, nameSpaces: [String: [String: Bool]], isAuthenticated: Bool, certificateData: [String: String]?)] {
        
        var requestedDocuments: [(docType: String, nameSpaces: [String: [String: Bool]], isAuthenticated: Bool, certificateData: [String: String]?)] = []
        
        item.docRequests.forEach({
            request in
            
            let isSignatureValid: Bool
            let isValidCertificateChain: Bool
            let authenticationMessage: String?
            let certDetails: [String: String]?
            
            if let sessionEncryption = proximityListener?.sessionEncryption {
                let iaca: [[SecCertificate]] = trustedCertificates
                
                (isSignatureValid, isValidCertificateChain, authenticationMessage, certDetails) = MdocTransferHelpers.isDeviceRequestDocumentValid(docR: request, iaca: iaca, sessionEncryption: sessionEncryption)
            }
            else {
                isSignatureValid = false
                isValidCertificateChain = false
                authenticationMessage = nil
                certDetails = nil
            }
            
            print("isSignatureValid: \(isSignatureValid)")
            print("isValidCertificateChain: \(isValidCertificateChain)")
            
            if let authenticationMessage {
                print(authenticationMessage)
            }
            
            let isAuthenticated = isSignatureValid && isValidCertificateChain
            
            requestedDocuments.append((docType: request.itemsRequest.docType, nameSpaces: getRequestedItems(request: request), isAuthenticated: isAuthenticated, certificateData: certDetails))
        })
        
        return requestedDocuments
    }
    
    
    func getRequestedItems(request: DocRequest) -> [String: [String: Bool]] {
        var nsItemsToAdd = [String: [String: Bool]]()
        
        let reqNamespaces =  Array(request.itemsRequest.requestNameSpaces.nameSpaces.keys)
        
        for reqNamespace in reqNamespaces {
            nsItemsToAdd[reqNamespace] = request.itemsRequest.requestNameSpaces.nameSpaces[reqNamespace]?.dataElements
        }
        
        return nsItemsToAdd
    }
    
    func getRequestedValues(request: [String: [String: Bool]], issuerSigned: IssuerSigned) -> (nsItemsToAdd: [String: [IssuerSignedItem]], errors: Errors?) {
        var nsItemsToAdd = [String: [IssuerSignedItem]]()
        var nsErrorsToAdd = [String: ErrorItems]()
        var errors: Errors?
        
        //indaghiamo intenttoretain
        
        if let issuerNs = issuerSigned.issuerNameSpaces {
            request.keys.forEach({
                reqNamespace in
                
                guard let reqItems = request[reqNamespace] else {
                    return
                }
                
                var reqElementIdentifiers = reqItems.filter({
                    key, value in
                    
                    return value
                }).map({
                    key, value in
                    return key
                })
                
                
                guard let items = issuerNs[reqNamespace] else {
                    nsErrorsToAdd[reqNamespace] = Dictionary(grouping: reqElementIdentifiers,
                                                             by: {$0}).mapValues { _ in 0 }
                    return
                }
                
                var itemsReqSet = Set(reqElementIdentifiers)
                
                
                let itemsSet = Set(items.map({$0.elementIdentifier}))
                var itemsToAdd = items.filter({ itemsReqSet.contains($0.elementIdentifier) })
                
                if itemsToAdd.count > 0 {
                    nsItemsToAdd[reqNamespace] = itemsToAdd
                }
                
                let errorItemsSet = itemsReqSet.subtracting(itemsSet)
                if errorItemsSet.count > 0 {
                    nsErrorsToAdd[reqNamespace] = Dictionary(grouping: errorItemsSet,
                                                             by: { $0 }).mapValues { _ in 0 }
                }
                
            })
        }
        
        errors = nsErrorsToAdd.count == 0 ? nil : Errors(errors: nsErrorsToAdd)
        
        return (nsItemsToAdd: nsItemsToAdd, errors: errors)
    }
    
    
    /**
     * Builds a response document with the provided device authentication.
     *
     * - Parameters:
     *   - request: Dictionary mapping namespaces to element identifiers which want to share
     *   - issuerSigned: The issuer-signed data for the document
     *   - docType: The docType contained in the MSO of the document
     *   - deviceAuth: The device authentication of the document
     *
     * - Returns: A Document object
     */
    
    func buildResponseDocument(
        request: [String: [String: Bool]],
        issuerSigned: IssuerSigned,
        docType: String,
        deviceAuth: DeviceAuth) -> Document {
            
            let (nsItemsToAdd, errors) = getRequestedValues(request: request, issuerSigned: issuerSigned)
            
            let issToAdd = IssuerSigned(issuerNameSpaces: IssuerNameSpaces(nameSpaces: nsItemsToAdd),
                                        issuerAuth: issuerSigned.issuerAuth)
            
            return Document(docType: docType,
                            issuerSigned: issToAdd,
                            deviceSigned: DeviceSigned(deviceAuth: deviceAuth),
                            errors: errors)
        }
    
    
    class ProximityListener : @preconcurrency QrEngagementListener {
        
        var proximity: Proximity
        var onResponse: ((Bool, DeviceResponse?, UInt64) -> Void)?
        var sessionEncryption: SessionEncryption?
        
        
        init(proximity: Proximity) {
            self.proximity = proximity
        }
        
        func didChangeStatus(_ newStatus: TransferStatus) {
            switch(newStatus) {
                case .responseSent:
                    self.proximity.proximityHandler?(.onDocumentPresentationCompleted)
                    break
                case .disconnected:
                    self.proximity.proximityHandler?(.onDeviceDisconnected)
                case .connected:
                    self.proximity.proximityHandler?(.onDeviceConnecting)
                case .started:
                    self.proximity.proximityHandler?(.onDeviceConnected)
                default:
                    break
            }
        }
        
        func didReceiveRequest(deviceRequest: DeviceRequest, sessionEncryption: SessionEncryption, onResponse: @escaping (Bool, DeviceResponse?, UInt64) -> Void) {
            self.sessionEncryption = sessionEncryption
            self.onResponse = onResponse
            
            
            proximity.onDeviceRequest(deviceRequest)
            
        }
        
        func didFinishedWithError(_ error: any Error) {
            proximity.proximityHandler?(.onError(error: error))
        }
    }
}
