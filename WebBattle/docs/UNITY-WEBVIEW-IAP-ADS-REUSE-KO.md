# Unity WebView 앱의 IAP·보상 광고 연결 기록

기준: 2026-11-03, 원본 LogosCardGame 프로젝트. 다른 프로젝트에 적용할 때는 **흐름과 검증 절차**를 재사용하고, 앱 ID·서명·광고 키·상품 ID·가격·계정은 새 프로젝트에서 다시 발급한다. 코드가 빌드된 상태와 실기기에서 결제·광고 보상이 검증된 상태를 구별한다.

## 1. 이번 프로젝트에서 실제로 확인한 문제

| 증상 | 확인된 원인 | 적용한 해결 | 아직 필요한 검증 |
|---|---|---|---|
| iOS Xcode 빌드의 LevelPlay/Unity Ads 어댑터 충돌 | 프로젝트의 `IronSourceUnityAdsAdapter 4.3.52.0`이 구형 LevelPlay용인데, iOS CocoaPods는 `IronSourceSDK 9.6.0.0`을 설치 | iOS 어댑터를 `5.3.0.0`으로 변경. Unity Ads `4.16.4`와 함께 CocoaPods 설치 후 Xcode 컴파일 통과 | 실제 iPhone 광고 로드·재생 |
| iOS Xcode의 GoogleSignIn 컴파일 오류 | 오래된 iOS GoogleSignIn 플러그인이 최신 GoogleSignIn pod에서 제거된 `GIDSignInDelegate`, `GIDAuthentication.h` 등을 사용 | 사용하지 않는 iOS 네이티브 플러그인과 pod 의존성을 제외. C# 래퍼도 iOS에서 제외해 링커의 미해결 심볼 제거 | iOS Google 로그인은 별도 최신 SDK 연동 필요 |
| Unity 화면에 웹 리소스 대신 빈 배경/스카이박스가 보일 위험 | Android 전용 WebView 경로와 Unity 카메라 배경에 의존 | iOS `WKWebView`를 HTTPS 게임 호스트 위에 붙이고 흰색 불투명 배경·카메라 흰색 클리어·60 FPS 목표 적용 | 실제 iPhone에서 첫 화면, 이미지, 전환, 스크롤, FPS 확인 |
| 결제창 이후 서버 확인이 느릴 때 구매 버튼이 다시 눌림 | 상점의 일반 작업 `pending` 상태가 8초 후 해제되어 IAP 검증에도 영향을 줌 | IAP 검증 상태를 분리하고 요청 ID로 결과·오류를 연결. 검증 중 재구매를 막고 45초 지연 시 미완료 구매 재조회 버튼 제공 | 느린 네트워크·앱 재실행 테스트 |
| LevelPlay iOS 설정 불가 | Android 앱/광고 단위는 있으나 별도 iOS 앱이 없고, 현재 콘솔의 사용자 API가 401/계정 제한을 표시 | Android ID를 iOS에 복사하지 않고, iOS 키가 비면 광고를 비활성화하도록 빌드 경로 작성 | 올바른 LevelPlay 권한으로 iOS 앱·광고 단위·S2S 콜백 생성 |

## 2. 프로젝트 구조와 버전

- Unity `6000.4.5f1`, iOS 최소 버전 `15.0`.
- Unity IAP `com.unity.purchasing 5.3.1`, LevelPlay `com.unity.services.levelplay 9.5.1`.
- iOS CocoaPods: IronSourceSDK `9.6.0.0`, IronSourceUnityAdsAdapter `5.3.0.0`, UnityAds `4.16.4`.
- Unity 장면: `Assets/01.Scene/6.WebBattleScreen.unity`. 웹 게임: `https://logos-card-battle.netlify.app`. 통화·보상 기록: Cloudflare Durable Object.
- iOS Bundle ID `com.baragames.logoscardgame`. App Store Connect의 **lee sangjin** 계정 앱 ID `6829671850`에 생성했다. OneRoomStudio 계정과 혼동하지 않는다.
- Unity iOS 빌드는 `Assets/LogosNative/Editor/LogosNativeIosBuild.cs`, Xcode entitlement 후처리는 `LogosIosPostprocess.cs`, WebView/Apple 로그인 플러그인은 `Assets/Plugins/iOS`, IAP는 `LogosIosPurchases.cs`, Unity↔웹 브리지는 `LogosCommerceBridge.cs`.

## 3. 결제 상품과 표시 가격

| Product ID | App Store 유형 | 서버 지급 | 한국 기준 가격 |
|---|---|---:|---:|
| `diamonds_100` | 소모품 | 다이아 100개 | ₩1,200 |
| `diamonds_300` | 소모품 | 다이아 300개 | ₩2,900 |
| `diamonds_1000` | 소모품 | 다이아 1,000개 | ₩8,900 |
| `diamonds_3000` | 소모품 | 다이아 3,000개 | ₩24,900 |

위 4개 상품은 App Store Connect에 초안으로 생성했고 한국어 이름·설명, 전 지역 판매, 한국 기준 가격을 저장했다. 앱의 iOS 결제 버튼은 **StoreKit이 돌려준 현지화 가격**이 준비된 뒤 활성화된다. 웹에 있는 고정 원화 가격은 iOS 결제 가격으로 쓰지 않는다. 첫 IAP는 앱 버전과 함께 심사에 제출해야 한다. 심사용 실제 화면 스크린샷과 앱 버전 제출은 아직 남았다.

## 4. 웹↔Unity↔Apple↔서버 결제 흐름

1. 웹은 로그인한 게임 계정 ID의 SHA-256 해시와 Product ID, 요청 ID를 Unity 브리지에 보낸다. 한 번에 구매 요청 하나만 시작한다.
2. Unity IAP는 이벤트를 등록하고 `Connect → FetchProducts → FetchPurchases` 순서로 초기화한다. 네 상품이 모두 구매 가능해야 준비 상태로 표시한다.
3. StoreKit 구매 대기 거래에서 `transactionId`와 StoreKit 2 JWS를 받는다. `appAccountToken`은 계정 해시의 앞 16바이트를 UUID로 만든 값이다. 취소, 실패, 지연 구매는 별도 상태다.
4. 웹은 구매 대기 거래를 서버에 보낸다. 서버는 **App Store Connect의 인앱결제 API 키**로 Apple App Store Server API의 거래 조회를 호출한다. Production에서 해당 거래가 없을 때만 Sandbox를 조회한다. 클라이언트 JWS의 Base64 payload만 보고 지급하지 않는다.
5. Apple 응답의 Bundle ID, Product ID, 거래 ID, 환경, 소모품 유형, 수량, 환불·철회 여부, 구매일, 계정 토큰을 검사한다. 서버 상품표에서 지급 수량을 결정한다.
6. Durable Object SQLite는 거래 ID 고유 기록과 다이아 잔액 변경을 **한 트랜잭션**으로 저장한다. 같은 거래를 다시 보내면 같은 계정에는 기존 결과를 주고, 다른 계정으로는 지급하지 않는다.
7. 서버 확정 응답을 받은 뒤에만 Unity가 `ConfirmPurchase`를 호출한다. 서버가 끊기면 미확정 거래는 다음 실행 시 다시 조회한다. 웹은 요청 ID별 성공·오류를 연결하고 시간 초과 시 재조회 안내를 보여준다.

서버 비밀값은 Cloudflare Worker의 `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_PRIVATE_KEY`다. `.p8` 내용을 Git·Unity·웹 번들·로그에 넣지 않는다. 이 키는 APNs나 Apple 로그인용 키와 다르다. 현재 Issuer ID만 등록됐고, 새 IAP 키와 개인키는 App Store Connect 재로그인 후 등록해야 한다. 기존 콘솔 키 `98U3XFU398`의 `.p8`은 이 Mac에서 찾지 못했다.

현재 서버는 Apple 인증 HTTPS API가 반환한 JWS를 검사한다. 별도의 로컬 `x5c` 인증서 체인 검증기는 없다. 환불 자동 회수와 App Store Server Notifications V2도 아직 구현되지 않았다. 소모품은 영구 복원 대상이 아니지만, **미확정 거래 복구**는 필요하다.

## 5. LevelPlay 보상 광고 흐름

1. 웹은 서버에서 실버/골드 상자용 보상 티켓을 발급받는다.
2. Unity는 LevelPlay의 **iOS 전용 App Key와 Rewarded Ad Unit ID**로 초기화한다. 티켓을 동적 사용자 ID로 설정한 **뒤 광고를 로드**한다. SDK 준비·광고 준비·중복 탭·placement 제한·로드 실패를 각각 처리한다.
3. `OnAdRewarded`는 광고 시청 신호, `OnAdClosed`는 닫힘 신호다. 도착 순서는 보장되지 않는다. 닫힘만으로 지급하지 않는다. iOS의 중요한 상자 보상은 클라이언트 콜백만으로 지급하지 않는다.
4. LevelPlay S2S 콜백은 서버의 `/ads/levelplay/callback`으로 와야 한다. 서버가 iOS 전용 비밀키로 서명, 사용자 티켓, eventId를 확인하고 eventId 중복 지급을 막은 후 상자를 지급한다. 웹은 서버 확정 상태를 조회한다.
5. 광고 종료 후 다음 광고를 로드하고, 로드 실패는 제한된 재시도·백오프로 처리한다.

`LOGOS_LEVELPLAY_IOS_APP_KEY`, `LOGOS_LEVELPLAY_IOS_REWARDED_ID`와 서버 `LEVELPLAY_IOS_S2S_PRIVATE_KEY`가 아직 없다. LevelPlay에 별도 iOS 앱·보상 광고 단위·Unity Ads iOS Game ID/placement 연결을 만든 뒤 설정한다. QTLingo나 Android 키를 재사용하지 않는다. 광고사의 콘솔 테스트 콜백 성공만으로 **실제 광고 S2S 지급 성공**을 주장하지 않는다.

## 6. 빌드와 출시 전 확인

- Unity iOS export #5, `pod install`, `xcodebuild` iPhoneOS Release **서명 없는 컴파일** 성공. iOS 네이티브 코드를 바꾸면 웹만 재배포하지 말고 Unity/Xcode 빌드를 새로 만든다.
- Xcode `DEVELOPMENT_TEAM`은 비어 있고 Apple Distribution 인증서·배포 provisioning은 확인되지 않았다. Sign in with Apple capability와 배포 프로필을 맞춰 서명해야 TestFlight 업로드가 가능하다.
- 현재 사용할 iPhone이 없어 새 설치, 첫 화면 이미지/연출, 결제창, 네 상품 구매·취소·지연, 재실행 복구, 동일 상품 연속 구매, 실제 광고 재생·S2S 지급, FPS·스크롤 성능은 **실기기에서 미검증**이다.
- App Store Connect의 유료 앱 계약·은행·세금 항목은 활성 상태였다. 새 Apple Developer Program 약관은 계정 소유자 확인이 필요하다고 표시됐다. 기존 Sandbox 테스트 계정 하나는 비활성화로 보였으며, TestFlight 테스터 준비도 남았다.
- 출시 판단 전에는 iOS 구매·광고 키/서버 비밀값을 정확히 연결하고 실제 TestFlight 구매와 보상 재시도·중복 방지까지 확인한다. 설정이 비어 있으면 iOS 빌드에서 해당 기능을 켜지 않는다.

상세 구현 파일·영문 흐름은 [UNITY-IOS-IAP-ADS-INTEGRATION.md](./UNITY-IOS-IAP-ADS-INTEGRATION.md)를 참고한다.
