#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

extern "C" UIViewController *UnityGetGLViewController(void);
extern "C" void UnitySendMessage(const char *objectName, const char *methodName, const char *message);

static WKWebView *logosView;
static NSString *logosReceiver;
static NSString *const logosHost = @"logos-card-battle.netlify.app";

static BOOL LogosAllowedURL(NSURL *url) {
    return [url.scheme.lowercaseString isEqualToString:@"https"] &&
           [url.host.lowercaseString isEqualToString:logosHost] &&
           (!url.port || url.port.integerValue == 443);
}

@interface LogosIosWebDelegate : NSObject <WKNavigationDelegate, WKScriptMessageHandler>
@end

@implementation LogosIosWebDelegate
- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action
 decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    NSURL *url = action.request.URL;
    BOOL embeddedVideo = action.targetFrame && !action.targetFrame.isMainFrame &&
        [url.scheme.lowercaseString isEqualToString:@"https"] &&
        [url.host.lowercaseString isEqualToString:@"www.youtube-nocookie.com"] &&
        [url.path hasPrefix:@"/embed/"];
    decisionHandler((LogosAllowedURL(url) || embeddedVideo) ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    if (LogosAllowedURL(webView.URL) && logosReceiver)
        UnitySendMessage(logosReceiver.UTF8String, "OnWebReady", "");
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    WKSecurityOrigin *origin = message.frameInfo.securityOrigin;
    if (![message.name isEqualToString:@"logosNative"] || !message.frameInfo.isMainFrame ||
        ![origin.protocol isEqualToString:@"https"] || ![origin.host isEqualToString:logosHost] ||
        !LogosAllowedURL(logosView.URL) || ![message.body isKindOfClass:NSString.class] ||
        [(NSString *)message.body length] > 32768 || !logosReceiver) return;
    UnitySendMessage(logosReceiver.UTF8String, "OnNativeRequest", [(NSString *)message.body UTF8String]);
}
@end

static LogosIosWebDelegate *logosDelegate;

extern "C" void LogosIosWebCreate(const char *urlString, const char *receiver) {
    NSString *url = urlString ? [NSString stringWithUTF8String:urlString] : @"";
    NSURL *address = [NSURL URLWithString:url];
    // IL2CPP releases the marshalled UTF-8 buffer as soon as this call returns.
    // Capture the NSString, never the C pointer, in the queued main-thread block.
    NSString *target = receiver ? [NSString stringWithUTF8String:receiver] : nil;
    if (!LogosAllowedURL(address) || !target.length) return;
    dispatch_async(dispatch_get_main_queue(), ^{
        if (logosView) return;
        logosReceiver = target;
        logosDelegate = [LogosIosWebDelegate new];
        WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
        configuration.allowsInlineMediaPlayback = YES;
        [configuration.userContentController addScriptMessageHandler:logosDelegate name:@"logosNative"];
        UIViewController *host = UnityGetGLViewController();
        logosView = [[WKWebView alloc] initWithFrame:host.view.bounds configuration:configuration];
        logosView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
        logosView.navigationDelegate = logosDelegate;
        logosView.opaque = YES;
        logosView.backgroundColor = UIColor.whiteColor;
        logosView.scrollView.backgroundColor = UIColor.whiteColor;
        logosView.scrollView.showsVerticalScrollIndicator = NO;
        logosView.scrollView.showsHorizontalScrollIndicator = NO;
        logosView.scrollView.bounces = NO;
        logosView.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
        [host.view addSubview:logosView];
        [logosView loadRequest:[NSURLRequest requestWithURL:address]];
    });
}

extern "C" void LogosIosWebEvaluate(const char *script) {
    if (!script) return;
    NSString *source = [NSString stringWithUTF8String:script];
    dispatch_async(dispatch_get_main_queue(), ^{
        if (LogosAllowedURL(logosView.URL)) [logosView evaluateJavaScript:source completionHandler:nil];
    });
}

extern "C" void LogosIosWebBack(void) {
    dispatch_async(dispatch_get_main_queue(), ^{ if (logosView.canGoBack) [logosView goBack]; });
}

extern "C" void LogosIosWebDestroy(void) {
    dispatch_async(dispatch_get_main_queue(), ^{
        [logosView.configuration.userContentController removeScriptMessageHandlerForName:@"logosNative"];
        [logosView stopLoading];
        [logosView removeFromSuperview];
        logosView.navigationDelegate = nil;
        logosView = nil;
        logosDelegate = nil;
        logosReceiver = nil;
    });
}

// Keep the StoreKit request ID in the catalog reply, independent of any pending purchase.
extern "C" void LogosIosPlanCatalog(const char *, void (*)(const char *));
static void LogosPlanPricesReady(const char *json) {
    if (logosReceiver && json) UnitySendMessage(logosReceiver.UTF8String, "OnPlanCatalog", json);
}
extern "C" void LogosRequestPlanCatalog(const char *requestId) {
    LogosIosPlanCatalog(requestId, LogosPlanPricesReady);
}
