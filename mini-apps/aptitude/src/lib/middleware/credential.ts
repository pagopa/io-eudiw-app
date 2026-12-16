import {
  raceEffect,
  regenerateCryptoKey,
  takeLatestEffect
} from '@io-eudiw-app/commons';
import { getEnv } from '@io-eudiw-app/env';
import {
  setIdentificationIdentified,
  setIdentificationStarted,
  setIdentificationUnidentified
} from '@io-eudiw-app/identification';
import { IOToast } from '@pagopa/io-app-design-system';
import {
  createCryptoContextFor,
  CREDENTIAL_OFFER_GRANTS,
  IoWallet,
  RemotePresentation
} from '@pagopa/io-react-native-wallet';
import { AsyncThunk, isAnyOf, TaskAbortError } from '@reduxjs/toolkit';
import * as Crypto from 'expo-crypto';
import { t } from 'i18next';
import { serializeError } from 'serialize-error';

import { navigator } from '../navigation/utils';
import { WalletCombinedRootState } from '../store';
import {
  selectWalletInstanceAttestationAsJwt,
  shouldRequestWalletInstanceAttestationSelector
} from '../store/attestation';
import {
  resetCredentialIssuance,
  selectRequestedCredential,
  selectRequestedCredentialIssuerUrl,
  selectRequestedCredentialOffer,
  setCredentialIssuancePostAuthError,
  setCredentialIssuancePostAuthRequest,
  setCredentialIssuancePostAuthSuccess,
  setCredentialIssuancePreAuthError,
  setCredentialIssuancePreAuthRequest,
  setCredentialIssuancePreAuthSuccess
} from '../store/credentialIssuance';
import {
  addCredential,
  addCredentialWithIdentification,
  selectCredential
} from '../store/credentials';
import { selectSessionId } from '../store/instance';
import { ResolvedCredentialOffer } from '../types';
import { PRE_AUTHORIZED_CODE_GRANT } from '../utils/credentialOffer';
import { wellKnownCredential } from '../utils/credentials';
import { DPOP_KEYTAG, WIA_KEYTAG } from '../utils/crypto';
import { serializeErrorOrUnknown } from '../utils/errors';
import { createWalletFetch } from '../utils/fetch';
import { enrichPresentationDetails } from '../utils/itwClaimsUtils';
import { getInvalidCredentials } from '../utils/itwCredentialStatusUtils';
import { CredentialsVault } from '../utils/itwCredentialVault';
import {
  CredentialFormat,
  StoredCredential,
  StoredCredentialMetadata
} from '../utils/itwTypesUtils';
import {
  getKeyAttestationThunk,
  getWalletInstanceAttestationThunk
} from './attestation';
import { createAppAsyncThunk } from './thunk';
import { AppListenerWithAction, AppStartListening } from './types';

type DcqlQuery = Parameters<
  RemotePresentation.RemotePresentationApi['evaluateDcqlQuery']
>[0];

type ResolveCredentialOfferThunk = AsyncThunk<
  ResolvedCredentialOffer,
  { url: string },
  {
    rejectValue: unknown;
    state: WalletCombinedRootState;
  }
>;

/**
 * Persists a credential bundle: writes the encoded SD-JWT/MDOC to the
 * vault first, and only on success commits the metadata to the Redux
 * slice. If the vault write fails, Redux is left untouched and the error
 * is propagated via `rejectWithValue` so the caller can surface it.
 */
export const persistCredential = createAppAsyncThunk<
  StoredCredentialMetadata,
  { credential: StoredCredential },
  { rejectValue: string }
>(
  'aptitude/credentials/persist',
  async ({ credential }, { dispatch, rejectWithValue }) => {
    const { credential: encoded, ...metadata } = credential;
    try {
      await CredentialsVault.store(metadata.credentialType, encoded);
    } catch (error) {
      return rejectWithValue(JSON.stringify(serializeError(error)));
    }
    dispatch(addCredential({ credential: metadata }));
    return metadata;
  }
);
/* Thunk which resolves and validates a credential offer received via deep link
 * or QR code (OID4VCI, see the IT-Wallet credential offer flow). It supports
 * both by-value and by-reference offers and returns the issuer URL and the
 * first advertised credential configuration id, which are then used to drive
 * the regular issuance flow.
 * The `scope` is intentionally not handled at this stage.
 */
export const resolveCredentialOfferThunk: ResolveCredentialOfferThunk =
  createAppAsyncThunk<
    ResolvedCredentialOffer,
    { url: string },
    { rejectValue: unknown }
  >(
    'aptitude/credentialIssuance/resolveOffer',
    async ({ url }, { getState, rejectWithValue }) => {
      try {
        const wallet = new IoWallet({ version: 'APTITUDE' });
        const sessionId = selectSessionId(getState());
        const appFetch = createWalletFetch(sessionId);

        const offer = await wallet.CredentialsOffer.resolveCredentialOffer(
          url,
          {
            fetch: appFetch
          }
        );

        const [credentialConfigId] = offer.credential_configuration_ids;
        if (!credentialConfigId) {
          throw new Error(
            'The credential offer does not contain any credential configuration id'
          );
        }

        return offer;
      } catch (error) {
        return rejectWithValue(serializeErrorOrUnknown(error));
      }
    }
  );

/**
 * Function which handles the issuance of a credential.
 * The related state is divided in two parts, pre and post authorization.
 * Pre authorization is the phase before the user is asked to authorize the presentation of the required credentials and claims to the issuer.
 * Post authorization is the phase after the user has authorized the presentation of the required credentials and claims to the issuer.
 * Pre-authorized offers skip user authorization and PID presentation.
 * Both grants share credential retrieval and verification.
 */

const obtainCredentialListener: AppListenerWithAction<
  ReturnType<typeof setCredentialIssuancePreAuthRequest>
  // eslint-disable-next-line max-lines-per-function, complexity
> = async (_, listenerApi) => {
  try {
    const {
      EXPO_PUBLIC_EAA_PROVIDER_BASE_URL: defaultIssuerUrl,
      EXPO_PUBLIC_PID_REDIRECT_URI: redirectUri
    } = getEnv();

    /**
     * Check the passed credential type and throw an error if it's not found.
     */
    const state = listenerApi.getState();
    const credentialId = selectRequestedCredential(state);
    if (!credentialId) {
      throw new Error('Credential type not found');
    }

    // When the issuance originates from a credential offer, the issuer URL is
    // provided alongside the request and overrides the default EAA provider.
    const issuerUrl =
      selectRequestedCredentialIssuerUrl(state) ?? defaultIssuerUrl;
    // The whole resolved offer, when the issuance was started from one. It is
    // needed to validate the offer and to select the authorization server.
    const offer = selectRequestedCredentialOffer(state);
    // Checks if the wallet instance attestation needs to be requested
    if (shouldRequestWalletInstanceAttestationSelector(state)) {
      await listenerApi.dispatch(getWalletInstanceAttestationThunk());
    }

    // Gets the Wallet Instance Attestation from the persisted store
    const walletInstanceAttestation = selectWalletInstanceAttestationAsJwt(
      listenerApi.getState()
    );
    if (!walletInstanceAttestation) {
      throw new Error('Wallet Instance Attestation not found');
    }

    const wiaCryptoContext = createCryptoContextFor(WIA_KEYTAG);

    const credentialKeyTag = Crypto.randomUUID().toString();

    // Start the issuance flow
    const sessionId = selectSessionId(listenerApi.getState());
    const appFetch = createWalletFetch(sessionId);

    const wallet = new IoWallet({ version: 'APTITUDE' });
    const keyAttestation = await listenerApi
      .dispatch(getKeyAttestationThunk({ keyTags: [credentialKeyTag] }))
      .unwrap();
    const credentialCryptoContext = createCryptoContextFor(credentialKeyTag);

    const grants = offer
      ? wallet.CredentialsOffer.extractGrantDetails(offer)
      : undefined;
    const authorizationCodeGrant = grants?.authorization_code;
    const preAuthorizedCodeGrant =
      grants && PRE_AUTHORIZED_CODE_GRANT in grants
        ? grants[PRE_AUTHORIZED_CODE_GRANT]
        : undefined;
    if (offer && !authorizationCodeGrant && !preAuthorizedCodeGrant) {
      throw new Error(
        'The credential offer does not contain a supported grant'
      );
    }
    // Even an empty tx_code object requires input. That UI is not implemented yet.
    if (preAuthorizedCodeGrant?.txCode !== undefined) {
      throw new Error(
        'Credential offers requiring a transaction code are not supported yet'
      );
    }
    // Select the server of the grant actually being used, preferring pre-auth.
    const authorizationServer = preAuthorizedCodeGrant
      ? preAuthorizedCodeGrant.authorizationServer
      : authorizationCodeGrant?.authorizationServer;

    // Evaluate issuer trust
    const { issuerConf } = await wallet.CredentialIssuance.evaluateIssuerTrust(
      issuerUrl,
      {
        appFetch,
        authorizationServer
      }
    );

    // Validate the credential offer against the resolved Issuer metadata,
    // enforcing the authorization_server requirement for Issuers relying on
    // multiple authorization servers.
    if (offer) {
      await wallet.CredentialsOffer.validateCredentialOffer({
        credentialIssuerMetadata: issuerConf.authorization_servers
          ? { authorization_servers: issuerConf.authorization_servers }
          : {},
        grantType: preAuthorizedCodeGrant
          ? PRE_AUTHORIZED_CODE_GRANT
          : CREDENTIAL_OFFER_GRANTS.AUTHORIZATION_CODE,
        offer
      });
    }

    listenerApi.throwIfCancelled();
    // Extract the credential type from the config
    const credentialConfig =
      issuerConf.credential_configurations_supported[credentialId];
    if (!credentialConfig) {
      throw new Error(
        'The issuer does not support the requested credential configuration'
      );
    }
    const credentialType =
      credentialConfig.format === CredentialFormat.MDOC
        ? credentialConfig.scope
        : credentialConfig.vct;

    if (!credentialType) {
      throw new Error(
        `Error: The selected credential config doesn't have a credentialType`
      );
    }

    let clientId: string;
    let accessTokenRequest: Parameters<
      IoWallet['CredentialIssuance']['authorizeAccess']
    >[1];
    let authDetailsBound = false;
    if (preAuthorizedCodeGrant) {
      // Same client identity normally derived by startUserAuthorization, without PAR.
      const { kid } = await wiaCryptoContext.getPublicKey();
      listenerApi.throwIfCancelled();
      if (!kid) {
        throw new Error('Wallet Instance Attestation public key ID not found');
      }
      clientId = kid;
      accessTokenRequest = {
        grant_type: PRE_AUTHORIZED_CODE_GRANT,
        'pre-authorized_code': preAuthorizedCodeGrant.preAuthorizedCode
      };
      listenerApi.dispatch(
        setCredentialIssuancePreAuthSuccess({
          credentialType,
          result: undefined
        })
      );
      // No PID claims to approve: keep the loading screen until credential preview.
      listenerApi.dispatch(setCredentialIssuancePostAuthRequest());
    } else {
      const authorization =
        await wallet.CredentialIssuance.startUserAuthorization(
          issuerConf,
          [credentialId],
          { proofType: 'none' },
          {
            appFetch,
            issuerState: authorizationCodeGrant?.issuerState,
            redirectUri,
            scope: authorizationCodeGrant?.scope,
            walletInstanceAttestation,
            wiaCryptoContext
          }
        );

      const { codeVerifier, issuerRequestUri } = authorization;
      authDetailsBound = authorization.credentialDefinition.length > 0;
      clientId = authorization.clientId;
      const pid = selectCredential(wellKnownCredential.PID)(state);

      if (!pid || !pid.keyTag) {
        throw new Error('PID required for EAA issuance but missing.');
      }

      // Retrieve the encoded PID from the vault for the DCQL evaluation
      // and the user authorization step.
      const pidEncoded = await CredentialsVault.get(pid.credentialType);
      if (!pidEncoded) {
        throw new Error('PID encoded credential missing in vault.');
      }

      const requestObject =
        await wallet.CredentialIssuance.getRequestedCredentialToBePresented(
          issuerRequestUri,
          clientId,
          issuerConf,
          appFetch
        );

      // Using only the PID credential
      const credentialsSdJwt: [string, string][] =
        pid.format === 'dc+sd-jwt' && pidEncoded
          ? [[pid.keyTag, pidEncoded]]
          : [];

      const evaluatedDcqlQuery =
        await wallet.RemotePresentation.evaluateDcqlQuery(
          requestObject.dcql_query as DcqlQuery,
          credentialsSdJwt
        );

      // Check whether any of the requested credential is invalid
      const invalidCredentials = getInvalidCredentials(evaluatedDcqlQuery, [
        pid
      ]);

      if (invalidCredentials.length > 0) {
        throw new Error(
          `No credential found for the required VC type: ${invalidCredentials}`
        );
      }

      // Add localization to the requested claims
      const presentationDetails = enrichPresentationDetails(
        evaluatedDcqlQuery,
        [pid]
      );

      listenerApi.throwIfCancelled();
      listenerApi.dispatch(
        setCredentialIssuancePreAuthSuccess({
          credentialType,
          result: presentationDetails
        })
      );
      await listenerApi.take(isAnyOf(setCredentialIssuancePostAuthRequest));

      // Complete the user authorization via form_post.jwt mode
      const { code } =
        await wallet.CredentialIssuance.completeUserAuthorizationWithFormPostJwtMode(
          requestObject,
          issuerConf,
          evaluatedDcqlQuery,
          { appFetch, wiaCryptoContext }
        );

      accessTokenRequest = {
        code,
        code_verifier: codeVerifier,
        grant_type: CREDENTIAL_OFFER_GRANTS.AUTHORIZATION_CODE,
        redirect_uri: redirectUri
      };
    }
    listenerApi.throwIfCancelled();

    // Generate the DPoP context which will be used for the whole issuance flow
    await regenerateCryptoKey(DPOP_KEYTAG);
    listenerApi.throwIfCancelled();
    const dPopCryptoContext = createCryptoContextFor(DPOP_KEYTAG);

    const { accessToken } = await wallet.CredentialIssuance.authorizeAccess(
      issuerConf,
      accessTokenRequest,
      {
        appFetch,
        authDetailsBound,
        dPopCryptoContext,
        walletInstanceAttestation,
        wiaCryptoContext
      }
    );

    listenerApi.throwIfCancelled();
    // Select the requested configuration, regardless of token response order.
    const authorizedCredential = accessToken.authorization_details?.find(
      details => details.credential_configuration_id === credentialId
    );
    const credentialIdentifier =
      authorizedCredential?.credential_identifiers[0];
    if (
      (authDetailsBound || accessToken.authorization_details !== undefined) &&
      !credentialIdentifier
    ) {
      throw new Error(
        'The access token does not authorize the requested credential'
      );
    }
    const credential_configuration_id = credentialId;

    // Obtain the credential
    const { credential, format } =
      await wallet.CredentialIssuance.obtainCredential(
        issuerConf,
        accessToken,
        clientId,
        {
          credential_configuration_id,
          credential_identifier: credentialIdentifier
        },
        {
          appFetch,
          credentialCryptoContext,
          dPopCryptoContext,
          keyAttestation: keyAttestation.attestation
        }
      );

    listenerApi.throwIfCancelled();
    // Parse and verify the credential. The ignoreMissingAttributes flag must be set to false or omitted in production.
    const { expiration, issuedAt, parsedCredential } =
      await wallet.CredentialIssuance.verifyAndParseCredential(
        issuerConf,
        credential,
        credential_configuration_id,
        { credentialCryptoContext, ignoreMissingAttributes: true }
      );

    listenerApi.throwIfCancelled();
    listenerApi.dispatch(
      setCredentialIssuancePostAuthSuccess({
        credential: {
          credential,
          credentialType,
          expiration: expiration.toISOString(),
          format,
          issuedAt: issuedAt?.toISOString(),
          issuerConf,
          keyTag: credentialKeyTag,
          parsedCredential,
          spec_version: 'APTITUDE'
        }
      })
    );
  } catch (error) {
    // Ignore if the task was aborted
    if (error instanceof TaskAbortError || listenerApi.signal.aborted) {
      return;
    }
    // We put the error in both the pre and post auth status as we are unsure where the error occurred.
    const serialized = serializeErrorOrUnknown(error);
    listenerApi.dispatch(
      setCredentialIssuancePostAuthError({ error: serialized })
    );
    listenerApi.dispatch(
      setCredentialIssuancePreAuthError({ error: serialized })
    );
  }
};

/**
 * Listener to store the credential after pin validation.
 * It dispatches the action which shows the pin validation modal and awaits for the result.
 * If the pin is correct, the credential is stored, the issuance state is resetted and the user is navigated to the main screen.
 */
const addCredentialWithAuthListener: AppListenerWithAction<
  ReturnType<typeof addCredentialWithIdentification>
> = async (action, listenerApi) => {
  listenerApi.dispatch(
    setIdentificationStarted({ canResetPin: false, isValidatingTask: true })
  );
  const resAction = await listenerApi.take(
    isAnyOf(setIdentificationIdentified, setIdentificationUnidentified)
  );
  if (setIdentificationIdentified.match(resAction[0])) {
    const persistResult = await listenerApi.dispatch(
      persistCredential(action.payload)
    );
    if (persistCredential.rejected.match(persistResult)) {
      listenerApi.dispatch(
        setCredentialIssuancePostAuthError({ error: persistResult.payload })
      );
      return;
    }
    listenerApi.dispatch(resetCredentialIssuance());
    navigator.navigateWithReset('MAIN_TAB_NAV');
    IOToast.success(t('buttons.done', { ns: 'common' }));
  } else {
    return;
  }
};

export const addCredentialListeners = (
  startAppListening: AppStartListening
) => {
  startAppListening({
    actionCreator: setCredentialIssuancePreAuthRequest,
    effect: raceEffect(obtainCredentialListener, [
      listenerApi => listenerApi.take(isAnyOf(resetCredentialIssuance))
    ])
  });

  startAppListening({
    actionCreator: addCredentialWithIdentification,
    effect: takeLatestEffect(addCredentialWithAuthListener)
  });
};
