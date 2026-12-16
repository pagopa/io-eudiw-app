import { t } from 'i18next';

import { ItwCredentialStatus, ItwJwtCredentialStatus } from '../types';
import { CredentialType } from './itwMocksUtils';
import {
  CredentialFormat,
  ParsedDcql,
  StoredCredentialMetadata
} from './itwTypesUtils';

export type CredentialsKeys =
  | 'BONUS_PARI'
  | 'DISABILITY_CARD'
  | 'DRIVING_LICENSE'
  | 'PID';

/**
 * Map which, for each wallet available credential, stores its corresponding
 * credential type. It is used to distinguish a credential from the other for
 * rendering and localization purposes.
 */
export const wellKnownCredential = {
  BONUS_PARI: 'urn:pagopa:pari-bonus:1',
  DISABILITY_CARD: 'urn:eu.europa.ec.eudi:edc:1',
  DRIVING_LICENSE: 'org.iso.18013.5.1.mDL',
  PID: 'urn:eudi:pid:it:1'
} as const satisfies Record<CredentialsKeys, string>;

/**
 * Type derived from the {@link wellKnownCredential} object
 * representing the supported credential types
 */
export type WellKnownCredentialTypes =
  (typeof wellKnownCredential)[keyof typeof wellKnownCredential];

/**
 * Map which, for each wallet available credential, stores its corresponding ID
 * int the Entity Configuration. Used to start issuance flows.
 */
export const wellKnownCredentialConfigurationIDs: Record<
  CredentialsKeys,
  string
> = {
  BONUS_PARI: 'dc_sd_jwt_PariBonus',
  DISABILITY_CARD: 'dc_sd_jwt_EuropeanDisabilityCard',
  DRIVING_LICENSE: 'org.iso.18013.5.1.mDL',
  PID: 'dc_sd_jwt_PersonIdentificationData'
};

/**
 * Map that stores for a subset of the various credentials supported their
 * corresponding namespace for {@link ParsedCredential} extraction
 */
export const wellKnownCredentialNamespaces: Partial<
  Record<CredentialsKeys, string>
> = {
  DRIVING_LICENSE: 'org.iso.18013.5.1'
};

/**
 * Map from VCT values to credential configuration IDs.
 * Used to resolve which credential to issue when a DCQL query
 * reports a missing credential by its VCT.
 */
const vctToConfigId: Record<string, string> = Object.fromEntries(
  (Object.keys(wellKnownCredential) as CredentialsKeys[]).map(key => [
    wellKnownCredential[key],
    wellKnownCredentialConfigurationIDs[key]
  ])
);

/**
 * Reverse map from credential configuration ID to its corresponding credential
 * type (VCT / scope). Used to check whether a credential advertised by an offer
 * has already been obtained.
 */
const configIdToCredentialType: Record<string, string> = Object.fromEntries(
  (Object.keys(wellKnownCredential) as CredentialsKeys[]).map(key => [
    wellKnownCredentialConfigurationIDs[key],
    wellKnownCredential[key]
  ])
);

/**
 * Given a credential configuration ID (as advertised in a credential offer),
 * returns the corresponding credential type, or undefined when the configuration
 * ID does not match any of the well known credentials.
 */
export const getCredentialTypeByConfigId = (
  configId: string
): string | undefined => configIdToCredentialType[configId];

/**
 * Given a list of VCT values, returns the first matching credential configuration ID.
 * Returns undefined if no match is found.
 */
export const getConfigIdByVct = (vctValues: string[]): string | undefined => {
  for (const vct of vctValues) {
    const configId = vctToConfigId[vct];
    if (configId) {
      return configId;
    }
  }
  return undefined;
};

export const getCredentialNameByType = (type?: string): string => {
  switch (type) {
    case wellKnownCredential.BONUS_PARI:
      return t(['credentials.names.bonusPari'], { ns: 'hsm' });
    case wellKnownCredential.DISABILITY_CARD:
      return t(['credentials.names.disabilityCard'], { ns: 'hsm' });
    case wellKnownCredential.DRIVING_LICENSE:
      return t(['credentials.names.mdl'], { ns: 'hsm' });
    case wellKnownCredential.PID:
      return t(['credentials.names.pid'], { ns: 'hsm' });
    default:
      return t(['credentials.names.unknown'], { ns: 'hsm' });
  }
};

const EXCLUDED_CREDENTIAL_STATUSES: readonly ItwCredentialStatus[] = [
  'expired',
  'expiring',
  'invalid',
  'unknown'
];

/**
 * Determines which credential status should be displayed in the UI
 * based on the current pid status and offline conditions.
 *
 * Logic summary:
 * - Excluded statuses ("expired", "expiring", "invalid", "unknown") are never overridden.
 * - Online:
 *   - Show actual credential status if pid is valid.
 *   - Otherwise, show "valid".
 *
 * @param credentialStatus The actual credential status
 * @param pidStatus The current pid status
 * @param isOffline Whether the app is operating offline
 * @returns {ItwCredentialStatus}The display status for the credential
 */
export const getItwDisplayCredentialStatus = (
  credentialStatus: ItwCredentialStatus,
  pidStatus: ItwJwtCredentialStatus | undefined
): ItwCredentialStatus => {
  // Excluded statuses are never overridden
  if (EXCLUDED_CREDENTIAL_STATUSES.includes(credentialStatus)) {
    return credentialStatus;
  }

  const isPidValid = pidStatus === 'valid';

  // Invalid pid → treat as "valid"
  if (!isPidValid) {
    return 'valid';
  }

  // Default: pid valid and online → keep real status
  return credentialStatus;
};

/**
 * Returns the credential type requested by a presentation detail: the VCT of an SD-JWT or the doctype of an mdoc.
 */
export const getPresentationDetailType = (
  detail: Pick<ParsedDcql[number], 'format'> &
    ({ doctype: string } | { vct: string })
) => ('vct' in detail ? detail.vct : detail.doctype);

/**
 * Finds the stored credential matching a presentation detail.
 * SD-JWT credentials are stored by VCT, while mdoc credentials are stored by the scope of their issuer configuration.
 */
export const findStoredCredentialForPresentation = (
  detail: ParsedDcql[number],
  credentials: StoredCredentialMetadata[]
) =>
  detail.format === 'mso_mdoc'
    ? credentials.find(
        c =>
          c.format === CredentialFormat.MDOC &&
          Object.values(c.issuerConf.credential_configurations_supported).some(
            config =>
              config.format === 'mso_mdoc' &&
              config.doctype === detail.doctype &&
              config.scope === c.credentialType
          )
      )
    : credentials.find(c => c.credentialType === detail.vct);

/**
 * Maps a vct name to the corresponding credential type, used in UI contexts
 * Note: although this list is unlikely to change, you should ensure to have
 * a fallback when dealing with this list to prevent unwanted behaviours
 */
const credentialTypesByVct: Record<string, CredentialType> = {
  europeandisabilitycard: CredentialType.EUROPEAN_DISABILITY_CARD,
  mdl: CredentialType.DRIVING_LICENSE,
  personidentificationdata: CredentialType.PID
};

/**
 * Utility function which returns the credentila type associated to the provided vct
 * @param vct credential vct
 * @returns credential type as string, undefine if not found
 */
export const getCredentialTypeByVct = (vct: string): string | undefined => {
  // Extracts the name from the vct. For example:
  // From "https://pre.ta.wallet.ipzs.it/vct/v1.0.0/personidentificationdata"
  // Gets "/vct/v1.0.0/personidentificationdata"
  const match = vct.match(/\/vct(.*)\/([^/]+)$/);
  // Extracts "personidentificationdata"
  const name = match ? match[2] : null;
  // Tries to match the extracted value to a credential type
  return name ? credentialTypesByVct[name] : undefined;
};

export const wellKnownCredentialToCredentialType: Partial<
  Record<string, CredentialType>
> = {
  [wellKnownCredential.BONUS_PARI]: CredentialType.BONUS_PARI,
  [wellKnownCredential.DISABILITY_CARD]:
    CredentialType.EUROPEAN_DISABILITY_CARD,
  [wellKnownCredential.DRIVING_LICENSE]: CredentialType.DRIVING_LICENSE,
  [wellKnownCredential.PID]: CredentialType.PID
} satisfies Partial<Record<WellKnownCredentialTypes, CredentialType>>;
