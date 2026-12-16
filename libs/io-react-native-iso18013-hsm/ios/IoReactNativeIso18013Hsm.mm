#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

@interface RCT_EXTERN_MODULE(IoReactNativeIso18013Hsm, RCTEventEmitter)

RCT_EXTERN_METHOD(startEngagement:(NSArray *)certificates
                  withEngagementModes:(NSArray *)engagementModes
                  withRetrievalMethods:(NSArray *)retrievalMethods
                  withResolver:(RCTPromiseResolveBlock)resolve
                  withRejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(close:(RCTPromiseResolveBlock)resolve
                  withRejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(prepareResponse:(NSArray *)documents
                  withAcceptedFields:(NSDictionary *)acceptedFields
                  withResolver:(RCTPromiseResolveBlock)resolve
                  withRejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(generateResponse:(NSArray *)documents
                  withAcceptedFields:(NSDictionary *)acceptedFields
                  withSignatures:(NSDictionary *)signatures
                  withResolver:(RCTPromiseResolveBlock)resolve
                  withRejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(sendResponse:(NSString *)response
                  withResolver:(RCTPromiseResolveBlock)resolve
                  withRejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(sendErrorResponse:(NSInteger *)code
                  withResolver:(RCTPromiseResolveBlock)resolve
                  withRejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(prepareOID4VPDeviceResponse: (NSString *)clientId
                  withResponseUri: (NSString *)responseUri
                  withAuthorizationRequestNonce: (NSString *)authorizationRequestNonce
                  withJwkThumbprint: (NSString * _Nullable)jwkThumbprint
                  withDocuments: (NSArray *)documents
                  withAcceptedFields: (NSDictionary *)acceptedFields
                  withResolver: (RCTPromiseResolveBlock)resolve
                  withRejecter: (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(generateOID4VPDeviceResponse: (NSArray *)documents
                  withAcceptedFields: (NSDictionary *)acceptedFields
                  withSignatures: (NSDictionary *)signatures
                  withResolver: (RCTPromiseResolveBlock)resolve
                  withRejecter: (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(setHceModalMessage:  (NSString)message)

+ (BOOL)requiresMainQueueSetup
{
  return YES;
}

@end
