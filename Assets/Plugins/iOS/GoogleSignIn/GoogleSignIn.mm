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
#import "GoogleSignIn.h"
#import <GoogleSignIn/GoogleSignIn.h>
#import <UIKit/UIKit.h>
#include <cstring>
#include <string>

extern UIViewController *UnityGetGLViewController(void);

struct SignInResult {
    __strong GIDGoogleUser *user = nil;
    __strong NSString *authCode = nil;
    int status = 0;
    bool pending = true;
};

static SignInResult *active;
static NSString *serverClientId;
static NSString *loginHint;
static NSArray<NSString *> *scopes;
static NSString *lastAuthCode;

static void Finish(SignInResult *result, GIDGoogleUser *user, NSString *code, NSError *error) {
    if (active != result) return;
    result->user = user;
    result->authCode = code;
    lastAuthCode = code;
    result->status = user && !error ? -1 : error.code == kGIDSignInErrorCodeCanceled ? 2 : 9;
    result->pending = false;
    active = nullptr;
}

static size_t Copy(NSString *value, char *buffer, size_t capacity) {
    const char *bytes = value.UTF8String;
    if (!bytes) return 0;
    const size_t length = std::strlen(bytes) + 1;
    if (buffer && capacity >= length) std::memcpy(buffer, bytes, length);
    return length;
}

extern "C" {
void *GoogleSignIn_Create(void *data) { return nullptr; }
void GoogleSignIn_EnableDebugLogging(void *unused, bool flag) {}
bool GoogleSignIn_Configure(void *unused, bool gameSignIn, const char *webClient, bool requestAuthCode,
                           bool refresh, bool email, bool token, bool hidePopups,
                           const char **additionalScopes, int count, const char *account) {
    serverClientId = webClient ? @(webClient) : nil;
    loginHint = account ? @(account) : nil;
    NSMutableArray<NSString *> *requested = [NSMutableArray new];
    for (int i = 0; i < count; i++) [requested addObject:@(additionalScopes[i])];
    scopes = requested;
    return !gameSignIn;
}
static SignInResult *SignIn(bool silent) {
    SignInResult *result = new SignInResult;
    if (active) { result->pending = false; result->status = 6; return result; }
    active = result;
    dispatch_async(dispatch_get_main_queue(), ^{
        if (active != result) return;
        NSString *client = [NSBundle.mainBundle objectForInfoDictionaryKey:@"GIDClientID"];
        if (!client.length) { Finish(result, nil, nil, nil); result->status = 6; return; }
        GIDSignIn *signIn = GIDSignIn.sharedInstance;
        signIn.configuration = [[GIDConfiguration alloc] initWithClientID:client serverClientID:serverClientId];
        if (silent) {
            [signIn restorePreviousSignInWithCompletion:^(GIDGoogleUser *user, NSError *error) {
                Finish(result, user, nil, error);
            }];
        } else {
            [signIn signInWithPresentingViewController:UnityGetGLViewController() hint:loginHint additionalScopes:scopes completion:^(GIDSignInResult *response, NSError *error) {
                Finish(result, response.user, response.serverAuthCode, error);
            }];
        }
    });
    return result;
}
void *GoogleSignIn_SignIn() { return SignIn(false); }
void *GoogleSignIn_SignInSilently() { return SignIn(true); }
void GoogleSignIn_Signout() { [GIDSignIn.sharedInstance signOut]; }
void GoogleSignIn_Disconnect() { [GIDSignIn.sharedInstance disconnectWithCompletion:nil]; }
bool GoogleSignIn_Pending(SignInResult *result) { return result && result->pending; }
int GoogleSignIn_Status(SignInResult *result) { return result ? result->status : 6; }
void *GoogleSignIn_Result(SignInResult *result) { return result ? (__bridge void *)result->user : nullptr; }
void GoogleSignIn_DisposeFuture(SignInResult *result) { if (active == result) active = nullptr; delete result; }
size_t GoogleSignIn_GetServerAuthCode(GIDGoogleUser *user, char *buf, size_t len) { return Copy(lastAuthCode, buf, len); }
size_t GoogleSignIn_GetDisplayName(GIDGoogleUser *user, char *buf, size_t len) { return Copy(user.profile.name, buf, len); }
size_t GoogleSignIn_GetEmail(GIDGoogleUser *user, char *buf, size_t len) { return Copy(user.profile.email, buf, len); }
size_t GoogleSignIn_GetFamilyName(GIDGoogleUser *user, char *buf, size_t len) { return Copy(user.profile.familyName, buf, len); }
size_t GoogleSignIn_GetGivenName(GIDGoogleUser *user, char *buf, size_t len) { return Copy(user.profile.givenName, buf, len); }
size_t GoogleSignIn_GetIdToken(GIDGoogleUser *user, char *buf, size_t len) { return Copy(user.idToken.tokenString, buf, len); }
size_t GoogleSignIn_GetImageUrl(GIDGoogleUser *user, char *buf, size_t len) { return Copy([user.profile imageURLWithDimension:128].absoluteString, buf, len); }
size_t GoogleSignIn_GetUserId(GIDGoogleUser *user, char *buf, size_t len) { return Copy(user.userID, buf, len); }
}
