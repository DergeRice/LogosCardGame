# 그래머 카드 구독 출시 절차

## 2026-12-31 11:21 KST · 일반 구독 판매 개시와 Android 121 검토 전송

- 운영 구독을 연 상태로 유지한다. 과거 테스트 전용 안내는 출시 전 기록이다. 앱 국가를 바꾸면 App Store Connect의 각 상품 사용 가능 여부와 신규 구독 특가를 각각 조정한다. Play는 standard 지역별 가격과 first-week 지역 및 무료 단계가 동일한지 API로 재조회한다.
- iOS 125, Google Play 121 이상에서 확인한다. 118은 구독을 지원하지 않는다. 미국 공개 가격은 Apple USD 3.99/39.99, Play USD 4.39/43.99다. 한국 가격은 두 스토어 모두 KRW 5900/59000이다. 앱은 결제 직전 스토어가 반환한 가격과 계정별 체험 가능 여부를 사용한다. 해외 실결제·복원은 별도 검증 대상이다.

## 2026-12-29 19:24 KST · 실기기 없는 구독 회귀 검사

저장소 루트에서 아래 명령을 실행한다. iOS 18.5 시뮬레이터가 필요하다. 원본 앱의 `Assets/Plugins/iOS/LogosPlanCatalog.swift`를 연결한 별도 Xcode 테스트 앱에서만 로컬 거래를 생성하고 지운다. 일반 판매 및 운영 계정은 변경하지 않는다.

```sh
xcodebuild -project Tools/StoreKitTests/Store.xcodeproj -scheme StoreTests \
  -destination 'platform=iOS Simulator,name=iPhone 16 Pro,OS=18.5' \
  -parallel-testing-enabled NO -test-iterations 3 test
```

- 한국 로컬 설정으로 두 상품 가격, 신규 7일, appAccountToken, 첫 권한, 갱신 거래와 최초 거래의 연결, 만료 후 권한 소멸, 월간과 연간 사이에 체험을 다시 받을 수 없는지 확인한다. StoreKit 상태 반영은 비동기이므로 자격과 권한을 최대 약 10초씩 다시 조회한다.
- iOS 26.5에서 로컬 StoreKit 설정을 읽지 못하는 오류가 발생했다. iOS 18.5에서 3회 연속 통과했다. 로컬 상품 데이터는 App Store Connect와 자동 동기화되지 않는다.
- 실제 앱의 샌드박스 검증에는 테스트 허용 게임 계정과 별도의 Apple 샌드박스 인증이 필요하다. 현재 iPhone 17 Pro 시뮬레이터에는 스토어 계정이 없어 연간 결제가 계정 안내에서 중단됐다. 다음 검사는 한국 샌드박스에서 서버 영수증 검증, 지급과 복원, 재실행 후 권한 유지다.

## 2026-12-29 10:59 KST · 제출 결과

- iPhone 16 Pro의 125에서 Apple 로그인 후 기존 슈퍼계정으로 들어가는 것을 확인했다. 슈퍼계정은 구매 대상에서 제외되므로 구독은 슈퍼 권한이 없는 별도 테스트 계정으로 검사한다.

- Apple 계정이 없는 시뮬레이터에서 로그인 버튼을 누르면 설정에서 로그인하라는 시스템 안내가 표시되고 닫으면 재시도할 수 있다. 계정이 있는 기기에서는 인증 후 서버 UUID 연결, 한국 체험 자격과 갱신가, 구매 후 권한 및 재실행·복원을 차례로 검증한다.

- [App Store Connect](https://appstoreconnect.apple.com/apps/6829671850/distribution/ios/version/inflight)에서 1.1.6 (125)과 월간·연간 구독 및 그룹을 함께 제출한 뒤 WAITING_FOR_REVIEW를 재확인했다. 124를 선택하지 않는다. 심사 대기 중에는 같은 항목을 다시 제출하지 않는다.
- 승인 후 수동 출시다. 샌드박스 주문과 복원, 운영 검증 경로 확인이 남았다. 심사자와 테스트 계정 외 유료 판매는 닫아 둔다. 12월 29일 22시 31분 개인 팀에서 심사 대기와 임시 관리 키 무효화 완료를 확인했다. 결제 서버 키는 유지했다.

## 2026-12-29 · Apple 심사 전 필수 확인

- 124에 있던 Unity 수신 객체 이름 소실 문제를 수정한 125부터 제출한다. 스토어에 표시할 스크린샷과 별도로 월간과 연간 각각에 심사용 구독 화면이 필요하다. 두 상품의 스크린샷 처리와 초안 추가를 완료했다. 제출 전 앱·그룹·월간·연간 네 항목과 선택 빌드 번호를 대조한다.
- 시뮬레이터의 실제 가격 표시는 스토어 지역을 따른다. 미국 스토어의 달러 표시는 한국 첫 주 무료 체험 자격의 검증 자료로 사용하지 않는다. 월간 결제 요청에서 Sandbox 계정 부재를 확인했다. iOS 실제 결제·복원 검증은 남아 있다.

앱 식별자는 `com.baragames.logoscardgame`이다. 아래 표는 한국 판매 기준이며, 콘솔 상품 등록·판매 가능 여부·실제 결제 성공을 각각 확인한다.

|상품|가격|Google Play|Apple 구독 ID|
|---|---:|---|---|
|grammar_monthly|월 5,900원|standard · P1M|6852718536|
|grammar_yearly|연 59,000원|standard · P1Y|6852718596|

## 2026-12-29 실기기 결과

- Android 내부 테스트 121에서 월간 비청구 테스트 주문과 한국 첫 청구 추가 동의를 진행했다. Google Play에서 3분짜리 테스트 체험을 확인했다. 서버 검증 후 학습 이용, 구매 복원, 앱 재실행, 체험 종료 후 프리미엄 갱신과 다음 갱신 시각을 확인했다. 연간은 가격과 자격만 확인했다.
- 게스트는 구매·복원·체험 신청을 표시하지 않는다. 기존 게임 계정은 홈 → 무료 플랜 → 게임 계정으로 로그인에서 연결한다. 연동 후에도 서버가 허용한 계정과 스토어에서만 구매가 열린다. Android는 Google, iOS는 Apple로도 로그인할 수 있다. 일반 계정의 유료 판매는 보류한다.
- iOS 124 월간·연간 가격 조회와 샌드박스 사전 검사를 확인했다. 실제 주문·복원·갱신과 Apple 인증 성공은 별도 확인이 필요하다.

## 2026-12-28 확인 결과

- Play Console에서 두 상품에 각각 `first-week`를 만들었다. 신규 고객 확보에서 **이 앱에서 정기 결제한 적이 없는 사용자**를 선택하고 한국에 무료 체험판 1주만 추가했다. 각 혜택과 기본 요금제를 따로 활성화했다. API 재조회에서 4개 모두 `ACTIVE`이고 누락된 혜택은 없다. 다시 생성하지 않는다.
- Play 내부 테스트 1.1.6 (121) 배포 완료. 프로덕션은 118이다. 118이 광고 SDK를 포함하므로 이번 내부 배포에는 광고 ID 권한 없이 출시를 선택했다. 프로덕션 교체 시 다른 활성 트랙을 포함해 광고 ID 및 데이터 보안 선언을 재검토한다.
- 운영 Worker에 Android 테스트용 게임 계정 하나만 추가했다. 기기에서는 Play 라이선스 테스터로 설치하고 게임 프로필에서 별도로 지정한 게임 계정에 로그인한다. Play 라이선스 테스터 여부와 게임 서버의 테스트 권한을 모두 확인한다. 일반 카드를 이용한 유료 결제를 테스트 주문으로 처리하지 않는다.
- iOS는 앱 내 구입 키로 처리하는 샌드박스와 상품 관리용 App Store Connect 로그인을 구분한다. 124 실기기에서 월·연 가격이 조회됐다. 개인 팀의 iOS 1.1.6에 124를 선택했다. 승인 후 수동 출시로 유지한다. 다운로드는 한국 0원, 사용 가능 지역은 대한민국 한 곳이다.
- [월간](https://appstoreconnect.apple.com/apps/6829671850/distribution/subscriptions/6852718536/pricing/intro-offers)과 [연간](https://appstoreconnect.apple.com/apps/6829671850/distribution/subscriptions/6852718596/pricing/intro-offers)의 대한민국 첫 주 무료 혜택이 모두 진행 중이다. 2026년 12월 28일 시작, 종료일 없음. 다시 생성하지 않는다. 심사 계정의 샌드박스 구매 사전 검사에 통과했다. 실제 주문 및 복원은 양쪽 모두 미검증이다.

## 콘솔과 권한

- [Play Console 구독](https://play.google.com/console/u/0/developers/6296890565211359500/app/4976165117613464293/subscriptions)에서 두 기본 요금제와 혜택 상태를 확인한다. 앱별 [스토어 등록정보 관리 권한](https://support.google.com/googleplay/android-developer/answer/10019561?hl=ko)이 있는 운영 계정으로 작업한다. 서버 영수증 검증용 계정에 배포 권한을 추가할 필요는 없다. 현재 검증 계정의 조회는 가능하지만 혜택 생성은 HTTP 403이다.
- [App Store Connect 구독 그룹](https://appstoreconnect.apple.com/apps/6829671850/distribution/subscription-groups/22765464)은 개인 팀 lee sangjin, 앱 6829671850, 그룹 22765464다. 각 구독에 [대한민국 1주 무료 도입 혜택](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-introductory-offers-for-auto-renewable-subscriptions/)을 설정한다. 같은 그룹에서 중복 체험을 제공하지 않는다. 서버 영수증용 SubscriptionKey와 상품 관리용 [App Store Connect API 키](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api)는 별개다.

## 설정 확인과 혜택 생성

WebBattle 디렉터리의 `adsetting/subscription-release.mjs`를 사용한다. 키는 저장소 밖에서 환경변수로 연결한다. Play는 `GOOGLE_PLAY_SERVICE_ACCOUNT_FILE`, Apple은 팀 키의 `ASC_PRIVATE_KEY_FILE`, `ASC_KEY_ID`, `ASC_ISSUER_ID`가 필요하다. 키나 토큰을 로그와 커밋에 남기지 않는다.

```sh
npx tsx adsetting/subscription-release.mjs play
npx tsx adsetting/subscription-release.mjs apple
```

기본 동작은 조회다. 두 상품의 식별자, 기간, 가격, 기존 혜택을 확인한다. 콘솔에서 직접 등록하지 않았다면 해당 명령 끝에 `--create-trial`을 추가하면 누락된 1주 체험만 생성한다. 기존 혜택에 충돌이 있으면 멈춘다. Apple은 생성 시 일정이 반영될 수 있다. Play는 [혜택 초안 생성](https://developers.google.com/android-publisher/api-ref/rest/v3/monetization.subscriptions.basePlans.offers/create) 후 콘솔에서 기본 요금제와 혜택을 각각 활성화해야 한다. 두 상품에 first-week, 신규 구독자, 앱 내 모든 구독 기준, 한국 무료 7일 1회를 적용한다. 일부만 성공한 경우 다시 조회한 뒤 누락분을 처리한다. Apple 경로는 모의 응답으로만 검증했다.

## 검증 순서

1. Play 내부 테스트에는 업로드 인증서로 서명한 121 이상을 배포한다. Play 라이선스 테스터와 실제 게임 계정이 일치하는지 확인한다. Worker의 PLAN_TEST_ACCOUNTS에는 실제 게임 계정 UUID만 지정한다. 이 목록은 정식 판매 전 테스트 계정에만 Android 상품을 열어 준다. 초안 상태인 상품은 판매할 수 없다. 테스트 주문 표시를 확인하기 전에 결제를 실행하지 않는다.
2. Apple은 빌드 124 이상으로 테스트한다. APPLE_IAP_MODE가 sandbox인 동안 APPLE_IAP_SANDBOX_ACCOUNTS에 있는 게임 계정만 Apple 구독을 본다. [첫 구독은 앱 버전과 함께 제출](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase/)한다. 앱 버전의 빌드 선택, 두 구독의 심사 스크린샷과 현지화, 판매 지역·가격, 유료 앱 계약, 세금·은행, 수출 규정, 개인정보, 연령 등급, 심사 연락처를 확인한다.
3. 홈 플랜 버튼 → 상점 플랜 변경에서 두 기간을 확인한다. 신규 사용자에게만 7일 무료, 기존 이용자에게는 정상가가 표시돼야 한다. 체험 가능 여부가 결제 직전에 달라지면 중단하고 다시 조회한다. 계정에서 구매 복원, 기기 변경, 중복 처리, 취소, 만료, 갱신, 환불과 결제 유예를 확인한다. Play는 서버에 기록된 영수증이 없으면 기존 상품 버튼에서 소유 주문도 다시 조회한다.
4. 한국에서는 [Apple](https://developer.apple.com/kr/news/?id=bo1b122z)과 [Google Play](https://support.google.com/googleplay/android-developer/answer/15722617?hl=ko)가 체험 시작 후 구매자의 추가 동의를 받는다. 추가 동의 후 유료 전환과 미동의 종료를 모두 확인한다. 스토어 체험과 계정별 앱 자체 체험은 별개이고, 기존 자체 체험 참여자를 자동으로 유료 구독에 가입시키지 않는다.
5. 서버 실제 영수증 검증과 이용 기간 갱신이 확인된 플랫폼만 PLAN_STORES에 android 또는 ios로 연다. Apple 운영 검증은 production으로 전환하여 샌드박스와 구분한다. 기존 테스트 계정의 권한을 정리하고 운영 배포 시 wrangler.jsonc의 변수가 다시 덮어쓰지 않도록 점검한다. 판매 개시 후 앱 자체 체험의 신규 발급이 중단되고 기존 만료일이 보존되는지 확인한다.

## 스토어 문구 초안

**그래머 카드 프리미엄 월간**은 매월 5,900원, **그래머 카드 프리미엄 연간**은 매년 59,000원이다. 기간별 요금과 자동 갱신 주기를 각 상품에 따로 표시한다.

- 그래머 카드 대전과 AI 연습 무제한
- 미니게임과 단어 학습, 프린서플 문법 노트 이용
- 매일 미션에 참여하고 보상 받기

7일 체험 제공 여부는 스토어에서 확인하세요. 한국에서는 체험 시작 후 첫 유료 결제에 추가 동의해야 합니다. 동의하지 않으면 체험 종료 시 구독이 종료됩니다. 구독은 해지할 때까지 선택한 기간마다 자동 갱신됩니다. 상점의 플랜 변경에서 구독을 관리할 수 있습니다. 유튜브 영상과 프로필은 무료이며 별도 재화 구매는 포함되지 않습니다.
