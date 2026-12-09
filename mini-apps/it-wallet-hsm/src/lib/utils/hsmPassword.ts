import * as Crypto from 'expo-crypto';

/**
 * Minimum length of the HSM password, which is the PIN protecting the PID key on the Remote WSCD.
 * It must match the NSSAM PIN policy, otherwise the key enrollment fails with `WEAK_PIN`.
 */
export const HSM_PASSWORD_MIN_LENGTH = 6;

// Characters which are easily confused (e.g. I, l, O, 0, 1) are excluded to ease copying the password by hand
const CHARSETS = {
  digit: '23456789',
  lowercase: 'abcdefghijkmnpqrstuvwxyz',
  special: '-_.!?#@',
  uppercase: 'ABCDEFGHJKLMNPQRSTUVWXYZ'
} as const;

export type HsmPasswordRequirement =
  | 'digit'
  | 'length'
  | 'lowercase'
  | 'special'
  | 'uppercase';

const REQUIREMENT_CHECKS: Record<
  HsmPasswordRequirement,
  (hsmPassword: string) => boolean
> = {
  digit: p => /[0-9]/.test(p),
  length: p => p.length >= HSM_PASSWORD_MIN_LENGTH,
  lowercase: p => /[a-z]/.test(p),
  special: p => /[^A-Za-z0-9\s]/.test(p),
  uppercase: p => /[A-Z]/.test(p)
};

// Order in which the requirements are shown to the user
export const HSM_PASSWORD_REQUIREMENTS: readonly HsmPasswordRequirement[] = [
  'length',
  'uppercase',
  'lowercase',
  'digit',
  'special'
];

/**
 * Checks which requirements of the NSSAM PIN policy (minimum length and character classes) a password satisfies.
 */
export const getHsmPasswordRequirements = (
  hsmPassword: string
): Record<HsmPasswordRequirement, boolean> => ({
  digit: REQUIREMENT_CHECKS.digit(hsmPassword),
  length: REQUIREMENT_CHECKS.length(hsmPassword),
  lowercase: REQUIREMENT_CHECKS.lowercase(hsmPassword),
  special: REQUIREMENT_CHECKS.special(hsmPassword),
  uppercase: REQUIREMENT_CHECKS.uppercase(hsmPassword)
});

/**
 * Checks whether a password satisfies the NSSAM PIN policy: minimum length and all the character classes.
 */
export const isValidHsmPassword = (hsmPassword: string) =>
  Object.values(getHsmPasswordRequirements(hsmPassword)).every(Boolean);

/**
 * Returns a uniformly distributed random integer in [0, max) using a CSPRNG, avoiding the modulo bias.
 */
const randomInt = (max: number): number => {
  const limit = 256 - (256 % max);
  while (true) {
    const [byte] = Crypto.getRandomBytes(1);
    if (byte !== undefined && byte < limit) {
      return byte % max;
    }
  }
};

const pick = (charset: string) => charset.charAt(randomInt(charset.length));

/**
 * Generates a random password which satisfies the NSSAM PIN policy.
 */
export const generateHsmPassword = (): string => {
  const required = Object.values(CHARSETS).map(pick);
  const all = Object.values(CHARSETS).join('');
  const chars = [
    ...required,
    ...Array.from({ length: HSM_PASSWORD_MIN_LENGTH - required.length }, () =>
      pick(all)
    )
  ];
  // Fisher-Yates shuffle, so the required characters are not in a predictable position
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j] as string, chars[i] as string];
  }
  return chars.join('');
};
