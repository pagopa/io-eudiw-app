package it.pagopa.io.wallet.hsm.proximity.request

import android.os.Parcelable
import kotlinx.parcelize.Parcelize

@Parcelize
data class DocRequested(
    val issuerSignedContent: ByteArray,
    val docType: String
) : Parcelable
