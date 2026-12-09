import {
  IOScrollViewWithLargeHeader,
  useHeaderSecondLevel
} from '@io-eudiw-app/commons';
import {
  selectIsDebugModeEnabled,
  setDebugModeEnabled
} from '@io-eudiw-app/debug-info';
import {
  preferencesReset,
  preferencesResetMiniAppSelection
} from '@io-eudiw-app/preferences';
import {
  ContentWrapper,
  Divider,
  IOVisualCostants,
  ListItemNav,
  ListItemSwitch,
  useIOToast
} from '@pagopa/io-app-design-system';
import { useNavigation } from '@react-navigation/native';
import { ComponentProps, useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ListRenderItemInfo } from 'react-native';

import AppVersion from '../../components/AppVersion';
import MAIN_ROUTES from '../../navigation/main/routes';
import { useAppDispatch, useAppSelector } from '../../store';
import { itwCredentialsPidSelector } from '../../store/credentials';
import {
  selectIsLocalCryptoEnabled,
  setLocalCryptoEnabled
} from '../../store/debug';
import {
  resetRemoteKeyLock,
  selectIsRemoteKeyLocked,
  setRemoteKeyLocked
} from '../../store/instance';
import { resetLifecycle } from '../../store/lifecycle';

type ProfileNavListItem = Pick<
  ComponentProps<typeof ListItemNav>,
  'description' | 'onPress' | 'testID'
> & {
  isHidden?: boolean;
  value: string;
};

const DEBUG_TAP_REQUIRED = 4;
const RESET_COUNTER_TIMEOUT = 2000;

/**
 * A screen to show all the options related to the user profile
 */

const Settings = () => {
  const toast = useIOToast();
  const navigation = useNavigation();
  const { t } = useTranslation(['common', 'hsm']);
  const dispatch = useAppDispatch();
  const isDebugModeEnabled = useAppSelector(selectIsDebugModeEnabled);
  const pid = useAppSelector(itwCredentialsPidSelector);
  const isRemoteKeyLocked = useAppSelector(selectIsRemoteKeyLocked);
  const isLocalCryptoEnabled = useAppSelector(selectIsLocalCryptoEnabled);
  const idResetTap = useRef<ReturnType<typeof setInterval> | undefined>(
    undefined
  );
  const [tapsOnAppVersion, setTapsOnAppVersion] = useState(0);

  useHeaderSecondLevel({
    title: ''
  });

  const profileNavListItems: readonly ProfileNavListItem[] = [
    {
      description: t('hsm:settings.itWallet.description'),
      onPress: () => navigation.navigate(MAIN_ROUTES.SETTINGS.IT_WALLET),
      value: t('hsm:settings.itWallet.title')
    },
    {
      description: t('hsm:settings.preferences.description'),
      onPress: () => navigation.navigate(MAIN_ROUTES.SETTINGS.PREFERENCES.MAIN),
      // Preferences
      value: t('hsm:settings.preferences.title')
    },
    {
      description: t('hsm:settings.changeApp.description'),
      onPress: () => dispatch(preferencesResetMiniAppSelection()),
      value: t('hsm:settings.changeApp.title')
    }
  ];

  // Options only available in debug mode, shown below the debug mode switch
  const debugNavListItems: readonly ProfileNavListItem[] = [
    {
      description: t('hsm:settings.debug.wallet.description'),
      onPress: () => {
        dispatch(resetLifecycle());
        toast.success(t('common:generics.success'));
      },
      value: t('hsm:settings.debug.wallet.title')
    },
    // Only the local lock state is changed, the Remote WSCD key is left untouched
    {
      description: t('hsm:settings.debug.lockRemoteKey.description'),
      isHidden: !pid?.remoteKey || isRemoteKeyLocked,
      onPress: () => {
        dispatch(setRemoteKeyLocked());
        toast.success(t('common:generics.success'));
      },
      value: t('hsm:settings.debug.lockRemoteKey.title')
    },
    {
      description: t('hsm:settings.debug.unlockRemoteKey.description'),
      isHidden: !isRemoteKeyLocked,
      onPress: () => {
        dispatch(resetRemoteKeyLock());
        toast.success(t('common:generics.success'));
      },
      value: t('hsm:settings.debug.unlockRemoteKey.title')
    },
    {
      description: t('hsm:settings.debug.app.description'),
      onPress: () => {
        dispatch(preferencesReset());
        toast.success(t('common:generics.success'));
      },
      value: t('hsm:settings.debug.app.title')
    }
  ].filter(({ isHidden }) => !isHidden);

  const renderProfileNavItem = useCallback(
    ({ item }: ListRenderItemInfo<ProfileNavListItem>) => {
      const { description, onPress, testID, value } = item;
      const accessibilityLabel = description
        ? `${value}; ${description}`
        : value;

      return (
        <ListItemNav
          accessibilityLabel={accessibilityLabel}
          description={description}
          onPress={onPress}
          testID={testID}
          value={value}
        />
      );
    },
    []
  );

  const keyExtractor = useCallback(
    (item: ProfileNavListItem, index: number) => `${item.value}-${index}`,
    []
  );

  const resetAppTapCounter = useCallback(() => {
    setTapsOnAppVersion(0);
    clearInterval(idResetTap.current);
  }, []);

  // When tapped 5 times activate the debug mode of the application.
  // If more than two seconds pass between taps, the counter is reset
  const onTapAppVersion = useCallback(() => {
    if (idResetTap.current) {
      clearInterval(idResetTap.current);
    }
    // do nothing
    if (isDebugModeEnabled) {
      return;
    }
    if (tapsOnAppVersion === DEBUG_TAP_REQUIRED) {
      dispatch(setDebugModeEnabled({ state: true }));
      setTapsOnAppVersion(0);
    } else {
      idResetTap.current = setInterval(
        resetAppTapCounter,
        RESET_COUNTER_TIMEOUT
      );
      setTapsOnAppVersion(prevTaps => prevTaps + 1);
    }
  }, [isDebugModeEnabled, resetAppTapCounter, dispatch, tapsOnAppVersion]);

  return (
    <IOScrollViewWithLargeHeader
      title={{
        accessibilityLabel: t('hsm:settings.title'),
        label: t('hsm:settings.title')
      }}
    >
      <FlatList
        contentContainerStyle={{
          paddingHorizontal: IOVisualCostants.appMarginDefault
        }}
        data={profileNavListItems}
        ItemSeparatorComponent={Divider}
        keyExtractor={keyExtractor}
        renderItem={renderProfileNavItem}
        scrollEnabled={false}
      />
      <ContentWrapper>
        <AppVersion onPress={onTapAppVersion} />
        {isDebugModeEnabled && (
          <ListItemSwitch
            label={t('hsm:settings.debug.mode')}
            onSwitchValueChange={enabled =>
              dispatch(setDebugModeEnabled({ state: enabled }))
            }
            testID="debugModeSwitch"
            value={isDebugModeEnabled}
          />
        )}
        {isDebugModeEnabled && (
          <ListItemSwitch
            description={t('hsm:settings.debug.localCrypto.description')}
            label={t('hsm:settings.debug.localCrypto.title')}
            onSwitchValueChange={enabled => {
              // Keys of one implementation can't be used by the other, thus the wallet is reset
              dispatch(setLocalCryptoEnabled(enabled));
              dispatch(resetLifecycle());
              toast.success(t('common:generics.success'));
            }}
            testID="localCryptoSwitch"
            value={isLocalCryptoEnabled}
          />
        )}
      </ContentWrapper>
      {isDebugModeEnabled && (
        <FlatList
          contentContainerStyle={{
            paddingHorizontal: IOVisualCostants.appMarginDefault
          }}
          data={debugNavListItems}
          ItemSeparatorComponent={Divider}
          keyExtractor={keyExtractor}
          renderItem={renderProfileNavItem}
          scrollEnabled={false}
        />
      )}
    </IOScrollViewWithLargeHeader>
  );
};

export default Settings;
