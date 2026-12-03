import {
  LoadingScreenContent,
  useDisableGestureNavigation,
  useHardwareBackButton
} from '@io-eudiw-app/commons';
import { Body } from '@pagopa/io-app-design-system';
import { StackScreenProps } from '@react-navigation/stack';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import WALLET_ROUTES from '../../navigation/wallet/routes';
import { WalletNavigatorParamsList } from '../../navigation/wallet/WalletNavigator';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  setCredentialIssuancePreAuthError,
  setCredentialIssuancePreAuthRequest
} from '../../store/credentialIssuance';
import { selectCredentials } from '../../store/credentials';
import { selectInstanceKeyTag } from '../../store/instance';
import { lifecycleIsOperationalSelector } from '../../store/lifecycle';
import { ResolvedCredentialOffer } from '../../types';
import { isPreAuthorizedCredentialOffer } from '../../utils/credentialOffer';
import { getCredentialTypeByConfigId } from '../../utils/credentials';

export type CredentialOfferParams = {
  offer: ResolvedCredentialOffer;
};

type Props = StackScreenProps<
  WalletNavigatorParamsList,
  'CREDENTIAL_OFFER_ISSUANCE'
>;

/**
 * Landing screen for credential offer (OID4VCI) deep links and QR codes
 * (`openid-credential-offer://`, `haip-vci://`).
 *
 * If the wallet needs an instance or a PID, activation resumes the pending
 * offer after instance creation for pre-authorized offers, or after PID
 * issuance for authorization-code offers. Otherwise, issuance starts here.
 */
const CredentialOffer = ({ navigation, route }: Props) => {
  const { t } = useTranslation(['common', 'aptitude']);
  const dispatch = useAppDispatch();
  const shouldIssuePidFirst = useAppSelector(lifecycleIsOperationalSelector);
  const instanceKeyTag = useAppSelector(selectInstanceKeyTag);
  const credentials = useAppSelector(selectCredentials);

  // Disable the back gesture navigation and the hardware back button while resolving
  useDisableGestureNavigation();
  useHardwareBackButton(() => true);

  // The offer must be resolved and routed exactly once.
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) {
      return;
    }
    handledRef.current = true;

    try {
      const { offer } = route.params;
      const [credentialConfigId] = offer.credential_configuration_ids;

      // If the offered credential is already in the wallet, there is nothing
      // to issue: inform the user and let them go back to the Wallet Home.
      const credentialType = getCredentialTypeByConfigId(credentialConfigId);
      if (
        credentialType !== undefined &&
        credentials.some(c => c.credentialType === credentialType)
      ) {
        navigation.replace(WALLET_ROUTES.CREDENTIAL_ISSUANCE.ALREADY_OBTAINED);
        return;
      }

      if (
        !instanceKeyTag ||
        (shouldIssuePidFirst && !isPreAuthorizedCredentialOffer(offer))
      ) {
        // Keep the offer so issuance can resume after the required activation step.
        navigation.replace(WALLET_ROUTES.PRESENTATION.WALLET_NOT_ACTIVE, {
          pendingCredential: {
            credential: credentialConfigId,
            issuerUrl: offer.credential_issuer,
            offer
          }
        });
        return;
      }

      // The trust screen handles loading for either grant.
      dispatch(
        setCredentialIssuancePreAuthRequest({
          offer
        })
      );
      navigation.replace(WALLET_ROUTES.CREDENTIAL_ISSUANCE.TRUST);
    } catch (error) {
      dispatch(setCredentialIssuancePreAuthError({ error }));
      navigation.replace(WALLET_ROUTES.CREDENTIAL_ISSUANCE.FAILURE);
    }
  }, [
    route.params,
    shouldIssuePidFirst,
    instanceKeyTag,
    credentials,
    dispatch,
    navigation
  ]);

  return (
    <LoadingScreenContent
      contentTitle={t('aptitude:credentialOffer.loading.title')}
    >
      <Body style={{ textAlign: 'center' }}>
        {t('aptitude:credentialOffer.loading.subtitle')}
      </Body>
    </LoadingScreenContent>
  );
};

export default CredentialOffer;
