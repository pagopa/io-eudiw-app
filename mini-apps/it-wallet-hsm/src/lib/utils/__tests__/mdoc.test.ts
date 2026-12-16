import type { Signer } from '@pagopa/io-react-native-wallet';

import { generateMdocDeviceResponse } from '../mdoc';

const mockPrepare = jest.fn();
const mockGenerate = jest.fn();

jest.mock('@io-app-it-wallet/io-react-native-iso18013-hsm', () => ({
  ISO18013_7: {
    generateOID4VPDeviceResponse: (...args: unknown[]) => mockGenerate(...args),
    prepareOID4VPDeviceResponse: (...args: unknown[]) => mockPrepare(...args)
  }
}));

describe('generateMdocDeviceResponse', () => {
  it('signs the device authentication as binary data with the credential signer', async () => {
    const presentationFrame = {
      'org.iso.18013.5.1.mDL': { 'org.iso.18013.5.1': { family_name: true } }
    };
    const documents = [
      { docType: 'org.iso.18013.5.1.mDL', issuerSignedContent: 'issuer-signed' }
    ];
    mockPrepare.mockResolvedValue({ 'org.iso.18013.5.1.mDL': 'to-be-signed' });
    mockGenerate.mockResolvedValue('device-response');
    const sign = jest.fn().mockResolvedValue('signature');

    const response = await generateMdocDeviceResponse({
      clientId: 'client-id',
      docType: 'org.iso.18013.5.1.mDL',
      issuerSignedContent: 'issuer-signed',
      jwkThumbprint: 'thumbprint',
      presentationFrame,
      requestNonce: 'nonce',
      responseUri: 'https://rp.example/response',
      signer: { sign } as unknown as Signer
    });

    expect(mockPrepare).toHaveBeenCalledWith(
      'client-id',
      'https://rp.example/response',
      'nonce',
      'thumbprint',
      documents,
      presentationFrame
    );
    expect(sign).toHaveBeenCalledWith('to-be-signed', {
      encoding: 'base64',
      format: 'raw'
    });
    expect(mockGenerate).toHaveBeenCalledWith(documents, presentationFrame, {
      'org.iso.18013.5.1.mDL': 'signature'
    });
    expect(response).toBe('device-response');
  });
});
