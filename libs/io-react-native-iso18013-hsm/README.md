# @io-app-it-wallet/io-react-native-iso18013-hsm

> [!NOTE]
> Local fork of [`@pagopa/io-react-native-iso18013`](https://github.com/pagopa/io-react-native-iso18013) `1.0.0-pre`, used by the IT-Wallet HSM mini-app,
> whose signing is delegated to an external signer such as the Remote WSCD.
> The native modules (`IoReactNativeIso18013Hsm`, `IoReactNativeCborHsm`, `IoReactNativeSignerHsm`), the iOS pod, the Android packages
> (`com.ioreactnativeiso18013hsm`, `it.pagopa.io.wallet.hsm.*`) and the Android resources are renamed, so this fork can be linked
> alongside the published library used by the other mini-apps. The native unit tests are run in the upstream repository.

This library provides a React Native module which allows proximity presentation according to the ISO 18013-5 standard, remote presentation according to the ISO 18013-7 standard, decoding of CBOR data and management of COSE verify and sign operations.

## Installation

```sh
npm install @io-app-it-wallet/io-react-native-iso18013-hsm
```

## Usage

This library includes three native modules for both iOS and Android:

- [IoReactNativeIso18013](src/iso18013/iso18013-5/proximity.ts) for ISO 18013-5 and ISO 18013-7 implementations;
- [IoReactNativeCbor](src/cbor/index.ts) for CBOR and COSE implementations;
- [IoReactNativeSigner](src/signer/native.ts) for the optional hardware-backed key signer.

On the javascript side, the library exposes the following modules:

- [ISO18013-5](src/iso18013/iso18013-5/README.md): Proximity presentation according to the ISO 18013-5 standard which is part of the `IoReactNativeIso18013` module;
- [ISO18013-7](src/iso18013/iso18013-7/README.md): Remote presentation according to the ISO 18013-7 standard which is part of the `IoReactNativeIso18013` module;
- [CBOR](src/cbor/cbor/README.md): Decoding of CBOR data into readable objects which is part of the `IoReactNativeCbor` module;
- [COSE](src/cbor/cose/README.md): Management of COSE verify and sign operations which is part of the `IoReactNativeCbor` module;
- [SIGNER](src/signer/README.md): Optional ES256 signer which uses a hardware-backed key, which is part of the `IoReactNativeSigner` module.

The library is agnostic towards the signing process: the `ISO18013_5`, `ISO18013_7` and `COSE` modules return the data to be signed and
build their output from the signatures provided by the caller, which can be computed by any signer (e.g. the `SIGNER` module or a remote HSM).

## Tests

### JavaScript

```sh
yarn test
```

### Android

```sh
cd example/android
./gradlew :pagopa_io-react-native-iso18013:testDebugUnitTest
```

Alternatively, run `./gradlew test` to run the unit tests of every project, including the example app.

### iOS

The iOS unit tests are located in [ios/Tests](ios/Tests) and cover the `IOWalletCBOR` and `IOWalletProximity` libraries. They are exposed as the `Tests` test spec of the podspec, which is enabled in the example app [Podfile](example/ios/Podfile) and generates the `IoReactNativeIso18013-Unit-Tests` scheme.

Install the pods first:

```sh
cd example/ios
pod install
```

Then run the tests from Xcode by opening `example/ios/IoReactNativeIso18013Example.xcworkspace`, selecting the `IoReactNativeIso18013-Unit-Tests` scheme and an iOS simulator, and pressing `⌘U`.

Alternatively, run them from the command line:

```sh
cd example/ios
xcodebuild test \
  -workspace IoReactNativeIso18013Example.xcworkspace \
  -scheme IoReactNativeIso18013-Unit-Tests \
  -destination 'platform=iOS Simulator,name=iPhone 16'
```

To run a single test, add `-only-testing:IoReactNativeIso18013-Unit-Tests/<TestClass>/<testMethod>`.

## Contributing

See the [contributing guide](CONTRIBUTING.md) to learn how to contribute to the repository and the development workflow.

## License

MIT

---

Made with [create-react-native-library](https://github.com/callstack/react-native-builder-bob)
