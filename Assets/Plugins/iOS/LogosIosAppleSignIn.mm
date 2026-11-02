#import <AuthenticationServices/AuthenticationServices.h>
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

extern "C" void UnitySendMessage(const char *objectName, const char *methodName, const char *message);
extern "C" UIViewController *UnityGetGLViewController(void);

@interface LogosAppleAuth : NSObject <ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding>
@property (nonatomic, copy) NSString *receiver;
@property (nonatomic, copy) NSString *requestId;
@property (nonatomic, strong) ASAuthorizationController *controller;
@end

static LogosAppleAuth *logosAppleAuth;

@implementation LogosAppleAuth
- (ASPresentationAnchor)presentationAnchorForAuthorizationController:(ASAuthorizationController *)controller {
    return UnityGetGLViewController().view.window;
}
- (void)finish:(NSString *)credential error:(NSString *)error {
    NSDictionary *result = credential ? @{ @"id": self.requestId, @"success": @YES, @"credential": credential } :
        @{ @"id": self.requestId, @"success": @NO, @"error": error ?: @"Apple 로그인이 취소됐어요." };
    NSData *data = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    NSString *json = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    UnitySendMessage(self.receiver.UTF8String, "OnAppleSignInResult", json.UTF8String);
    logosAppleAuth = nil;
}
- (void)authorizationController:(ASAuthorizationController *)controller didCompleteWithAuthorization:(ASAuthorization *)authorization {
    ASAuthorizationAppleIDCredential *apple = authorization.credential;
    NSString *token = [[NSString alloc] initWithData:apple.identityToken encoding:NSUTF8StringEncoding];
    [self finish:token error:nil];
}
- (void)authorizationController:(ASAuthorizationController *)controller didCompleteWithError:(NSError *)error {
    [self finish:nil error:@"Apple 로그인이 취소되었거나 실패했어요."];
}
@end

extern "C" void LogosIosAppleSignIn(const char *nonce, const char *requestId, const char *receiver) {
    if (!nonce || !requestId || !receiver) return;
    NSString *challenge = [NSString stringWithUTF8String:nonce];
    NSString *request = [NSString stringWithUTF8String:requestId];
    NSString *target = [NSString stringWithUTF8String:receiver];
    dispatch_async(dispatch_get_main_queue(), ^{
        if (logosAppleAuth) return;
        logosAppleAuth = [LogosAppleAuth new];
        logosAppleAuth.receiver = target;
        logosAppleAuth.requestId = request;
        ASAuthorizationAppleIDRequest *apple = [[ASAuthorizationAppleIDProvider new] createRequest];
        apple.requestedScopes = @[ ASAuthorizationScopeFullName, ASAuthorizationScopeEmail ];
        apple.nonce = challenge;
        ASAuthorizationController *controller = [[ASAuthorizationController alloc] initWithAuthorizationRequests:@[apple]];
        logosAppleAuth.controller = controller;
        controller.delegate = logosAppleAuth;
        controller.presentationContextProvider = logosAppleAuth;
        [controller performRequests];
    });
}
