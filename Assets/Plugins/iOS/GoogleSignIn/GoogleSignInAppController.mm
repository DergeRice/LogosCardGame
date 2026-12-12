/**
 * Copyright 2017 Google Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
#import "GoogleSignInAppController.h"
#import <GoogleSignIn/GoogleSignIn.h>
#import <objc/runtime.h>

static BOOL LogosUnhandledURL(id self, SEL cmd, UIApplication *app, NSURL *url, NSDictionary *options) {
    return NO;
}

@implementation UnityAppController (LogosGoogleSignIn)
+ (void)load {
    SEL original = @selector(application:openURL:options:);
    SEL callback = @selector(logosApplication:openURL:options:);
    Method handler = class_getInstanceMethod(self, callback);
    if (class_addMethod(self, original, method_getImplementation(handler), method_getTypeEncoding(handler))) {
        class_replaceMethod(self, callback, (IMP)LogosUnhandledURL, method_getTypeEncoding(handler));
    } else {
        method_exchangeImplementations(class_getInstanceMethod(self, original), handler);
    }
}
- (BOOL)logosApplication:(UIApplication *)app openURL:(NSURL *)url options:(NSDictionary *)options {
    if ([GIDSignIn.sharedInstance handleURL:url]) return YES;
    return [self logosApplication:app openURL:url options:options];
}
@end
