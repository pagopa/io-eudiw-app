/**
 * Routes definition for {@link MainStackNavigator}.
 */
const MAIN_ROUTES = {
  // IT-Wallet password reset flow, which can be started from more screens
  HSM_PASSWORD_RESET: {
    LOCKED: 'MAIN_HSM_PASSWORD_RESET_LOCKED',
    MAIN: 'MAIN_HSM_PASSWORD_RESET',
    SUCCESS: 'MAIN_HSM_PASSWORD_RESET_SUCCESS'
  },
  SCAN_QR: 'MAIN_SCAN_QR',
  SETTINGS: {
    IT_WALLET: 'MAIN_SETTINGS_IT_WALLET',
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
