import { CREDENTIAL_OFFER_GRANTS } from '@pagopa/io-react-native-wallet';

import type { ResolvedCredentialOffer } from '../types';

export const PRE_AUTHORIZED_CODE_GRANT =
  CREDENTIAL_OFFER_GRANTS.PREAUTHORIZED_CODE;

/** Pre-authorized code takes precedence when both grants are offered. */
export const isPreAuthorizedCredentialOffer = (
  offer: ResolvedCredentialOffer | undefined
): boolean =>
  !!offer?.grants &&
  PRE_AUTHORIZED_CODE_GRANT in offer.grants &&
  offer.grants[PRE_AUTHORIZED_CODE_GRANT] !== undefined;
