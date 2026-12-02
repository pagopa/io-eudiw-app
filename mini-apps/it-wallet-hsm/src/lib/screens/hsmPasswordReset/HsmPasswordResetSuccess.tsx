import {
  OperationResultScreenContent,
  useDisableGestureNavigation,
  useHardwareBackButton
} from '@io-eudiw-app/commons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

/**
 * Screen shown when the IT-Wallet password has been changed.
 */
const HsmPasswordResetSuccess = () => {
  const { t } = useTranslation(['hsm', 'common']);
  const navigation = useNavigation();

  useDisableGestureNavigation();
  useHardwareBackButton(() => {
    navigation.goBack();
    return true;
  });

  return (
    <OperationResultScreenContent
      action={{
        label: t('common:buttons.close'),
        onPress: navigation.goBack
      }}
      pictogram="success"
      title={t('hsmPasswordReset.success.title')}
    />
  );
};

export default HsmPasswordResetSuccess;
