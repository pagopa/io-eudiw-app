import {
  clipboardSetStringWithFeedback,
  IOMarkdown,
  IOScrollViewWithLargeHeader,
  useDisableGestureNavigation,
  useHardwareBackButton,
  useHeaderSecondLevel,
  useIOBottomSheetModal
} from '@io-eudiw-app/commons';
import {
  Body,
  ContentWrapper,
  Divider,
  FooterActions,
  H6,
  Icon,
  IOButton,
  IOText,
  IOToast,
  useIOTheme,
  VSpacer
} from '@pagopa/io-app-design-system';
import { CommonActions } from '@react-navigation/native';
import { StackScreenProps } from '@react-navigation/stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Keyboard,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  TextInput,
  View
} from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';

import { HsmPasswordField } from '../../components/HsmPasswordField';
import { HsmPasswordRequirements } from '../../components/HsmPasswordRequirements';
import { KeyboardAvoidingScreen } from '../../components/KeyboardAvoidingScreen';
import { useForgotHsmPasswordBottomSheet } from '../../hooks/useForgotHsmPasswordBottomSheet';
import { changeHsmPasswordThunk } from '../../middleware/hsmPasswordReset';
import { MainNavigatorParamsList } from '../../navigation/main/MainStackNavigator';
import MAIN_ROUTES from '../../navigation/main/routes';
import { useAppDispatch, useAppSelector } from '../../store';
import { selectHsmPasswordRemainingAttempts } from '../../store/instance';
import {
  HSM_PASSWORD_MIN_LENGTH,
  isValidHsmPassword
} from '../../utils/hsmPassword';
import { HSM_PASSWORD_MAX_ATTEMPTS } from '../../utils/remoteCrypto';

type FocusedField = 'current' | 'new';

type Props = StackScreenProps<
  MainNavigatorParamsList,
  typeof MAIN_ROUTES.HSM_PASSWORD_RESET.MAIN
>;

type ResultRoute =
  | typeof MAIN_ROUTES.HSM_PASSWORD_RESET.LOCKED
  | typeof MAIN_ROUTES.HSM_PASSWORD_RESET.SUCCESS;

/**
 * Bottom sheet which reminds the user to copy and save the new IT-Wallet password after changing it without copying it.
 * @param onCopy - Copies the new password, leaving the bottom sheet open
 * @param onDismiss - Called when the bottom sheet is dismissed in any way, as the password has already been changed
 */
const useCopyReminderBottomSheet = (
  onCopy: () => void,
  onDismiss: () => void
) => {
  const { t } = useTranslation(['hsm', 'common']);

  const copyReminderBottomSheet = useIOBottomSheetModal({
    closeAccessibilityLabel: t('common:buttons.close'),
    component: (
      <>
        <IOMarkdown
          content={t('hsmPasswordReset.newHsmPassword.bottomSheet.body')}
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
            label: t(
              'hsmPasswordReset.newHsmPassword.bottomSheet.primaryAction'
            ),
            onPress: onCopy
          },
          secondary: {
            label: t(
              'hsmPasswordReset.newHsmPassword.bottomSheet.secondaryAction'
            ),
            onPress: () => copyReminderBottomSheet.dismiss()
          },
          type: 'TwoButtons'
        }}
      />
    ),
    onDismiss,
    title: t('hsmPasswordReset.newHsmPassword.bottomSheet.title')
  });

  return copyReminderBottomSheet;
};

const COPY_HSM_PASSWORD_HIT_SLOP = { bottom: 14, left: 24, right: 24, top: 14 };

type CopyHsmPasswordButtonProps = {
  disabled: boolean;
  onPress: () => void;
};

// IOButton links clip the icon corners and can't be centered, thus the link is reproduced with the same tokens
const CopyHsmPasswordButton = ({
  disabled,
  onPress
}: CopyHsmPasswordButtonProps) => {
  const { t } = useTranslation('hsm');
  const theme = useIOTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={COPY_HSM_PASSWORD_HIT_SLOP}
      onPress={onPress}
      style={[styles.copyHsmPassword, disabled && styles.disabled]}
    >
      {({ pressed }) => {
        const color =
          theme[
            pressed ? 'interactiveElem-pressed' : 'interactiveElem-default'
          ];
        return (
          <>
            <Icon color={color} name="copy" size={24} />
            <IOText color={color} lineHeight={24} size={16} weight="Semibold">
              {t('hsmPasswordReset.newHsmPassword.copy')}
            </IOText>
          </>
        );
      }}
    </Pressable>
  );
};

/**
 * Props shared by the screen password fields: the current attempt message and the reveal action.
 */
const useHsmPasswordFieldsProps = () => {
  const { t } = useTranslation('hsm');
  // A lock is not an attempt, thus the last one is shown until the locked screen replaces this one
  const remainingAttempts = Math.max(
    useAppSelector(selectHsmPasswordRemainingAttempts),
    1
  );
  const attempt = t('presentation.hsmPassword.attempt', {
    attempt: HSM_PASSWORD_MAX_ATTEMPTS - remainingAttempts + 1,
    maxAttempts: HSM_PASSWORD_MAX_ATTEMPTS
  });

  const revealAction = {
    hideAccessibilityLabel: t('presentation.hsmPassword.hide'),
    revealAccessibilityLabel: t('presentation.hsmPassword.reveal'),
    type: 'reveal'
  } as const;
  return { attempt, revealAction };
};

/**
 * The ScrollView doesn't scroll to the focused input, thus this scrolls a section into view when it's focused and when the keyboard is shown.
 * @param isFocused - Whether the section contains the focused input
 * @returns The ScrollView ref and the layout handlers of the content (direct child of the ScrollView) and of the section (direct child of the content)
 */
const useScrollToSectionOnFocus = (isFocused: boolean) => {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const contentY = useRef(0);
  const sectionY = useRef(0);
  const screenHeight = useRef(0);

  const scrollToSection = useCallback(
    () =>
      scrollRef.current?.scrollTo({
        animated: true,
        y: contentY.current + sectionY.current
      }),
    [scrollRef]
  );

  useEffect(() => {
    if (isFocused) {
      scrollToSection();
    }
  }, [isFocused, scrollToSection]);

  return {
    onContentLayout: (e: LayoutChangeEvent) => {
      contentY.current = e.nativeEvent.layout.y;
    },
    // The screen shrinks when the keyboard is shown: on Android this happens after the keyboard events, thus the layout is used
    onScreenLayout: (e: LayoutChangeEvent) => {
      const { height } = e.nativeEvent.layout;
      if (isFocused && height < screenHeight.current) {
        scrollToSection();
      }
      screenHeight.current = height;
    },
    onSectionLayout: (e: LayoutChangeEvent) => {
      sectionY.current = e.nativeEvent.layout.y;
    },
    scrollRef
  };
};

/**
 * Screen which changes the IT-Wallet password, asking the user for the current password and the new one.
 * The Remote WSCD verifies the current password only along with the new one, thus both are asked at once.
 */
const HsmPasswordReset = ({ navigation }: Props) => {
  const { t } = useTranslation(['hsm', 'common']);
  const dispatch = useAppDispatch();
  const newHsmPasswordRef = useRef<TextInput>(null);
  const [currentHsmPassword, setCurrentHsmPassword] = useState('');
  const [newHsmPassword, setNewHsmPassword] = useState('');
  const [copiedHsmPassword, setCopiedHsmPassword] = useState<string>();
  const [focusedField, setFocusedField] = useState<FocusedField>();
  const [isWrongHsmPassword, setIsWrongHsmPassword] = useState(false);
  const [isSameHsmPassword, setIsSameHsmPassword] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const { attempt, revealAction } = useHsmPasswordFieldsProps();
  const { onContentLayout, onScreenLayout, onSectionLayout, scrollRef } =
    useScrollToSectionOnFocus(focusedField === 'new');

  const canContinue =
    currentHsmPassword.length > 0 && isValidHsmPassword(newHsmPassword);

  const goBack = () => {
    if (!isChanging) {
      navigation.goBack();
    }
  };

  useDisableGestureNavigation();
  useHardwareBackButton(() => {
    goBack();
    return true;
  });
  useHeaderSecondLevel({ goBack, title: '' });

  const copyNewHsmPassword = () => {
    setCopiedHsmPassword(newHsmPassword);
    void clipboardSetStringWithFeedback(
      newHsmPassword,
      t('hsmPasswordReset.newHsmPassword.copied')
    );
  };

  // Replaces this screen with the result one, which goes back to the screen which started the flow
  const showResult = (name: ResultRoute) =>
    navigation.dispatch(
      CommonActions.reset({
        ...navigation.getState(),
        routes: [...navigation.getState().routes.slice(0, -1), { name }]
      })
    );

  const copyReminderBottomSheet = useCopyReminderBottomSheet(
    copyNewHsmPassword,
    () => showResult(MAIN_ROUTES.HSM_PASSWORD_RESET.SUCCESS)
  );

  const forgotHsmPasswordBottomSheet = useForgotHsmPasswordBottomSheet();

  const changeHsmPassword = async () => {
    Keyboard.dismiss();
    if (newHsmPassword === currentHsmPassword) {
      setIsSameHsmPassword(true);
      return;
    }
    setIsChanging(true);
    const result = await dispatch(
      changeHsmPasswordThunk({ currentHsmPassword, newHsmPassword })
    );
    setIsChanging(false);
    if (changeHsmPasswordThunk.fulfilled.match(result)) {
      if (copiedHsmPassword === newHsmPassword) {
        showResult(MAIN_ROUTES.HSM_PASSWORD_RESET.SUCCESS);
      } else {
        copyReminderBottomSheet.present();
      }
      return;
    }
    switch (result.payload) {
      case 'locked':
        showResult(MAIN_ROUTES.HSM_PASSWORD_RESET.LOCKED);
        break;
      case 'wrongHsmPassword':
        setIsWrongHsmPassword(true);
        break;
      default:
        IOToast.error(t('hsmPasswordReset.error'));
    }
  };

  return (
    <KeyboardAvoidingScreen onLayout={onScreenLayout}>
      <IOScrollViewWithLargeHeader
        actions={{
          primary: {
            disabled: !canContinue,
            label: t('hsmPasswordReset.primaryAction'),
            loading: isChanging,
            onPress: () => void changeHsmPassword()
          },
          type: 'SingleButton'
        }}
        animatedRef={scrollRef}
        title={{ label: t('hsmPasswordReset.title') }}
      >
        <ContentWrapper onLayout={onContentLayout}>
          <VSpacer size={8} />
          <H6>{t('hsmPasswordReset.currentHsmPassword.title')}</H6>
          <VSpacer size={8} />
          <Body>
            {t('hsmPasswordReset.currentHsmPassword.description', {
              minLength: HSM_PASSWORD_MIN_LENGTH
            })}
          </Body>
          <VSpacer size={16} />
          <HsmPasswordField
            accessibilityLabel={t(
              'hsmPasswordReset.currentHsmPassword.inputLabel'
            )}
            bottomMessage={
              isWrongHsmPassword
                ? t('hsmPasswordReset.currentHsmPassword.wrongHsmPassword', {
                    attempt,
                    interpolation: { escapeValue: false }
                  })
                : attempt
            }
            hasLockIcon={false}
            isEditing={!isChanging}
            isError={isWrongHsmPassword}
            isHighlighted={focusedField === 'current'}
            onBlur={() => setFocusedField(undefined)}
            onChangeText={hsmPassword => {
              setCurrentHsmPassword(hsmPassword);
              setIsWrongHsmPassword(false);
              setIsSameHsmPassword(false);
            }}
            onFocus={() => setFocusedField('current')}
            onSubmitEditing={() => newHsmPasswordRef.current?.focus()}
            placeholder={t('hsmPasswordReset.currentHsmPassword.inputLabel')}
            returnKeyType="next"
            rightAction={revealAction}
            submitBehavior="submit"
            value={currentHsmPassword}
          />
          <VSpacer size={24} />
          <View style={styles.forgotHsmPassword}>
            <IOButton
              label={t('presentation.hsmPassword.forgot')}
              onPress={forgotHsmPasswordBottomSheet.present}
              variant="link"
            />
          </View>
          <VSpacer size={24} />
          <Divider />
          <VSpacer size={24} />
          <View onLayout={onSectionLayout}>
            <H6>{t('hsmPasswordReset.newHsmPassword.title')}</H6>
            <VSpacer size={16} />
            <HsmPasswordField
              accessibilityLabel={t(
                'hsmPasswordReset.newHsmPassword.inputLabel'
              )}
              bottomMessage={
                isSameHsmPassword
                  ? t('hsmPasswordReset.newHsmPassword.sameHsmPassword')
                  : undefined
              }
              hasLockIcon={focusedField === 'new'}
              inputRef={newHsmPasswordRef}
              isEditing={!isChanging}
              isError={isSameHsmPassword}
              isHighlighted={focusedField === 'new'}
              onBlur={() => setFocusedField(undefined)}
              onChangeText={hsmPassword => {
                setNewHsmPassword(hsmPassword);
                setIsSameHsmPassword(false);
              }}
              onFocus={() => setFocusedField('new')}
              placeholder={t('hsmPasswordReset.newHsmPassword.inputLabel')}
              rightAction={revealAction}
              value={newHsmPassword}
            />
            {focusedField === 'new' && (
              <HsmPasswordRequirements hsmPassword={newHsmPassword} />
            )}
            <VSpacer size={24} />
            <CopyHsmPasswordButton
              disabled={newHsmPassword.length === 0 || isSameHsmPassword}
              onPress={copyNewHsmPassword}
            />
          </View>
        </ContentWrapper>
        {forgotHsmPasswordBottomSheet.bottomSheet}
        {copyReminderBottomSheet.bottomSheet}
      </IOScrollViewWithLargeHeader>
    </KeyboardAvoidingScreen>
  );
};

export default HsmPasswordReset;

const styles = StyleSheet.create({
  copyHsmPassword: {
    alignItems: 'center',
    alignSelf: 'center',
    columnGap: 8,
    flexDirection: 'row'
  },
  disabled: {
    opacity: 0.5
  },
  forgotHsmPassword: {
    alignItems: 'flex-start'
  }
});
