import { NativeModules, Platform } from 'react-native';

const LINKING_ERROR =
  `The package '@io-app-it-wallet/io-react-native-iso18013-hsm' (IoReactNativeSignerHsm) doesn't seem to be linked. Make sure: \n\n` +
  Platform.select({ default: '', ios: "- You have run 'pod install'\n" }) +
  '- You rebuilt the app after installing the package\n' +
  '- You are not using Expo Go\n';

export const IoReactNativeSignerHsm = NativeModules.IoReactNativeSignerHsm
  ? NativeModules.IoReactNativeSignerHsm
  : new Proxy(
      {},
      {
        get() {
          throw new Error(LINKING_ERROR);
        }
      }
    );
