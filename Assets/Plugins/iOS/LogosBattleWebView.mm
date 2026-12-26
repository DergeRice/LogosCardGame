#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <AuthenticationServices/AuthenticationServices.h>
#import <GoogleSignIn/GoogleSignIn.h>
#import "UnityFramework-Swift.h"

extern UIViewController *UnityGetGLViewController(void);
static NSString *const BattleHost = @"logos-card-battle.netlify.app";

@interface LogosBattleWebView : UIViewController <WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding>
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,strong) ASAuthorizationController *apple;
@property(nonatomic,copy) NSString *requestId;
@property(nonatomic) BOOL closed;
@property(nonatomic,strong) LogosStoreKit *storeKit;
- (void)close;
@end

static LogosBattleWebView *battle;

@implementation LogosBattleWebView
- (void)viewDidLoad {
    [super viewDidLoad];
    self.view.backgroundColor = UIColor.systemBackgroundColor;
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.allowsInlineMediaPlayback = YES;
    [config.userContentController addScriptMessageHandler:self name:@"logosBattle"];
    NSString *bridge = @"(()=>{if(location.origin!=='https://logos-card-battle.netlify.app')return;"
        "const requests=new Map();let serial=0;"
        "window.__logosIosComplete=({id,error,...data})=>{const p=requests.get(id);if(!p)return;"
        "requests.delete(id);clearTimeout(p.timer);error?p.reject(new Error(error)):p.resolve(data);};"
        "window.LogosNative={platform:'ios',request(method,args={}){return new Promise((resolve,reject)=>{"
        "const id=String(++serial);const timer=setTimeout(()=>{requests.delete(id);reject(new Error('요청 시간이 만료됐어요.'));},300000);"
        "requests.set(id,{resolve,reject,timer});window.webkit.messageHandlers.logosBattle.postMessage({id,method,args});});}};})();";
    [config.userContentController addUserScript:[[WKUserScript alloc] initWithSource:bridge injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    self.web = [[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
    self.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
    self.web.scrollView.showsVerticalScrollIndicator = NO;
    self.web.scrollView.showsHorizontalScrollIndicator = NO;
    self.web.scrollView.bounces = NO;
    self.web.navigationDelegate = self;
    self.web.UIDelegate = self;
    self.web.translatesAutoresizingMaskIntoConstraints = NO;
    UIButton *back = [UIButton buttonWithType:UIButtonTypeSystem];
    [back setTitle:@"닫기" forState:UIControlStateNormal];
    [back addTarget:self action:@selector(close) forControlEvents:UIControlEventTouchUpInside];
    back.translatesAutoresizingMaskIntoConstraints = NO;
    [self.view addSubview:back];
    [self.view addSubview:self.web];
    UILayoutGuide *safe = self.view.safeAreaLayoutGuide;
    [NSLayoutConstraint activateConstraints:@[
        [back.topAnchor constraintEqualToAnchor:safe.topAnchor],
        [back.leadingAnchor constraintEqualToAnchor:safe.leadingAnchor constant:12],
        [back.heightAnchor constraintEqualToConstant:44],
        [self.web.topAnchor constraintEqualToAnchor:back.bottomAnchor],
        [self.web.leadingAnchor constraintEqualToAnchor:safe.leadingAnchor],
        [self.web.trailingAnchor constraintEqualToAnchor:safe.trailingAnchor],
        [self.web.bottomAnchor constraintEqualToAnchor:safe.bottomAnchor]
    ]];
    [self.web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:[@"https://" stringByAppendingString:BattleHost]]]];
}
- (void)close {
    self.closed = YES;
    [self.web.configuration.userContentController removeScriptMessageHandlerForName:@"logosBattle"];
    [self.web stopLoading];
    [self dismissViewControllerAnimated:YES completion:nil];
}
- (void)reply:(NSString *)idValue token:(NSString *)token error:(NSString *)error {
    [self reply:idValue data:@{@"credential":token ?: @"", @"error":error ?: @""}];
}
- (void)reply:(NSString *)idValue data:(NSDictionary *)payload {
    if (self.closed || !idValue) return;
    NSMutableDictionary *message = [payload mutableCopy];
    message[@"id"] = idValue;
    NSData *data = [NSJSONSerialization dataWithJSONObject:message options:0 error:nil];
    NSString *json = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    [self.web evaluateJavaScript:[NSString stringWithFormat:@"window.__logosIosComplete(%@)",json] completionHandler:nil];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    WKSecurityOrigin *origin = message.frameInfo.securityOrigin;
    if (!message.frameInfo.isMainFrame || ![origin.host isEqualToString:BattleHost] || ![origin.protocol isEqualToString:@"https"] || (origin.port != 0 && origin.port != 443)) return;
    if (![message.body isKindOfClass:NSDictionary.class]) return;
    NSDictionary *body = message.body;
    NSString *idValue = body[@"id"], *method = body[@"method"];
    NSDictionary *args = body[@"args"];
    if (![idValue isKindOfClass:NSString.class] || idValue.length > 32 || ![method isKindOfClass:NSString.class] || ![args isKindOfClass:NSDictionary.class]) return;
    if ([method hasPrefix:@"storeKit"]) {
        if (!self.storeKit) self.storeKit = [LogosStoreKit new];
        __weak LogosBattleWebView *owner = self;
        [self.storeKit handle:method args:args reply:^(NSDictionary *result) { [owner reply:idValue data:result]; }];
        return;
    }
    if (self.requestId) { [self reply:idValue token:nil error:@"로그인이 이미 진행 중이에요."]; return; }
    NSString *nonce = args[@"nonce"];
    if (![nonce isKindOfClass:NSString.class] || nonce.length != 64) { [self reply:idValue token:nil error:@"로그인 요청을 다시 시작해 주세요."]; return; }
    if ([method isEqualToString:@"appleSignIn"]) {
        self.requestId = idValue;
        ASAuthorizationAppleIDRequest *request = [[ASAuthorizationAppleIDProvider new] createRequest];
        request.requestedScopes = @[ASAuthorizationScopeFullName, ASAuthorizationScopeEmail];
        request.nonce = nonce;
        self.apple = [[ASAuthorizationController alloc] initWithAuthorizationRequests:@[request]];
        self.apple.delegate = self;
        self.apple.presentationContextProvider = self;
        [self.apple performRequests];
        return;
    }
    if ([method isEqualToString:@"googleSignIn"]) {
        NSString *clientId = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"GIDClientID"];
        NSString *serverId = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"GIDServerClientID"];
        if (![clientId isEqual:args[@"iosClientId"]] || ![serverId isEqual:args[@"clientId"]]) {
            [self reply:idValue token:nil error:@"Google 앱 설정이 서버와 일치하지 않아요."]; return;
        }
        self.requestId = idValue;
        GIDSignIn.sharedInstance.configuration = [[GIDConfiguration alloc] initWithClientID:clientId serverClientID:serverId];
        __weak LogosBattleWebView *weakSelf = self;
        [GIDSignIn.sharedInstance signInWithPresentingViewController:self hint:nil additionalScopes:nil nonce:nonce completion:^(GIDSignInResult *result, NSError *error) {
            LogosBattleWebView *owner = weakSelf;
            NSString *token = result.user.idToken.tokenString;
            [owner reply:idValue token:token error:token.length ? nil : @"Google 로그인이 취소되었거나 실패했어요."];
            owner.requestId = nil;
        }];
        return;
    }
    [self reply:idValue token:nil error:@"이 앱에서 지원하지 않는 요청이에요."];
}
- (ASPresentationAnchor)presentationAnchorForAuthorizationController:(ASAuthorizationController *)controller { return self.view.window; }
- (void)authorizationController:(ASAuthorizationController *)controller didCompleteWithAuthorization:(ASAuthorization *)authorization {
    ASAuthorizationAppleIDCredential *credential = (ASAuthorizationAppleIDCredential *)authorization.credential;
    NSData *data = [credential isKindOfClass:ASAuthorizationAppleIDCredential.class] ? credential.identityToken : nil;
    NSString *token = data ? [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] : nil;
    [self reply:self.requestId token:token error:token.length ? nil : @"Apple 인증 토큰을 받지 못했어요."];
    self.requestId = nil;
    self.apple = nil;
}
- (void)authorizationController:(ASAuthorizationController *)controller didCompleteWithError:(NSError *)error {
    [self reply:self.requestId token:nil error:@"Apple 로그인이 취소되었거나 실패했어요."];
    self.requestId = nil;
    self.apple = nil;
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decision {
    NSURL *url = action.request.URL;
    if (!action.targetFrame.isMainFrame && action.targetFrame) { decision(WKNavigationActionPolicyAllow); return; }
    if ([url.scheme isEqualToString:@"https"] && [url.host isEqualToString:BattleHost]) {
        decision(WKNavigationActionPolicyAllow);
        return;
    }
    if (action.navigationType == WKNavigationTypeLinkActivated && [url.scheme isEqualToString:@"https"])
        [UIApplication.sharedApplication openURL:url options:@{} completionHandler:nil];
    decision(WKNavigationActionPolicyCancel);
}
- (WKWebView *)webView:(WKWebView *)web createWebViewWithConfiguration:(WKWebViewConfiguration *)config forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features {
    NSURL *url = action.request.URL;
    if ([url.scheme isEqualToString:@"https"]) {
        if ([url.host isEqualToString:BattleHost]) [web loadRequest:action.request];
        else [UIApplication.sharedApplication openURL:url options:@{} completionHandler:nil];
    }
    return nil;
}
@end

extern "C" void LogosBattleOpen() {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (battle && !battle.closed) return;
        battle = [LogosBattleWebView new];
        battle.modalPresentationStyle = UIModalPresentationFullScreen;
        [UnityGetGLViewController() presentViewController:battle animated:NO completion:nil];
    });
}
extern "C" bool LogosBattleClosed() { return battle && battle.closed; }
extern "C" void LogosBattleClose() {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (battle && !battle.closed) [battle close];
        battle = nil;
    });
}
