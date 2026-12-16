//
//  ProximityDocument.swift
//  IOWalletProximity
//
//  Created by Antonio Caparello on 01/04/25.
//


import Foundation

//  ProximityDocument is a class to store docType and issuerSigned of a document to be presented.
//  The device authentication is signed by an external signer, thus no device key is stored.
public class ProximityDocument {
    public var docType: String
    public var issuerSigned: [UInt8]
    
    public init?(docType: String, issuerSigned: [UInt8]) {
        guard let _ = try? IssuerSigned(data: issuerSigned) else {
            //issuerSigned decoding failed
            return nil
        }
        
        self.docType = docType
        self.issuerSigned = issuerSigned
    }
}
