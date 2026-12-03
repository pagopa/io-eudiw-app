import { Divider } from '@pagopa/io-app-design-system';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ParsedClaimsRecord } from '../../utils/claims';
import { ItwCredentialClaim } from './ItwCredentialClaim';

type CredentialClaimsListProps = {
  claims: ParsedClaimsRecord;
  isPid?: boolean;
  isPreview: boolean;
};

/**
 * This component renders the list of claims for a credential.
 * It dinamically renders the list of claims passed as claims prop in the order they are passed.
 * @param claims - the list of claims to display.
 * @param isPid - if true, the claims belong to the PID
 * @param isPreview - if true, the claims won't be rendered with buttons to show the full value
 */
const CredentialPreviewClaimsList = ({
  claims,
  isPid,
  isPreview
}: CredentialClaimsListProps) => {
  const { t } = useTranslation(['common']);
  return (
    <>
      {Object.values(claims).map((elem, index) => (
        <View key={index}>
          <ItwCredentialClaim
            claim={elem}
            clipboardSuccessMessage={t('clipboard.copyFeedback')}
            isPid={isPid}
            isPreview={isPreview}
            showLabel={t('buttons.show')}
          />
          {index < Object.values(claims).length - 1 && <Divider />}
        </View>
      ))}
    </>
  );
};

export default CredentialPreviewClaimsList;
