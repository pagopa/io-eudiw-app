import type { ParsedDcql, StoredCredentialMetadata } from '../itwTypesUtils';

import { enrichPresentationDetails } from '../itwClaimsUtils';

jest.mock('@pagopa/io-react-native-wallet', () => ({
  Mdoc: {
    getParsedCredentialClaimKey: (namespace: string, key: string) =>
      `${namespace}:${key}`
  }
}));

const mdl = {
  credentialType: 'mDL',
  format: 'mso_mdoc',
  issuerConf: {
    credential_configurations_supported: {
      'org.iso.18013.5.1.mDL': {
        doctype: 'org.iso.18013.5.1.mDL',
        format: 'mso_mdoc',
        scope: 'mDL'
      }
    }
  },
  parsedCredential: {
    'org.iso.18013.5.1:family_name': { name: 'Family name', value: 'Rossi' },
    'org.iso.18013.5.1:given_name': { name: 'Given name', value: 'Mario' }
  }
} as unknown as StoredCredentialMetadata;

describe('enrichPresentationDetails', () => {
  it('displays the requested claims of an mdoc', () => {
    const [detail] = enrichPresentationDetails(
      [
        {
          doctype: 'org.iso.18013.5.1.mDL',
          format: 'mso_mdoc',
          id: 'mdl',
          requiredDisclosures: [
            {
              name: 'family_name',
              namespace: 'org.iso.18013.5.1',
              value: 'Rossi'
            }
          ]
        }
      ] as unknown as ParsedDcql,
      [mdl]
    );

    expect(detail?.claimsToDisplay).toEqual([
      expect.objectContaining({
        id: 'org.iso.18013.5.1:family_name',
        value: 'Rossi'
      })
    ]);
  });
});
