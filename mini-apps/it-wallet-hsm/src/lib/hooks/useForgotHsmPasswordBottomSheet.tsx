import { IOMarkdown, useIOBottomSheetModal } from '@io-eudiw-app/commons';
import { FooterActions, VSpacer } from '@pagopa/io-app-design-system';
import { useTranslation } from 'react-i18next';

import { HSM_PASSWORD_MIN_LENGTH } from '../utils/hsmPassword';
import { useStartIdentityRecovery } from './useStartIdentityRecovery';

/**
 * Bottom sheet shown when the user forgot the IT-Wallet password, which lets the user confirm the identity again
 * to obtain a new PID and a new password.
 * @param onForgotHsmPassword - Called before starting the identity recovery, to cancel the ongoing operation
 */
export const useForgotHsmPasswordBottomSheet = (
  onForgotHsmPassword?: () => void
) => {
  const { t } = useTranslation(['hsm', 'common']);
  const { startIdentityRecovery } = useStartIdentityRecovery();

  const forgotHsmPasswordBottomSheet = useIOBottomSheetModal({
    closeAccessibilityLabel: t('common:buttons.close'),
    component: (
      <>
        <IOMarkdown
          content={t('presentation.hsmPassword.bottomSheet.body', {
            minLength: HSM_PASSWORD_MIN_LENGTH
          })}
        />
        {/* Leaves room for the two footer actions */}
        <VSpacer size={48} />
        <VSpacer size={32} />
      </>
    ),
    footer: (
      <FooterActions
        actions={{
          primary: {
            label: t('presentation.hsmPassword.bottomSheet.primaryAction'),
            onPress: () => {
              forgotHsmPasswordBottomSheet.dismiss();
              onForgotHsmPassword?.();
              startIdentityRecovery();
            }
          },
          secondary: {
            label: t('common:buttons.close'),
            onPress: () => forgotHsmPasswordBottomSheet.dismiss()
          },
          type: 'TwoButtons'
        }}
      />
    ),
    title: t('presentation.hsmPassword.bottomSheet.title')
  });

  return forgotHsmPasswordBottomSheet;
};
