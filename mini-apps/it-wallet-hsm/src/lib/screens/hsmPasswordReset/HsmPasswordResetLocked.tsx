import {
  OperationResultScreenContent,
  useDisableGestureNavigation,
  useHardwareBackButton
} from '@io-eudiw-app/commons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import { useStartIdentityRecovery } from '../../hooks/useStartIdentityRecovery';

/**
 * Screen shown when the current IT-Wallet password has been entered wrong too many times during the password reset,
 * which locks the PID. The user must confirm the identity again to obtain a new PID and a new password.
 */
const HsmPasswordResetLocked = () => {
  const { t } = useTranslation('hsm');
  const navigation = useNavigation();
  const { startIdentityRecovery } = useStartIdentityRecovery();

  useDisableGestureNavigation();
  useHardwareBackButton(() => true);

  return (
    <OperationResultScreenContent
      action={{
        label: t('hsmPasswordReset.locked.primaryAction'),
        onPress: startIdentityRecovery
      }}
      pictogram="attention"
      secondaryAction={{
        label: t('hsmPasswordReset.locked.secondaryAction'),
        onPress: navigation.goBack
      }}
      subtitle={t('hsmPasswordReset.locked.subtitle')}
      title={t('hsmPasswordReset.locked.title')}
    />
  );
};

export default HsmPasswordResetLocked;
