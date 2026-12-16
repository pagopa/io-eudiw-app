package it.pagopa.io.wallet.hsm.cbor.exception

class DocTypeNotValid(docType: String?) : Exception("DocType not valid: $docType")