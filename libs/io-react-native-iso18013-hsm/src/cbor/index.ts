import { NativeModules, Platform } from 'react-native';

const LINKING_ERROR =
  `The package '@io-app-it-wallet/io-react-native-iso18013-hsm' (IoReactNativeCborHsm) doesn't seem to be linked. Make sure: \n\n` +
  Platform.select({ default: '', ios: "- You have run 'pod install'\n" }) +
  '- You rebuilt the app after installing the package\n' +
  '- You are not using Expo Go\n';

export const IoReactNativeCborHsm = NativeModules.IoReactNativeCborHsm
  ? NativeModules.IoReactNativeCborHsm
  : new Proxy(
      {},
      {
        get() {
          throw new Error(LINKING_ERROR);
        }
      }
    );
