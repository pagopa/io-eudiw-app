import {
  generateHsmPassword,
  getHsmPasswordRequirements,
  isValidHsmPassword
} from '../hsmPassword';

jest.mock('expo-crypto', () => ({
  getRandomBytes: (length: number) =>
    new Uint8Array(
      jest.requireActual<typeof import('crypto')>('crypto').randomBytes(length)
    )
}));

describe('isValidHsmPassword', () => {
  it.each(['Parola-1234', 'It-w2892', 'aB3$cd'])('accepts %s', hsmPassword => {
    expect(isValidHsmPassword(hsmPassword)).toBe(true);
  });

  it.each([
    ['too short', 'aB3$c'],
    ['without uppercase letters', 'parola-1234'],
    ['without lowercase letters', 'PAROLA-1234'],
    ['without digits', 'Parola-abcd'],
    ['without special characters', 'Parola1234'],
    ['with whitespace as the only special character', 'Parola 1234']
  ])('rejects a hsmPassword %s', (_, hsmPassword) => {
    expect(isValidHsmPassword(hsmPassword)).toBe(false);
  });
});

describe('getHsmPasswordRequirements', () => {
  it('reports each satisfied requirement', () => {
    expect(getHsmPasswordRequirements('Parola-')).toEqual({
      digit: false,
      length: true,
      lowercase: true,
      special: true,
      uppercase: true
    });
  });
});

describe('generateHsmPassword', () => {
  it('always generates a valid hsmPassword', () => {
    const hsmPasswords = Array.from({ length: 500 }, generateHsmPassword);
    hsmPasswords.forEach(hsmPassword => {
      expect(isValidHsmPassword(hsmPassword)).toBe(true);
    });
    expect(new Set(hsmPasswords).size).toBeGreaterThan(490);
  });
});
