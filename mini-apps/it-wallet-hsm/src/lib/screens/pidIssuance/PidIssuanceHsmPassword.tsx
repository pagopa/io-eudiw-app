import {
  clipboardSetStringWithFeedback,
  IOMarkdown,
  IOScrollViewWithLargeHeader,
  useHeaderSecondLevel,
  useIOBottomSheetModal
} from '@io-eudiw-app/commons';
import {
  ButtonText,
  ContentWrapper,
  FooterActions,
  Icon,
  useIOTheme,
  VSpacer
} from '@pagopa/io-app-design-system';
import { StackScreenProps } from '@react-navigation/stack';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput } from 'react-native';

import { HsmPasswordField } from '../../components/HsmPasswordField';
import { HsmPasswordRequirements } from '../../components/HsmPasswordRequirements';
import { WalletNavigatorParamsList } from '../../navigation/wallet/WalletNavigator';
import { useAppDispatch } from '../../store';
import { setPidIssuanceHsmPassword } from '../../store/pidIssuance';
import {
  generateHsmPassword,
  isValidHsmPassword
} from '../../utils/hsmPassword';

type Props = StackScreenProps<
  WalletNavigatorParamsList,
  'PID_ISSUANCE_HSM_PASSWORD'
>;

/**
 * Screen which shows the HSM password generated for the user, who can edit it.
 * Once confirmed, the password is handed over to the PID issuance flow and the user moves forward to the PID preview screen.
 */
const PidIssuanceHsmPassword = ({ navigation }: Props) => {
  const { t } = useTranslation(['hsm', 'common']);
  const [hsmPassword, setHsmPassword] = useState(generateHsmPassword);
  const [isEditing, setIsEditing] = useState(false);
  const theme = useIOTheme();
  const dispatch = useAppDispatch();
  const inputRef = useRef<TextInput>(null);
  const isValid = isValidHsmPassword(hsmPassword);

  useHeaderSecondLevel({ title: '' });

  const startEditing = () => {
    setIsEditing(true);
    // The input must be enabled before it can be focused
    setTimeout(() => inputRef.current?.focus());
  };

  const stopEditing = () => {
    if (isValidHsmPassword(hsmPassword)) {
      setIsEditing(false);
    }
  };

  const lostHsmPasswordBottomSheet = useIOBottomSheetModal({
    closeAccessibilityLabel: t('common:buttons.close'),
    component: (
      <>
        <IOMarkdown content={t('pidIssuance.hsmPassword.bottomSheet.body')} />
        <VSpacer size={32} />
      </>
    ),
    footer: (
      <FooterActions
        actions={{
          primary: {
            label: t('pidIssuance.hsmPassword.bottomSheet.primaryAction'),
            onPress: () => {
              lostHsmPasswordBottomSheet.dismiss();
              dispatch(setPidIssuanceHsmPassword({ hsmPassword }));
              navigation.replace('PID_ISSUANCE_PREVIEW');
            }
          },
          type: 'SingleButton'
        }}
      />
    ),
    title: t('pidIssuance.hsmPassword.bottomSheet.title')
  });

  return (
    <IOScrollViewWithLargeHeader
      actions={{
        primary: {
          disabled: !isValid,
          label: t('pidIssuance.hsmPassword.primaryAction'),
          onPress: () => {
            inputRef.current?.blur();
            setIsEditing(false);
            lostHsmPasswordBottomSheet.present();
          }
        },
        type: 'SingleButton'
      }}
      title={{ label: t('pidIssuance.hsmPassword.title') }}
    >
      <ContentWrapper>
        <VSpacer size={24} />
        <HsmPasswordField
          accessibilityLabel={t('pidIssuance.hsmPassword.inputLabel')}
          inputRef={inputRef}
          isEditing={isEditing}
          onBlur={stopEditing}
          onChangeText={setHsmPassword}
          rightAction={{
            editAccessibilityLabel: t('pidIssuance.hsmPassword.edit'),
            onEditPress: startEditing,
            type: 'edit'
          }}
          value={hsmPassword}
        />
        {isEditing && <HsmPasswordRequirements hsmPassword={hsmPassword} />}
        <VSpacer size={24} />
        <Pressable
          accessibilityLabel={t('pidIssuance.hsmPassword.copy')}
          accessibilityRole="button"
          hitSlop={14}
          onPress={() =>
            clipboardSetStringWithFeedback(
              hsmPassword,
              t('pidIssuance.hsmPassword.copied')
            )
          }
          style={({ pressed }) => [styles.copy, pressed && styles.pressed]}
        >
          <Icon
            allowFontScaling
            color={theme['interactiveElem-default']}
            name="copy"
            size={24}
          />
          <ButtonText color={theme['interactiveElem-default']}>
            {t('pidIssuance.hsmPassword.copy')}
          </ButtonText>
        </Pressable>
      </ContentWrapper>
      {lostHsmPasswordBottomSheet.bottomSheet}
    </IOScrollViewWithLargeHeader>
  );
};

export default PidIssuanceHsmPassword;

const styles = StyleSheet.create({
  copy: {
    alignItems: 'center',
    alignSelf: 'center',
    columnGap: 8,
    flexDirection: 'row',
    paddingVertical: 8
  },
  pressed: {
    opacity: 0.6
  }
});
