import {
  IOScrollViewWithLargeHeader,
  useDisableGestureNavigation,
  useHardwareBackButton,
  useHeaderSecondLevel
} from '@io-eudiw-app/commons';
import {
  Alert,
  ContentWrapper,
  IOButton,
  VSpacer,
  VStack
} from '@pagopa/io-app-design-system';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useForgotHsmPasswordBottomSheet } from '../hooks/useForgotHsmPasswordBottomSheet';
import { useAppSelector } from '../store';
import { selectHsmPasswordRemainingAttempts } from '../store/instance';
import { HSM_PASSWORD_MAX_ATTEMPTS } from '../utils/remoteCrypto';
import { HsmPasswordField } from './HsmPasswordField';

type HsmPasswordScreenContentProps = {
  /**
   * Whether the operation is being authorized with the entered password
   */
  isAuthorizing: boolean;
  /**
   * Called when the user goes back, which should ask to confirm the cancellation of the operation
   */
  onBack: () => void;
  /**
   * Called before starting the identity recovery when the user forgot the password, to cancel the operation
   */
  onForgotHsmPassword: () => void;
  onSubmit: (hsmPassword: string) => void;
};

/**
 * Screen content which asks the user for the IT-Wallet password, which authorizes the presentation of the credentials
 * bound to a Remote WSCD key, such as the PID. It shows the attempts left, which are tracked in the instance state.
 */
export const HsmPasswordScreenContent = ({
  isAuthorizing,
  onBack,
  onForgotHsmPassword,
  onSubmit
}: HsmPasswordScreenContentProps) => {
  const { t } = useTranslation(['hsm', 'common']);
  // A lock is not an attempt, thus the last one is shown until the locked screen replaces this one
  const remainingAttempts = Math.max(
    useAppSelector(selectHsmPasswordRemainingAttempts),
    1
  );
  const [hsmPassword, setHsmPassword] = useState('');

  const [attemptsOfHsmPassword, setAttemptsOfHsmPassword] =
    useState(remainingAttempts);

  // A wrong password is cleared to let the user enter it again
  if (attemptsOfHsmPassword !== remainingAttempts) {
    setAttemptsOfHsmPassword(remainingAttempts);
    setHsmPassword('');
  }

  useDisableGestureNavigation();
  useHardwareBackButton(() => {
    onBack();
    return true;
  });
  useHeaderSecondLevel({ goBack: onBack, title: '' });

  const forgotHsmPasswordBottomSheet =
    useForgotHsmPasswordBottomSheet(onForgotHsmPassword);

  return (
    <IOScrollViewWithLargeHeader
      actions={{
        primary: {
          disabled: hsmPassword.length === 0,
          label: t('presentation.hsmPassword.primaryAction'),
          loading: isAuthorizing,
          onPress: () => onSubmit(hsmPassword)
        },
        type: 'SingleButton'
      }}
      description={t('presentation.hsmPassword.description')}
      title={{ label: t('presentation.hsmPassword.title') }}
    >
      <ContentWrapper>
        <VSpacer size={8} />
        <VStack space={24}>
          <HsmPasswordField
            accessibilityLabel={t('presentation.hsmPassword.inputLabel')}
            bottomMessage={t('presentation.hsmPassword.attempt', {
              attempt: HSM_PASSWORD_MAX_ATTEMPTS - remainingAttempts + 1,
              maxAttempts: HSM_PASSWORD_MAX_ATTEMPTS
            })}
            isEditing={!isAuthorizing}
            onChangeText={setHsmPassword}
            placeholder={t('presentation.hsmPassword.inputLabel')}
            rightAction={{
              hideAccessibilityLabel: t('presentation.hsmPassword.hide'),
              revealAccessibilityLabel: t('presentation.hsmPassword.reveal'),
              type: 'reveal'
            }}
            value={hsmPassword}
          />
          {remainingAttempts < HSM_PASSWORD_MAX_ATTEMPTS && (
            <Alert
              content={
                remainingAttempts === 1
                  ? t('presentation.hsmPassword.remainingAttempts.one')
                  : t('presentation.hsmPassword.remainingAttempts.many', {
                      attempts: remainingAttempts
                    })
              }
              variant="warning"
            />
          )}
          <View style={styles.forgotHsmPassword}>
            <IOButton
              label={t('presentation.hsmPassword.forgot')}
              onPress={forgotHsmPasswordBottomSheet.present}
              variant="link"
            />
          </View>
        </VStack>
      </ContentWrapper>
      {forgotHsmPasswordBottomSheet.bottomSheet}
    </IOScrollViewWithLargeHeader>
  );
};

const styles = StyleSheet.create({
  forgotHsmPassword: {
    alignItems: 'flex-start'
  }
});
