import { IOMarkdown, useIOBottomSheetModal } from '@io-eudiw-app/commons';
import { FooterActions, VSpacer } from '@pagopa/io-app-design-system';
import { useTranslation } from 'react-i18next';

type Params = {
  /** Called after the bottom sheet is dismissed through the secondary action */
  onContinue?: () => void;
  /** Copies the password, leaving the bottom sheet open */
  onCopy: () => void;
  /** Called when the bottom sheet is dismissed in any way */
  onDismiss?: () => void;
};

/**
 * Bottom sheet which reminds the user to copy and save the IT-Wallet password, shared by the flows which set it.
 */
export const useCopyHsmPasswordBottomSheet = ({
  onContinue,
  onCopy,
  onDismiss
}: Params) => {
  const { t } = useTranslation(['hsm', 'common']);

  const copyHsmPasswordBottomSheet = useIOBottomSheetModal({
    closeAccessibilityLabel: t('common:buttons.close'),
    component: (
      <>
        <IOMarkdown content={t('copyHsmPasswordBottomSheet.body')} />
        <VSpacer size={48} />
        <VSpacer size={32} />
      </>
    ),
    footer: (
      <FooterActions
        actions={{
          primary: {
            label: t('copyHsmPasswordBottomSheet.primaryAction'),
            onPress: onCopy
          },
          secondary: {
            label: t('copyHsmPasswordBottomSheet.secondaryAction'),
            onPress: () => {
              copyHsmPasswordBottomSheet.dismiss();
              onContinue?.();
            }
          },
          type: 'TwoButtons'
        }}
      />
    ),
    onDismiss,
    title: t('copyHsmPasswordBottomSheet.title')
  });

  return copyHsmPasswordBottomSheet;
};
