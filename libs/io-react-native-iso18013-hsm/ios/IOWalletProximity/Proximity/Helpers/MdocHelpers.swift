//
//  MdocHelpers.swift
//  libIso18013
//
//  Created by Antonio on 17/10/24.
//

import Foundation
import CoreBluetooth
import Combine
import AVFoundation
internal import SwiftCBOR
internal import X509

public typealias RequestItems = [String: [String: [String]]]

class MdocHelpers {
   
    static var errorNoDocumentsDescriptionKey: String { "doctype_not_found" }
    static func getErrorNoDocuments(_ docType: String) -> Error { NSError(domain: "\(MdocBleServer.self)", code: 0, userInfo: ["key": Self.errorNoDocumentsDescriptionKey, "%s": docType]) }
 
    public static func getSessionDataToSend(sessionEncryption: SessionEncryption?, status: TransferStatus, docToSend: DeviceResponse, errorStatus: UInt64 = 11) -> Result<Data, Error> {
        do {
            guard var sessionEncryption else {
                return .failure(ErrorHandler.sessionEncryptionNotInitialized)
            }
            if docToSend.documents == nil {
                //logger.error("Could not create documents to send")
            }
            let cborToSend = docToSend.toCBOR(options: CBOROptions())
            let clearBytesToSend = cborToSend.encode()
            let cipherData = try sessionEncryption.encrypt(clearBytesToSend)
            let sd = SessionData(cipher_data: status == .error ? nil : cipherData, status: status == .error ? errorStatus : 20)
            return .success(Data(sd.encode(options: CBOROptions())))
        } catch { return .failure(error) }
    }
    
    /// Returns the number of blocks that dataLength bytes of data can be split into, given a maximum block size of maxBlockSize bytes.
    /// - Parameters:
    ///   - dataLength: Length of data to be split
    ///   - maxBlockSize: The maximum block size
    /// - Returns: Number of blocks
    public static func CountNumBlocks(dataLength: Int, maxBlockSize: Int) -> Int {
        let blockSize = maxBlockSize
        var numBlocks = 0
        if dataLength > maxBlockSize {
            numBlocks = dataLength / blockSize;
            if numBlocks * blockSize < dataLength {
                numBlocks += 1
            }
        } else if dataLength > 0 {
            numBlocks = 1
        }
        return numBlocks
    }
    
    /// Creates a block for a given block id from a data object. The block size is limited to maxBlockSize bytes.
    /// - Parameters:
    ///   - data: The data object to be sent
    ///   - blockId: The id (number) of the block to be sent
    ///   - maxBlockSize: The maximum block size
    /// - Returns: (chunk:The data block, bEnd: True if this is the last block, false otherwise)
    public static func CreateBlockCommand(data: Data, blockId: Int, maxBlockSize: Int) -> (Data, Bool) {
        let start = blockId * maxBlockSize
        var end = (blockId+1) * maxBlockSize
        var bEnd = false
        if end >= data.count {
            end = data.count
            bEnd = true
        }
        let chunk = data.subdata(in: start..<end)
        return (chunk,bEnd)
    }
        
    /// Check if BLE access is allowed and return success or failure
    /// - Parameters:
    ///   - completion: The completion handler with a result indicating success or failure
    public static func checkBleAccess(completion: @escaping (Result<Void, Error>) -> Void) {
        
        let authorization: CBManagerAuthorization
        
        
        if #available(iOS 13.1, *) {
            authorization = CBManager.authorization
        }
        else {
            authorization = .notDetermined
        }
        
        
            switch authorization {
                case .denied:
                    // BLE access is denied, return a failure
                    let error = NSError(domain: "BLEAccess", code: 1, userInfo: [NSLocalizedDescriptionKey: NSLocalizedString("Bluetooth access is denied", comment: "")])
                    completion(.failure(error))
                case .restricted:
                    // BLE access is restricted
                    let error = NSError(domain: "BLEAccess", code: 2, userInfo: [NSLocalizedDescriptionKey: NSLocalizedString("Bluetooth access is restricted", comment: "")])
                    completion(.failure(error))
                case .allowedAlways:
                    completion(.success(()))
                case .notDetermined:
                    // Authorization is not determined, request access
                    CBCentralManager(delegate: BLEAccessDelegate { granted in
                        completion(granted)
                    }, queue: nil)
                @unknown default:
                    // Unknown authorization status, handle gracefully
                    let error = NSError(domain: "BLEAccess", code: 3, userInfo: [NSLocalizedDescriptionKey: NSLocalizedString("Unknown Bluetooth authorization status", comment: "")])
                    completion(.failure(error))
            }
    }

    
    /// Checks if the user has granted permission to access the camera
    /// - Parameters:
    ///   - completion: A closure that returns success or failure based on the camera access status
    public static func checkCameraAccess(completion: @escaping (Result<Void, Error>) -> Void) {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
            case .denied:
                completion(.failure(NSError(domain: "CameraAccess", code: 1, userInfo: [NSLocalizedDescriptionKey: "Camera access is denied"])))
            case .restricted:
                completion(.failure(NSError(domain: "CameraAccess", code: 2, userInfo: [NSLocalizedDescriptionKey: "Camera access is restricted"])))
            case .authorized:
                completion(.success(()))
            case .notDetermined:
                AVCaptureDevice.requestAccess(for: .video) { success in
                    if success {
                        completion(.success(()))
                    } else {
                        completion(.failure(NSError(domain: "CameraAccess", code: 3, userInfo: [NSLocalizedDescriptionKey: "Camera access was not granted"])))
                    }
                }
            @unknown default:
                completion(.failure(NSError(domain: "CameraAccess", code: 4, userInfo: [NSLocalizedDescriptionKey: "Unknown camera authorization status"])))
        }
    }
    
    /// Get the common name (CN) from the certificate distringuished name (DN)
    public static func getCN(from dn: String) -> String  {
        let regex = try! NSRegularExpression(pattern: "CN=([^,]+)")
        if let match = regex.firstMatch(in: dn, range: NSRange(location: 0, length: dn.count)) {
            if let r = Range(match.range(at: 1), in: dn) {
                return String(dn[r])
            }
        }
        return dn
    }
}

private class BLEAccessDelegate: NSObject, CBCentralManagerDelegate {
    private let completion: (Result<Void, Error>) -> Void
    
    init(completion: @escaping (Result<Void, Error>) -> Void) {
        self.completion = completion
        super.init()
    }
    
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        switch central.state {
            case .poweredOn:
                completion(.success(()))
            default:
                let error = NSError(domain: "BLEAccess", code: 4, userInfo: [NSLocalizedDescriptionKey: NSLocalizedString("Bluetooth access was not granted", comment: "")])
                completion(.failure(error))
        }
    }
}
