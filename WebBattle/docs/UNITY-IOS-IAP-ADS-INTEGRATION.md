# Logos Card Game: Unity iOS IAP, rewarded ads, WebView

Updated: 2026-11-03. This is an implementation and release checklist for the **original** Unity project. A code path is not considered released until App Store Connect configuration and an iPhone/TestFlight purchase and reward have been observed.

## 현재 상태 (한국어 요약)

- `lee sangjin` App Store Connect 계정에 로고스 iOS 앱(`6829671850`)과 다이아 소모품 4개를 생성했다. 각 상품의 한국어 이름·설명, 전 지역 판매, 한국 기준 가격(₩1,200/₩2,900/₩8,900/₩24,900)을 저장했다. 첫 IAP는 앱 버전과 함께 심사에 제출해야 한다.
- Unity 6000.4.5f1에서 iOS Xcode 프로젝트를 새로 만들고 CocoaPods 설치 후 iPhone용 **서명 없는 컴파일**에 성공했다. 이는 실행·결제·광고 검증이 아니다.
- 이번 세션에는 iPhone이 없다. 실기기에서 첫 화면, StoreKit 상품 조회/구매/복구, LevelPlay 광고 재생/S2S 지급, 프레임을 확인하지 못했다.
- Apple IAP API 키는 콘솔에 기존 키가 있으나 대응하는 `.p8` 파일이 이 Mac에 없다. 새 키 생성 또는 기존 키 파일이 필요하다. Cloudflare의 Apple 결제 비밀값 3개가 없어 iOS 결제 서버 연동을 활성화할 수 없다.
- LevelPlay의 iOS 앱/광고 단위가 아직 없다. 현재 Chrome 세션은 LevelPlay 사용자 API가 HTTP 401을 돌려 로그인 갱신이 필요하다. Android/큐티링고 키를 iOS에 재사용하지 않는다.
- Apple Distribution 서명 인증서와 배포 프로비저닝이 확인되지 않았고 Xcode의 Team 설정도 비어 있다. TestFlight 업로드 전 설정이 필요하다. 샌드박스 테스트 계정 1개는 콘솔에서 비활성화 상태로 보인다.

## Project and ownership

- Unity 6000.4.5f1; iOS deployment target 15.0 in `Assets/LogosNative/Editor/LogosNativeIosBuild.cs`.
- Unity IAP `com.unity.purchasing` 5.3.1, LevelPlay `com.unity.services.levelplay` 9.5.1. `LogosNative.asmdef` references both packages. Android and iOS plugin code uses platform compilation guards.
- The source project's old iOS Unity Ads adapter 4.3.52 required LevelPlay 8.4, while the build resolves `IronSourceSDK 9.6.0.0`. `Assets/LevelPlay/Editor/ISUnityAdsAdapterDependencies.xml` now pins `IronSourceUnityAdsAdapter 5.3.0.0`, which supports Unity Ads 4.16.4 and LevelPlay 9.x per the [official adapter changelog](https://github.com/ironsource-mobile/levelplay-ios-adapters/blob/master/Adapters/UnityAds/CHANGELOG.md). CocoaPods then installed successfully. Do not copy Android adapter versions into the iOS pod field.
- A second Xcode compile failure came from `Assets/Plugins/iOS/GoogleSignIn` (legacy API 1.0.4): `GIDSignInDelegate`, `GIDAuthentication.h`, and old delegate properties are absent in the current GoogleSignIn pod. Removing only the Objective-C files then produced unresolved `GoogleSignIn_*` symbols from the legacy C# wrapper. This Unity WebView scene does not use that plugin for iOS Google login. Its four iOS PluginImporter entries, unbounded `GoogleSignIn >= 4.0.2` pod requirement, and iOS C# wrapper compilation are disabled. The unrelated legacy `LearningGoogleLoginProvider` iOS branch is guarded behind `LOGOS_LEGACY_IOS_GOOGLE_SIGNIN`. If iOS Google login is added later, integrate a current SDK and bridge intentionally; do not re-enable this obsolete source.
- The Unity scene `Assets/01.Scene/6.WebBattleScreen.unity` hosts the remote `https://logos-card-battle.netlify.app` game through a native WKWebView on iOS. The website runs the game and account UI. Unity owns StoreKit and LevelPlay. The Cloudflare Durable Object owns currency and reward records.
- iOS Bundle ID: `com.baragames.logoscardgame`. The build script temporarily sets this identifier and restores project settings. Signing Team and provisioning must match the App Store Connect app; the previous personal team ID in project notes is **not** proof of App Store eligibility.
- `Assets/LogosNative/Resources/LogosNativeSettings.json` stores Android settings. The iOS build script injects `LOGOS_LEVELPLAY_IOS_APP_KEY`, `LOGOS_LEVELPLAY_IOS_REWARDED_ID`, and `LOGOS_IOS_COMMERCE_ENABLED=1` from the build environment. Empty iOS IDs disable LevelPlay; Android IDs are never substituted.

## Product catalog

All four items are consumable. The amount is decided by the server catalog, never by the client. Apple prices shown to buyers come from StoreKit's localized product metadata; the static Korean web price is only used outside the Unity iOS app.

| Internal name / Apple Product ID | Type | Server grant |
|---|---|---:|
| `diamonds_100` | Consumable | 100 diamonds |
| `diamonds_300` | Consumable | 300 diamonds |
| `diamonds_1000` | Consumable | 1,000 diamonds |
| `diamonds_3000` | Consumable | 3,000 diamonds |

## Purchase flow

1. The web shop waits for Unity capabilities and requests `products`; it displays each StoreKit localized price. The purchase button remains unavailable until the catalog is ready.
2. A single active purchase, with web request ID and SHA-256 account identifier, goes through `window.LogosNative.request('purchase')` to Unity IAP. Unity subscribes to events before `Connect`, then fetches products and pending purchases. StoreKit's `appAccountToken` is derived from the authenticated account identifier.
3. For a pending order Unity returns `transactionId` and StoreKit 2 `jwsRepresentation`, without confirming the order. The web sends these to the authenticated Cloudflare socket as `appleIapPurchase`.
4. The server creates a short lived App Store Server API JWT from its **IAP API key** and asks Apple Get Transaction Info, trying Production then Sandbox only for Apple's transaction-not-found code. It takes the transaction JWS returned by Apple's authenticated HTTPS API, checks bundle ID, product ID, transaction ID, environment, consumable type, quantity, revocation, purchase date, and `appAccountToken`. It does not trust the decoded client JWS as proof. This implementation currently relies on TLS/authenticated Apple Server API for the returned JWS; a separate local x5c certificate-chain verifier has not been added.
5. The Durable Object writes the transaction ID unique ledger entry and diamond balance in the same SQLite transaction. It responds with the server balance and `iapResult`. Only after receiving that result does the web request `confirmPurchase` from Unity.
6. On restart Unity fetches pending StoreKit orders. Once the web knows the signed-in account, the shop resubmits them. A duplicate transaction for the same account returns its existing grant; a different account is rejected.

The web shop keeps a separate server-verification state after the StoreKit window closes. It blocks another purchase while that request is active, matches success/error replies by request ID, and offers a pending-purchase retry after an error or a 45-second server timeout. The generic 8-second box-operation timeout no longer releases an in-progress IAP button.

Server secrets must be added to the Cloudflare Worker, not the repository or Unity bundle: `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_PRIVATE_KEY`. These refer to the **App Store Connect In-App Purchase API key** and are separate from Apple Sign In and APNs keys. The public `APPLE_APP_ID` must equal the iOS bundle ID. Do not log full JWS, account token, or private key.

Consumables are not restored as permanent entitlements. An unconfirmed consumable is fetched and completed after server verification. Refund handling and App Store Server Notifications V2 are still required for a full operational refund process; no automated diamond reversal is implemented.

## Rewarded ad flow

1. The web requests a server ticket for a silver/gold box. Unity sets the ticket as LevelPlay dynamic user ID **before loading** the rewarded ad.
2. LevelPlay initialization uses the iOS app key and rewarded ad unit ID. The code checks `IsAdReady` before showing, rejects concurrent taps, retries load at most twice with short backoff, and handles reward and close callbacks separately. Closing alone does not grant a box.
3. The LevelPlay server-to-server callback must use the Cloudflare `/ads/levelplay/callback` URL and an iOS-specific key in `LEVELPLAY_IOS_S2S_PRIVATE_KEY`. The server verifies callback signature, ticket, and unique event ID. Only that callback can grant an iOS box. The web polls server status after the ad.
4. Create a **separate iOS LevelPlay app**, rewarded ad unit, and Unity Ads iOS Game ID/placement mapping in the LevelPlay dashboard. The existing Logos Android app and QTLingo IDs are not valid substitutes. Verify the specific iOS ad unit's S2S callback and network instance. A dashboard test callback alone does not prove a real mediated ad sends S2S.
5. COPPA currently defaults true and device ID opt-out is set. Recheck age/privacy classification, ATT, SKAdNetwork IDs, privacy manifests, and vendor requirements against the actual app policy before release. No ATT request is added merely because ads exist.

## WebView and login

The iOS WKWebView is restricted to the production HTTPS host for navigation and accepts bridge messages only from its main frame and that security origin. Unity injects a request/response bridge after page load. Each request has an ID and timeout, and web listeners are cleaned on component unmount. The native view has an opaque white background to avoid showing Unity's skybox while loading. Unity also clears the camera to white and targets 60 FPS.

The native iOS Apple login path uses AuthenticationServices and returns the identity token to the web for the server nonce check. The generated Xcode project needs Sign in with Apple capability and a matching provisioning profile. Google login inside the Unity iOS WKWebView is not yet implemented; it shows an explicit message instead of opening a broken browser flow. Apple login must be device-tested before IAP can be credited to an account.

## App Store Connect tasks

1. The **lee sangjin** App Store Connect account (`sangjin lee|12129868497|1`), not OneRoomStudio, now owns the iOS app record `6829671850` for `com.baragames.logoscardgame`. The Paid Apps agreement, banking, and Korean/US/Brazil tax entries were active on 2026-11-02. App Store Connect also displayed a newer Apple Developer Program License Agreement requiring account-owner acceptance before app updates/submissions; this was not accepted by the agent.
2. The four **Consumable** Product IDs above were created as drafts in that app. Korean localizations, all 175 regions, and Korean base prices were saved: `diamonds_100` ₩1,200, `diamonds_300` ₩2,900, `diamonds_1000` ₩8,900, `diamonds_3000` ₩24,900. Apple calculates other region prices. App Store Connect states that the first IAP must be submitted together with a new app version. Review screenshots and app-version review submission remain pending, because no iPhone is available for a genuine shop screenshot and the app has not been uploaded to TestFlight.
3. The account has one Sandbox tester, `ghehf1117@gmail.com`, but App Store Connect displays it as **disabled**; do not assume it can run new purchases. Reactivate or create a usable Sandbox tester, and add a TestFlight tester when a signed build exists. TestFlight purchases are Sandbox transactions, not live charges.
4. App Store Connect Integrations → In-App Purchase contains an existing key created by 이상진, ID `98U3XFU398`, issuer `ed90688d-2447-455c-a011-660894507847`. It was downloaded 2026-08-31, but the matching private `.p8` was not found on this Mac. Two other `AuthKey_*.p8` files in Downloads have different IDs and must not be substituted. A new IAP API key or the original matching file is needed; then store its Key ID, Issuer ID, and `.p8` in Cloudflare Worker secrets. Do not reuse an APNs or Apple Sign In key.
5. The Unity export contains a Sign in with Apple entitlement and its CocoaPods `.xcworkspace` compiled successfully unsigned. `DEVELOPMENT_TEAM` is still empty, and the Mac keychain currently lists a Developer ID Application and an Apple Development identity, but no Apple Distribution identity. Set the paid development Team and automatic/manual distribution provisioning before archiving or TestFlight upload. Do not infer the App Store team from an unrelated personal development identity.
6. Create the iOS LevelPlay app/ad unit, S2S signing key and callback, Unity Ads iOS network instance, and a test-device configuration. Inject iOS build values and Cloudflare secret before enabling commerce.

## Verification status and release gates

- Implemented in source: iOS WebView bridge, Unity IAP pending/confirm path, Apple Server API verification and atomic grant ledger, iOS LevelPlay/S2S ticket route, iOS Apple login.
- Local TypeScript compilation: passed on 2026-11-02. Unity iOS export #5 succeeded, CocoaPods installed, and `xcodebuild -workspace Unity-iPhone.xcworkspace -scheme Unity-iPhone -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build` finished with **BUILD SUCCEEDED**. This is an unsigned compile test, not an installable/TestFlight archive.
- **Not verified on iPhone/TestFlight:** first screen, StoreKit product list, any purchase, cancel/deferred flow, restart recovery, same-item consecutive buys, duplicate transaction, actual LevelPlay playback/S2S, frame rate and WebView scrolling. The user is working remotely and has no iPhone available in this session.
- **Verified in App Store Connect:** app record, four consumable drafts, Korean prices/localizations, all-region availability, active Paid Apps agreement/bank/tax, and the existing but locally unavailable IAP API key. **Not verified in LevelPlay:** separate iOS app/ad unit/network/S2S. Its app-creation page remains broken in this Chrome profile and logs HTTP 401 for user data; Unity ID sign-in is required again.
- Cloudflare `wrangler secret list` on 2026-11-02 showed only `ADMIN_LOG_TOKEN`, `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, and Android `LEVELPLAY_S2S_PRIVATE_KEY`; all three Apple IAP secrets and `LEVELPLAY_IOS_S2S_PRIVATE_KEY` are absent. The iOS commerce build flag therefore remains off.
- Do not mark release-ready until a signed iOS build is installed and the full matrix above is run, including interrupted server connection, app relaunch, and S2S duplicate event. Keep production purchase and reward buttons disabled when their configuration or server verification is absent.
