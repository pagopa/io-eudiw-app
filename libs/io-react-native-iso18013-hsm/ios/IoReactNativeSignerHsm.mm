#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(IoReactNativeSignerHsm, NSObject)

RCT_EXTERN_METHOD(signWithKeyTag: (NSString *)data
                  withKeyTag: (NSString *)keyTag
                  withResolver: (RCTPromiseResolveBlock)resolve
                  withRejecter: (RCTPromiseRejectBlock)reject)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

@end
