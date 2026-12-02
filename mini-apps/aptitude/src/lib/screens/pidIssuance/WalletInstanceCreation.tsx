import {
  AnimatedImage,
  IOScrollView,
  useDisableGestureNavigation,
  useHardwareBackButtonToDismiss,
  useHeaderSecondLevel
} from '@io-eudiw-app/commons';
import {
  BodySmall,
  ContentWrapper,
  H2,
  HStack,
  IOColors,
  useIOTheme,
  useIOThemeContext,
  VSpacer,
  VStack
} from '@pagopa/io-app-design-system';
import { useNavigation } from '@react-navigation/native';
import { t } from 'i18next';
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';

import Feature1Image from '../../../assets/img/discovery/feature_1.svg';
import Feature2Image from '../../../assets/img/discovery/feature_2.svg';
import Feature3Image from '../../../assets/img/discovery/feature_3.svg';
import Feature4Image from '../../../assets/img/discovery/feature_4.svg';
import Feature5Image from '../../../assets/img/discovery/feature_5.svg';
import { useItwDismissalDialog } from '../../hooks/useItwDismissalDialog';
import { useNavigateToWalletWithReset } from '../../hooks/useNavigateToWalletWithReset';
import { createInstanceThunk } from '../../middleware/instance';
import { useAppDispatch, useAppSelector } from '../../store';
import { setCredentialIssuancePreAuthRequest } from '../../store/credentialIssuance';
import {
  clearPendingCredential,
  resetInstanceCreation
} from '../../store/pidIssuance';
import {
  selectInstanceStatus,
  selectPendingCredential
} from '../../store/selectors/pidIssuance';
import { isPreAuthorizedCredentialOffer } from '../../utils/credentialOffer';

const features = [
  { Image: Feature1Image, key: '1' },
  { Image: Feature2Image, key: '2' },
  { Image: Feature3Image, key: '3' },
  { Image: Feature4Image, key: '4' },
  { Image: Feature5Image, key: '5' }
] as const;

type CreateInstancePromise = ReturnType<ReturnType<typeof createInstanceThunk>>;

const useNavigateAfterInstanceCreation = () => {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { success } = useAppSelector(selectInstanceStatus);
  const pendingCredential = useAppSelector(selectPendingCredential);
  useEffect(() => {
    if (success.status) {
      dispatch(resetInstanceCreation());
      const offer = pendingCredential?.offer;
      if (offer && isPreAuthorizedCredentialOffer(offer)) {
        dispatch(clearPendingCredential());
        dispatch(setCredentialIssuancePreAuthRequest({ offer }));
        navigation.navigate('MAIN_WALLET_NAV', {
          screen: 'CREDENTIAL_ISSUANCE_TRUST'
        });
      } else {
        navigation.navigate('MAIN_WALLET_NAV', {
          screen: 'PID_ISSUANCE_ID_METHOD'
        });
      }
    }
  }, [success, pendingCredential, navigation, dispatch]);
};

/**
 * This is the component that shows the information about the activation of the wallet and creates the wallet instance.
 */
export const WalletInstanceCreation = () => {
  const navigation = useNavigation();
  const { error, loading } = useAppSelector(selectInstanceStatus);
  useNavigateAfterInstanceCreation();
  const dispatch = useAppDispatch();
  const { navigateToWallet } = useNavigateToWalletWithReset();

  const thunkRef = useRef<CreateInstancePromise | null>(null);

  const dismissalDialog = useItwDismissalDialog({
    customLabels: {
      body: t('discovery.screen.itw.dismissalDialog.body', { ns: 'aptitude' }),
      cancelLabel: t('discovery.screen.itw.dismissalDialog.cancel', {
        ns: 'aptitude'
      }),
      confirmLabel: t('discovery.screen.itw.dismissalDialog.confirm', {
        ns: 'aptitude'
      }),
      title: t('discovery.screen.itw.dismissalDialog.title', { ns: 'aptitude' })
    },
    handleDismiss: () => {
      thunkRef.current?.abort();
      dispatch(clearPendingCredential());
      navigateToWallet();
    }
  });

  useHardwareBackButtonToDismiss(() => dismissalDialog.show());
  useDisableGestureNavigation();

  useHeaderSecondLevel({
    goBack: () => dismissalDialog.show(),
    title: ''
  });

  useEffect(() => {
    if (error.status === true) {
      navigation.navigate('MAIN_WALLET_NAV', {
        screen: 'PID_ISSUANCE_FAILURE'
      });
    }
  }, [error, navigation]);

  const onPress = async () => {
    const promise = dispatch(createInstanceThunk());
    thunkRef.current = promise;
  };

  return (
    <IOScrollView
      actions={{
        primary: {
          label: t('discovery.screen.itw.actions.primary', { ns: 'aptitude' }),
          loading,
          onPress
        },
        type: 'SingleButton'
      }}
      includeContentMargins={false}
      testID="itwDiscoveryInfoComponentTestID"
    >
      <HeroImage />
      <VSpacer size={24} />
      <ContentWrapper>
        <H2>{t('discovery.screen.itw.title', { ns: 'aptitude' })}</H2>
        <VSpacer size={24} />
        <VStack space={16}>
          {features.map(({ Image, key }) => (
            <FeatureBlock
              content={t(`discovery.screen.itw.features.${key}`, {
                ns: 'aptitude'
              })}
              image={<Image height={48} width={48} />}
              key={key}
            />
          ))}
        </VStack>
        <VSpacer size={24} />
      </ContentWrapper>
    </IOScrollView>
  );
};

const HeroImage = () => {
  const { themeType } = useIOThemeContext();
  return (
    <AnimatedImage
      source={
        themeType === 'light'
          ? require('../../../assets/img/discovery/itw_hero.png')
          : require('../../../assets/img/discovery/itw_hero_dark.png')
      }
      style={styles.hero}
    />
  );
};

const FeatureBlock = (props: {
  content: string;
  image: React.ReactElement;
}) => {
  const theme = useIOTheme();

  return (
    <HStack
      space={16}
      style={{
        ...styles.feature,
        borderColor: IOColors[theme['cardBorder-default']]
      }}
    >
      {props.image}
      <BodySmall style={{ flex: 1, flexWrap: 'wrap' }}>
        {props.content}
      </BodySmall>
    </HStack>
  );
};

const styles = StyleSheet.create({
  feature: {
    alignItems: 'center',
    borderCurve: 'continuous',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  hero: {
    aspectRatio: 4 / 3,
    height: 'auto',
    resizeMode: 'cover',
    width: '100%'
  }
});
