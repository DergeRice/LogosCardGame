# Unity iOS 빌드

Unity 웹 대전 화면은 iOS에서 WKWebView로 운영 게임을 엽니다. 로그인 버튼은 iOS의 Google Sign-In 및 Sign in with Apple을 호출합니다. 앱 ID는 `com.baragames.logoscardgame`이며 서명 팀은 `78KBLJG22W`입니다.

## Mac 준비

- Unity Hub에서 **6000.4.5f1**과 **iOS Build Support**를 설치하고 Unity 라이선스를 활성화합니다.
- Xcode 26 이상 및 iOS 26 SDK 이상을 설치합니다. Xcode를 한 번 열어 초기 설정을 끝내고 **Settings → Accounts**에서 해당 Apple Developer 팀 계정을 로그인합니다. 자동 서명에 필요한 권한과 인증서가 있어야 합니다. [Apple SDK 요구 사항](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a/)
- Git LFS와 CocoaPods를 설치합니다. Apple Developer의 이 Bundle ID에서 **Sign in with Apple**이 켜져 있는지 확인합니다.

## Git 체크아웃과 아카이브

```bash
git clone --branch main https://github.com/DergeRice/LogosCardGame.git
cd LogosCardGame
git lfs pull
bash Tools/build-ios.sh 101 1.0.0
```

`101`은 App Store Connect에 이미 올린 빌드보다 큰 번호로 바꿉니다. 필요하면 두 번째 인수로 출시 버전을 지정합니다. Unity 설치 위치가 기본과 다르면 `UNITY_EDITOR`에 Unity 실행 파일의 절대 경로를 지정합니다.

스크립트는 활성 씬으로 Unity iOS 프로젝트를 내보내고, CocoaPods 워크스페이스를 사용해 Release 아카이브를 생성합니다. 결과는 `Builds/iOS-101/LogosCardGame.xcarchive`이며 Unity 로그는 `Builds/ios-101.log`에 저장됩니다. 같은 빌드 번호로 재실행하려면 기존 출력 폴더를 옮기거나 새 번호를 사용합니다.

## 실기기 및 업로드

iPhone에서 로비의 웹 대전 진입과 닫기, Google·Apple 로그인, 재접속, 가로·세로 전환을 확인합니다. 320pt급 및 노치가 있는 iPhone에서 문장판과 손패가 겹치지 않는지, 손패로 돌려보내기와 점수 카운트업이 끝나는지, 목록을 밀어도 WebView 스크롤 표시가 생기지 않는지 확인합니다. Xcode Organizer에서 아카이브를 선택해 **Validate App → Distribute App → App Store Connect**로 TestFlight에 올립니다. [Apple 빌드 업로드](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)

## StoreKit 상품과 서버 설정

App Store Connect의 같은 앱에 아래 상품을 모두 **소비성(Consumable)** 으로 등록합니다. 다이아는 즉시 지급되고, 멤버십은 서버에서 30일을 부여하는 일회성 상품입니다. 앱에는 Apple이 반환한 현지 가격이 표시됩니다.

| 구분 | 상품 ID |
| --- | --- |
| 다이아 | `diamonds_100`, `diamonds_300`, `diamonds_1000`, `diamonds_3000` |
| 30일 멤버십 | `membership_naro`, `membership_dudu`, `membership_corish` |

App Store Connect에서 유료 앱 계약·상품과 Sandbox 테스터를 준비합니다. Worker에는 In-App Purchase 키의 Issuer ID, Key ID, P8을 각각 `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_KEY_ID`, `APPLE_IAP_PRIVATE_KEY`로 등록합니다. Apple 로그인 서명 키와 별개입니다. 키를 Unity, Git 또는 빌드 산출물에 넣지 않습니다.

```bash
git switch web-battle
cd WebBattle
npx wrangler secret put APPLE_IAP_ISSUER_ID
npx wrangler secret put APPLE_IAP_KEY_ID
npx wrangler secret put APPLE_IAP_PRIVATE_KEY < /secure/path/InAppPurchaseKey.p8
npx wrangler secret put APPLE_IAP_SANDBOX_ACCOUNTS
printf '%s' sandbox | npx wrangler secret put APPLE_IAP_MODE
```

`APPLE_IAP_SANDBOX_ACCOUNTS`에는 전용 게임 테스트 계정의 UUID를 쉼표로 구분해 넣습니다. Sandbox 지급도 해당 게임 계정의 재화에 반영됩니다. 실제 구매가 열릴 때는 `APPLE_IAP_MODE`를 `production`으로 바꿉니다. Production에서는 Sandbox 거래를 인정하지 않습니다.

## 결제와 복구 확인

App Store Connect Sandbox 계정으로 실제 iPhone에서 검사합니다. Xcode Scheme의 StoreKit Configuration은 `None`으로 둡니다. 로컬 StoreKit 가상 거래는 Apple 서버 거래 조회로 검증할 수 없습니다.

1. 목록에 Apple 가격이 표시되는지 확인한 뒤 다이아 소액 테스트를 진행합니다. 잔액이 한 번만 늘어나는지 확인합니다.
2. 30일 멤버십을 구매해 만료일과 광고 제거를 확인합니다. 같은 상품 재구매는 30일 연장합니다.
3. 결제 직후 연결을 끊거나 앱을 종료합니다. 같은 게임 계정으로 상점을 열거나 **미완료 구매 복구**를 누르면 지급을 재시도합니다. 서버에서 이미 지급했다면 추가 적립하지 않고 거래만 완료합니다.
4. 다른 게임 계정에서는 해당 거래를 복구할 수 없는지 확인합니다. 취소·승인 대기·서버 조회 실패 시 재화가 늘지 않는지도 확인합니다.

App Store Server API에서 앱·상품·거래 ID·환경·계정 토큰·수량·취소 상태를 확인한 뒤 지급합니다. 지급과 중복 방지 기록이 저장된 뒤 StoreKit 거래를 완료합니다. 이미 지급된 거래의 사후 환불 회수 자동화는 별도 작업입니다. [Apple 거래 조회](https://developer.apple.com/documentation/appstoreserverapi/get-transaction-info) · [StoreKit 미완료 거래](https://developer.apple.com/documentation/storekit/transaction/unfinished)
## App Store Connect 등록 점검

- 기존 앱에서 Bundle ID와 서명 팀을 확인하고 다음 빌드 번호를 정합니다. 한국어 설명, 지원 URL, 개인정보 처리방침 URL, 연령 등급, 앱 개인정보 응답과 최신 iPhone 스크린샷을 채웁니다.
- 심사 메모에 로그인 절차, AI 연습 진입, 계정 삭제 위치, 스토어 검증 순서를 적습니다. 로그인이 필요한 경우 심사팀이 기능에 접근할 방법을 제공합니다.
- TestFlight에서 Google·Apple 로그인과 Sandbox 거래를 검증합니다. 상품 등록 상태, 계약, 서버 환경, 심사 제출 결과는 App Store Connect에서 확인합니다.
- [앱 심사 지침과 최소 기능 요건](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)