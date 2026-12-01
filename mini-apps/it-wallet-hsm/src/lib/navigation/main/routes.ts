/**
 * Routes definition for {@link MainStackNavigator}.
 */
const MAIN_ROUTES = {
  SCAN_QR: 'MAIN_SCAN_QR',
  SETTINGS: {
    MAIN: 'MAIN_SETTINGS',
    PREFERENCES: {
      APPEARANCE: 'MAIN_SETTINGS_PREFERENCES_APPEARANCE',
      MAIN: 'MAIN_SETTINGS_PREFERENCES'
    }
  },
  // Main section
  TAB_NAV: 'MAIN_TAB_NAV',
  WALLET_NAV: 'MAIN_WALLET_NAV'
} as const;

export default MAIN_ROUTES;
