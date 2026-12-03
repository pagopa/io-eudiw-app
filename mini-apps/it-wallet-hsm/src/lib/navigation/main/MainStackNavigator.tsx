import { NavigatorScreenParams, PathConfigMap } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

import { RemotePinPrompt } from '../../components/RemotePinPrompt';
import HsmPasswordReset from '../../screens/hsmPasswordReset/HsmPasswordReset';
import HsmPasswordResetLocked from '../../screens/hsmPasswordReset/HsmPasswordResetLocked';
import HsmPasswordResetSuccess from '../../screens/hsmPasswordReset/HsmPasswordResetSuccess';
import QrCodeScanScreen from '../../screens/presentation/QrCodeScanScreen';
import Appearance from '../../screens/settings/Appearance';
import ItwSettings from '../../screens/settings/ItwSettings';
import Preference from '../../screens/settings/Preferences';
import Settings from '../../screens/settings/Settings';
// Internal Imports
import { TabNavigator } from '../tab/TabNavigator';
import WalletNavigator, {
  WalletNavigatorParamsList
} from '../wallet/WalletNavigator';
import MAIN_ROUTES from './routes';

/**
 * Screen parameters for the main navigator.
 */
export type MainNavigatorParamsList = {
  [MAIN_ROUTES.HSM_PASSWORD_RESET.LOCKED]: undefined;
  [MAIN_ROUTES.HSM_PASSWORD_RESET.MAIN]: undefined;
  [MAIN_ROUTES.HSM_PASSWORD_RESET.SUCCESS]: undefined;
  [MAIN_ROUTES.SCAN_QR]: undefined;
  [MAIN_ROUTES.SETTINGS.IT_WALLET]: undefined;
  [MAIN_ROUTES.SETTINGS.MAIN]: undefined;
  [MAIN_ROUTES.SETTINGS.PREFERENCES.APPEARANCE]: undefined;
  [MAIN_ROUTES.SETTINGS.PREFERENCES.MAIN]: undefined;
  [MAIN_ROUTES.TAB_NAV]: undefined;
  [MAIN_ROUTES.WALLET_NAV]: NavigatorScreenParams<WalletNavigatorParamsList>;
};

/**
 * All supported deep link schemes resolve to the centralized {@link DeepLinkHandler}
 * screen. React Navigation strips the scheme before matching, so routing per
 * scheme (presentation vs. credential offer) is decided inside the handler by
 * reading the full URL from the deep linking slice.
 */
export const walletLinkingConfig: PathConfigMap<MainNavigatorParamsList> = {
  [MAIN_ROUTES.WALLET_NAV]: {
    screens: {
      DEEP_LINK_HANDLER: {
        path: ''
      }
    }
  }
};

const Stack = createStackNavigator<MainNavigatorParamsList>();

/**
 * The main stack navigator.
 * Handles async i18n initialization before rendering the navigation tree.
 */
export const MainStackNavigator = () => (
  <>
    <Stack.Navigator
      initialRouteName={MAIN_ROUTES.TAB_NAV}
      screenOptions={{
        headerShown: false
      }}
    >
      <Stack.Screen component={TabNavigator} name={MAIN_ROUTES.TAB_NAV} />

      <Stack.Screen component={WalletNavigator} name={MAIN_ROUTES.WALLET_NAV} />

      <Stack.Screen
        component={QrCodeScanScreen}
        name={MAIN_ROUTES.SCAN_QR}
        options={{ animation: 'slide_from_bottom' }}
      />

      <Stack.Screen component={Settings} name={MAIN_ROUTES.SETTINGS.MAIN} />
      <Stack.Screen
        component={Preference}
        name={MAIN_ROUTES.SETTINGS.PREFERENCES.MAIN}
      />
      <Stack.Screen
        component={Appearance}
        name={MAIN_ROUTES.SETTINGS.PREFERENCES.APPEARANCE}
      />
      <Stack.Screen
        component={ItwSettings}
        name={MAIN_ROUTES.SETTINGS.IT_WALLET}
      />

      <Stack.Group screenOptions={{ gestureEnabled: false }}>
        <Stack.Screen
          component={HsmPasswordReset}
          name={MAIN_ROUTES.HSM_PASSWORD_RESET.MAIN}
        />
        <Stack.Screen
          component={HsmPasswordResetSuccess}
          name={MAIN_ROUTES.HSM_PASSWORD_RESET.SUCCESS}
        />
        <Stack.Screen
          component={HsmPasswordResetLocked}
          name={MAIN_ROUTES.HSM_PASSWORD_RESET.LOCKED}
        />
      </Stack.Group>
    </Stack.Navigator>
    <RemotePinPrompt />
  </>
);
