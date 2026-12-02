import { BodySmall, HStack, Icon, VStack } from '@pagopa/io-app-design-system';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import {
  getHsmPasswordRequirements,
  HSM_PASSWORD_MIN_LENGTH,
  HSM_PASSWORD_REQUIREMENTS
} from '../utils/hsmPassword';

type Props = {
  hsmPassword: string;
};

/**
 * List of the requirements of the IT-Wallet password, each one checked when satisfied by the given password.
 */
export const HsmPasswordRequirements = ({ hsmPassword }: Props) => {
  const { t } = useTranslation('hsm');
  const requirements = getHsmPasswordRequirements(hsmPassword);

  return (
    <VStack space={4} style={styles.requirements}>
      <BodySmall color="grey-700">
        {t('pidIssuance.hsmPassword.requirements.title', {
          minLength: HSM_PASSWORD_MIN_LENGTH
        })}
      </BodySmall>
      {HSM_PASSWORD_REQUIREMENTS.map(requirement => (
        <HStack key={requirement} space={8} style={styles.requirement}>
          <Icon
            color={requirements[requirement] ? 'success-500' : 'grey-300'}
            name="success"
            size={16}
          />
          <BodySmall color="grey-700">
            {t(`pidIssuance.hsmPassword.requirements.${requirement}`)}
          </BodySmall>
        </HStack>
      ))}
    </VStack>
  );
};

const styles = StyleSheet.create({
  requirement: {
    alignItems: 'center'
  },
  requirements: {
    marginTop: 8
  }
});
