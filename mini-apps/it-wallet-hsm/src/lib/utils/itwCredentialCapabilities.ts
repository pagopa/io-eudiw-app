import type { ParseKeys } from 'i18next';

import { openWebUrlInApp } from '@io-eudiw-app/commons';
import { IOToast, type ListItemAction } from '@pagopa/io-app-design-system';
import I18n from 'i18next';
import z from 'zod';

import MAIN_ROUTES from '../navigation/main/routes';
import { navigator } from '../navigation/utils';
import { useAppSelector } from '../store';
import { selectCredential } from '../store/credentials';
import { wellKnownCredential } from './credentials';
import { WellKnownClaim } from './itwClaimsUtils';

export type CredentialInfoAlert = {
  contentI18nKey: ParseKeys<'hsm'>;
  testID: string;
};

export type ItwCredentialCapabilities = {
  getExtraCredentialActions?: (
    appSelectorHook: typeof useAppSelector
  ) => { key: string; props: ListItemAction }[];
  infoAlert?: CredentialInfoAlert;
  invalidStatusFailure?: CredentialInvalidStatusFailure;
  showStatusTag: boolean;
  suppressStatusAlert: boolean;
};

type CredentialInvalidStatusFailure = {
  actionI18nKey: ParseKeys<['common', 'hsm']>;
  actionUrl: string;
  pictogram: 'accessDenied';
  subtitleI18nKey: ParseKeys<['common', 'hsm']>;
  titleI18nKey: ParseKeys<['common', 'hsm']>;
};

const DEFAULT_CAPABILITIES: ItwCredentialCapabilities = {
  showStatusTag: true,
  suppressStatusAlert: false
};

const showFeatureUnavailableToast = () =>
  IOToast.error(I18n.t('featureUnavailable', { ns: 'hsm' }));

const itwCredentialCapabilities: Record<string, ItwCredentialCapabilities> = {
  [wellKnownCredential.BONUS_PARI]: {
    getExtraCredentialActions: appSelectorHook => {
      const credential = appSelectorHook(
        selectCredential(wellKnownCredential.BONUS_PARI)
      );

      const fiscalCode = z
        .string()
        .safeParse(
          credential?.parsedCredential[WellKnownClaim.fiscal_code]?.value
        );

      return [
        {
          key: 'PARI_BONUS_CTA_1',
          props: {
            accessibilityLabel: I18n.t(
              'presentation.credentialDetails.actions.pariPurchases',
              { ns: 'hsm' }
            ),
            icon: 'history',
            label: I18n.t(
              'presentation.credentialDetails.actions.pariPurchases',
              { ns: 'hsm' }
            ),
            onPress: () => {
              if (fiscalCode.success) {
                openWebUrlInApp(
                  `https://dev.bonuselettrodomestici.it/utente/it-wallet/payment/${fiscalCode.data}`,
                  () =>
                    IOToast.error(I18n.t('errors.generic', { ns: 'common' }))
                );
              } else {
                IOToast.error(I18n.t('errors.generic', { ns: 'common' }));
              }
            },
            testID: 'PARI_BONUS_CTA_1_TESTID',
            variant: 'primary'
          }
        }
      ];
    },
    infoAlert: {
      contentI18nKey: 'presentation.alerts.bonusPari.content',
      testID: 'itwBonusPariBannerTestID'
    },
    invalidStatusFailure: {
      actionI18nKey:
        'hsm:credentialIssuance.failure.bonusPariNotRequested.action',
      actionUrl: 'https://dev.bonuselettrodomestici.it/utente',
      pictogram: 'accessDenied',
      subtitleI18nKey:
        'hsm:credentialIssuance.failure.bonusPariNotRequested.subtitle',
      titleI18nKey: 'hsm:credentialIssuance.failure.bonusPariNotRequested.title'
    },
    showStatusTag: false,
    suppressStatusAlert: true
  },
  [wellKnownCredential.DISABILITY_CARD]: DEFAULT_CAPABILITIES,
  [wellKnownCredential.DRIVING_LICENSE]: DEFAULT_CAPABILITIES,
  [wellKnownCredential.PID]: {
    ...DEFAULT_CAPABILITIES,
    getExtraCredentialActions: () => [
      {
        key: 'PID_NEW_HSM_PASSWORD',
        props: {
          accessibilityLabel: I18n.t(
            'presentation.credentialDetails.actions.newHsmPassword',
            { ns: 'hsm' }
          ),
          icon: 'securityPad',
          label: I18n.t(
            'presentation.credentialDetails.actions.newHsmPassword',
            {
              ns: 'hsm'
            }
          ),
          onPress: () =>
            navigator.navigate(MAIN_ROUTES.HSM_PASSWORD_RESET.MAIN),
          testID: 'PID_NEW_HSM_PASSWORD_TESTID',
          variant: 'primary'
        }
      },
      {
        key: 'PID_DISCOVER_IT_WALLET',
        props: {
          accessibilityLabel: I18n.t(
            'presentation.credentialDetails.actions.discoverItWallet',
            { ns: 'hsm' }
          ),
          icon: 'website',
          label: I18n.t(
            'presentation.credentialDetails.actions.discoverItWallet',
            { ns: 'hsm' }
          ),
          onPress: showFeatureUnavailableToast,
          testID: 'PID_DISCOVER_IT_WALLET_TESTID',
          variant: 'primary'
        }
      }
    ]
  }
};

export const getCredentialCapabilities = (
  credentialType: string
): ItwCredentialCapabilities =>
  itwCredentialCapabilities[credentialType] ?? DEFAULT_CAPABILITIES;
