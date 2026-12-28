# 그래머 카드 작업 기록

## 2026-12-28 · 무료 프로필과 구독 출시 준비

- 무료 플랜에도 프로필을 열고 서버의 보유 치장·감정표현 장착, 아바타·닉네임 변경을 허용했다. 닉네임 1,500골드와 소유권 검사는 유지했다. 운영 게스트의 프로필 장착 응답을 확인했다. 미니게임·자체 학습·미션 잠금은 유지했다.
- 웹 v0.9.261에서 스토어 상품 조회와 추가 동의 안내를 넣었다. 실패 응답 테스트에서 첫 진입 시 상품 조회가 두 번 일어나는 것을 발견해 v0.9.262에서 수정했다. Worker d76851bd 배포 후 일반 판매는 닫혔고 지정 iOS 테스트 계정의 사전 검사는 통과했다. Play 테스트 계정을 별도로 지정할 수 있도록 준비했고 실제 명단은 등록하지 않았다.
- 새 브리지는 한국 7일 체험 대상 여부를 결제 직전에 재검사한다. 스토어 체험 중인 사용자에게 종료일과 추가 동의를 표시한다. 한국은 구매자별 동의가 필요하다. 일반 계정의 앱 자체 무료 체험은 자동 청구하지 않는다. [상품 조회·등록 및 심사 준비](SUBSCRIPTION-RELEASE.md)에 권한과 테스트 동선, 문구를 기록했다.
- Google Play 공개 118·내부 119, 표시명 그래머 카드 : 게임으로 배우는 영문법. 월 5,900원·연 59,000원 두 상품은 한국에 등록됐지만 기본 요금제는 모두 초안이며 혜택은 없다. 두 상품 모두 7일 혜택 생성이 403으로 거절됐다. Android 1.1.6 (121) 서명 AAB를 원본 Unity에서 빌드하고 업로드 키 지문을 확인했다. Play 배포는 하지 않았다.
- iOS 1.1.6 (124)은 123과 동일한 1024 아이콘, 표시명·번들·개인 팀·서명 확인 후 09시 36분 KST에 App Store Connect로 업로드했다. Xcode의 Upload succeeded와 EXPORT SUCCEEDED를 확인했다. SDK 26.5에 대한 2027년 4월 요구 사항과 UnityRuntime.framework dSYM 누락 경고가 있다. App Store Connect 처리·빌드 선택·7일 도입 혜택·심사 제출은 미확인이다. 한국 공개 조회는 0건이었다. 이 대화에서 로컬 브라우저를 사용할 수 없고 앱 관리용 팀 API 키 설정도 확인되지 않았다.
- 관련 서버 테스트 12건, Chromium·WebKit 모의 테스트 16건, Cloudflare 런타임·SQLite 검사, TypeScript와 Vite 빌드가 통과했다. Play 등록 도구는 실제 읽기, Apple 도구는 모의 조회·생성·재실행만 검증했다. iPhone 잠금으로 124 실기기 확인은 하지 못했다. 실기기 신규 체험·유료 전환·취소·복원 검증이 남았다.

## 2026-12-28 · 그래머 카드 v0.9.260 플랜, 학습과 미션

- 09시 14분 KST Netlify 운영 번들 v0.9.260을 확인했다. Worker b294556a 배포 후 운영 게스트 응답에서 무료 제한 활성, 판매 대상 없음, 광고와 구 멤버십 판매 중지를 확인했다. 지정 심사 계정에는 iOS 샌드박스만 열리고 Apple 결제 사전 검사에 성공했다. 실제 청구는 하지 않았다.
- 홈 무료 플랜 → 상점 플랜 변경에 기능 비교표, Google·Apple 로그인, 계정당 한 번 신청하는 7일 체험을 넣었다. 유료 자동 전환은 미설정이다. 무료 하루 두 판과 회색 잠금을 적용했다. 미션은 흰 카드와 애니메이션으로 교체했다. 쿠폰 등록 화면과 서버 처리를 제거했다.
- 단어 학습은 하위 화면으로 이동했다. 프린서플 26개 썸네일 주소에서 모두 HTTP 200이 반환됐다. 퀴즈는 원본이나 자막을 확인할 때까지 보류했다. 서버는 영상과 독립된 문법 카드에만 보상한다. 선택 영상 없이도 60초를 채울 수 있고 배경 전환과 화면 이탈 시 중단한다.
- 로컬 Worker와 실제 WebSocket으로 60초씩 두 번을 기다렸다. 잔액 3,000 → 3,500 → 3,550, 중복 요청 무지급, SQLite 재시작 후 골드·카드 완료·체험 만료 시각 보존을 확인했다. 브라우저 자동화는 Chromium·WebKit 세로·가로, 구독 구매·복원과 기기 로그인 모의 연결, 앱 체험, 약관, 다이아 재시도 등 18건 통과. 병렬 검사에서 AI의 8ms 제한에 걸린 한 건은 단독 재검사와 전체 순차 실행 357건에서 통과했다. 문구 변경 뒤 구독과 판수 8건을 다시 확인했다. Worker 검사와 웹 빌드도 통과했다.
- Android 1.1.6 (120) AAB는 기존 Play 업로드 서명을 검증했다. macOS의 Unity keytool 경로와 first-week 선택 로직을 수정했다. 새 AAB는 마켓에 전송하지 않았다. Play 월·연 모두 초안이며 first-week 등록은 두 건 모두 403이다. Apple 도입 혜택은 콘솔에 접근할 수 없어 미설정이다. 7일 뒤 유료 구독 시작이나 심사 제출은 완료되지 않았다. iPhone 16 Pro에서 그래머 카드 1.1.6 (123) 설치를 재확인했고 잠금으로 새 실행이 거부됐다. Android 실기기 연결은 없었다.

## 2026-12-28 · 그래머 카드 v0.9.259와 iOS 1.1.6 (123)

- 08:40 KST [App Store Connect 1.1.6](https://appstoreconnect.apple.com/apps/6829671850/distribution/ios/version/inflight)로 빌드 123 업로드 100%와 EXPORT SUCCEEDED를 확인했다. iOS SDK 26.5의 2027년 4월 기한과 UnityRuntime.framework dSYM 누락 경고가 있다. 브라우저 접근이 없어 처리 완료·빌드 교체·심사 제출은 미확인이다. 마지막으로 선택된 빌드는 122다. 한국 App Store 공개 조회 0건이며 Play 운영 118, 내부 119, 구독 두 상품은 초안이다.
- v0.9.258에서 로그인 그림과 접근성 이름, 브라우저 제목, 서비스 소개·문의 문구를 그래머 카드로 변경했다. 작은 화면의 그림과 데스크톱의 로그인 버튼이 화면 밖으로 나가거나 하단 안내와 겹치는 현상을 고쳤다. v0.9.259는 WKWebView 메시지 처리기가 먼저 등록된 경우 Unity 브리지가 도착할 때까지 기다리고 iOS에는 Apple·게스트 로그인만 제공한다. iOS용 Google 로그인 구현은 없다. [운영 웹](https://logos-card-battle.netlify.app/)에서 v0.9.259와 새 제목 이미지를 확인했다.
- Chromium·WebKit 로그인 레이아웃 10건, 로그인 타이밍·캐시·팝업 8건, 구독 복원과 무료 한도 모의 검사 통과. 만료 토큰 검사는 로딩 화면이 먼저 나타나는 문제 때문에 실제 로그인 복귀 주소까지 기다리도록 수정했다. TypeScript·Vite 통과. 실제 스토어 구매는 포함하지 않았다.
- 원본 Unity에서 LOGOS_IOS_SIMULATOR=1이면 Builds/iOS-Simulator-번호로 arm64 시뮬레이터용, 기본값이면 Builds/iOS-번호로 실기기용을 내보낸다. 완료 후 SDK·아키텍처와 결제 설정을 원복한다. 웹 게임에서는 이전 스태미나 알림 자동 요청과 iOS 시작 권한 요청을 건너뛴다. iPhone 17 Pro Max와 iPad Pro 13 시뮬레이터 재시작 후 알림 없이 새 타이틀, 캐릭터, Apple·게스트 버튼을 확인했다. Builds/Verification/Grammar-123/에 1320×2868과 2064×2752 원본을 저장했다.
- 실기기용 123 아카이브의 서명과 개인 팀, 표시 이름, 번들, 버전, 알림 설정 및 122와 동일한 1024 아이콘을 확인했다. iPhone 16 Pro에서 122를 123으로 업데이트하고 실행했다. Unity IAP에서 월 5,900원, 연 59,000원, 다이아 100·300·1000·3000의 1,200·2,900·8,900·24,900원을 모두 구매 가능으로 조회했다. 심사용 계정 사전 검증 성공과 게스트의 구독·제한 비활성을 운영 서버에서 재확인했다. 구매 승인, 지급, 갱신 및 복원 실거래는 미검증이다.
- 새 제목은 내장 image_gen으로 기존 title-mobile.webp를 편집한 뒤 WebBattle/public/landing/grammar-card.webp 및 grammar-card-mobile.webp로 저장했다. 원본은 보존했다. 최종 프롬프트는 아래와 같다.

> Edit the supplied transparent game title. Replace only the large Korean text with exactly “그래머 카드” (five syllables 그 래 머 카 드, space after 머). Keep “게임으로 재밌게 배우는 영문법” exactly on the smaller line above. Preserve the rounded glossy gold lettering, dark green outline, arch, sparkles and leaves. Wide centered 3:1 logo, full edges visible. Transparent background, no other text.

## 2026-12-27 · WebBattle v0.9.257 및 iOS 122 기기 확인

- iPhone 16 Pro에 1.1.6 (122)를 설치하고 설치 목록에서 그래머 카드 이름과 패키지를 확인했다. 실행 명령이 시간 초과됐고 이후 iPhone은 사용 불가, Android는 미연결이다. 화면 확인과 실제 구독 결제·복원은 미검증이다.
- 개인 팀의 App Store Connect 1.1.6에 빌드 122를 선택하고 한국어 설명을 저장했다. 수출 규정, 스크린샷, 심사 정보·연락처, 앱 개인정보·연령 등급·카테고리 및 최초 구독 동시 제출을 확인해야 한다. Apple 알림 이력 조회는 샌드박스 200, 운영 401이다. Play 월·연은 초안이며 활성화 API 403이다. 일반 판매와 이용 제한을 열지 않았다.
- 심사용 일반 게임 계정 한 개에만 Apple 샌드박스와 플랜 제한을 켰다. Worker 8c174097-ee8b-44c7-88c3-64cb02b63c17 배포 뒤 운영 WebSocket에서 지정 계정의 월간 구매 사전 확인 성공, 게스트의 제한·구독 결제 비활성, 두 계정 광고 비활성을 확인했다. 사전 확인은 실제 거래 조회 전 단계다.
- iOS 복원 요청 후 비동기로 도착하는 구독을 기다리고 다이아 거래는 건너뛴다. 0 다이아 지급 알림도 제거했다. 단위 356건, 브라우저 12건(Chromium·WebKit, 양 플랫폼 결제·복원 모의 응답 포함), Cloudflare 런타임, 웹 빌드 통과. 번들 크기 경고가 남았다.

## 2026-12-27 · 구독 전환과 광고 제거, Android 119 및 iOS 122

- [운영 기준](GRAMMAR-CARD-BM.md)에 사용자 결정과 한국 판매 조건, 26편의 프린서플 학습, 일일 한도와 지급, 스토어별 등록 상태, 전환 변수를 모았다. AGENTS.md에 매 작업 확인·갱신을 추가했다.
- 홈 친구 접속 수와 목록, 여섯 탭과 미션 표시, 아이콘 다섯 개, 본문 전환, 구독 전용 안내, 상자 유지 및 광고 제거를 구현했다. WebBattle v0.9.256의 단위 테스트 355개, Cloudflare 런타임, 브라우저 8개(Chromium·WebKit 세로 및 가로, 무료·구독), 웹 빌드를 통과했다. 운영 Worker 198d0a1f-898a-4b1e-9091-e9a6c3ff2c52 배포 후 광고 콜백 410 확인. 판매와 이용 제한은 아직 꺼져 있다.
- Android 119 첫 서명이 다른 로컬 후보 키여서 거절됐다. WebBattle/android/keystore.properties의 기존 키로 다시 서명했다. Play 요구 SHA-1은 16:A5:BA:D5:79:6D:BB:FC:24:94:4C:67:4F:56:BB:88:70:1F:00:02이다. 다음 빌드용으로 서명 전 지문 검사를 추가했다. 재서명한 AAB SHA-256은 2f072bde8a40385bf0fad132430016c24dfc86e65e542cb31e8b46a4ab103d21이다. Play API에서 119 내부 테스트와 118 프로덕션 완료를 확인했다. 기존 118은 광고 SDK를 포함하며 119는 AD_ID 권한 없이 게시했다. Android 기호·가독화 파일 경고가 있다.
- iOS 1.1.6 (122) 빌드는 원본 프로젝트에서 내보내고 루트에서 node WebBattle/scripts/ios-app-icon.mjs 122로 아이콘을 적용했다. WebKit 프레임워크를 연결해 보관·서명·App Store Connect 업로드를 완료했다. SDK 26.5와 UnityRuntime dSYM 경고가 있다. 개인 팀 sangjin lee에서 Apple 개발자 프로그램 계약 갱신, IAP 서버 키와 Worker 비밀값 등록을 진행했다. 자동 갱신 구독 2개는 한국 가격을 양쪽 스토어에 저장했으며 제출·실결제 확인은 별도다. iPhone 및 Android 실기기 연결 없음. iOS 심사 정보, Apple API 실제 거래 조회와 두 스토어의 구독 복원 및 갱신 확인이 남았다.

## 2026-12-27 · Android 1.1.6 (118)

- Google Play의 기존 프로덕션 버전은 117이었다. Unity의 `PlayerSettings.productName`을 `LogosCardGame`에서 `그래머 카드`로 바꿨다. 설치 후 홈 화면과 앱 목록에서 사용하는 이름이다. 한국어 스토어 제목은 `그래머 카드 : 게임으로 배우는 영문법`이며 패키지는 `com.baragames.logoscardgame`이다.
- 원본 프로젝트에서 Unity 6000.4.5f1의 `Logos.Native.Editor.LogosNativeBuild.Android`로 빌드했다. `LOGOS_ANDROID_VERSION_CODE=118`, `LOGOS_COMMERCE_ENABLED=1`, `LOGOS_KEYSTORE_PROPERTIES`에 로컬 서명 설정 파일의 절대 경로를 사용했다. 다음 빌드에서는 Play의 가장 높은 버전 코드를 먼저 확인한다.
- `Builds/LogosCardGame-Unity.aab`의 매니페스트와 리소스를 검사했다. 런처가 참조하는 `@string/app_name`은 `그래머 카드`이고 최소 API 25, 대상 API 36이다. 기존 업로드 인증서 일치, 서명 검증, 결제 활성화 및 LevelPlay 설정 포함을 확인했다. AAB SHA-256은 `a14dde9f3b6ece05244e19c98353f152d0b72c259d46caed624cd4244d7f1dd2`다.
- [Play Console 게시 개요](https://play.google.com/console/u/0/developers/6296890565211359500/app/4976165117613464293/publishing)에서 118 한 건을 프로덕션 100% 출시로 제출했고 검토 중에 들어갔다. 제출 시 가독화 파일과 네이티브 디버그 기호 미첨부 경고가 있었다. 실제 공개와 118 실기기 설치는 아직 확인 전이다.
- 12월 23일 운영 Worker에 멤버십 판매 변수가 빠져 있었다. `wrangler.jsonc`에 `PLAY_MEMBERSHIPS_ENABLED=1`을 기록하고 검증된 중복·대기 구매 처리와 함께 배포했다. Worker 버전 `80c358a4-c173-44ee-ac28-5fb02112e1e9`에서 운영 상태 응답과 WebSocket의 `membershipSales: true`를 확인했다. Play 다이아 4종과 멤버십 3종은 모두 활성이다.
- WebBattle 단위 테스트 352개와 Cloudflare 런타임 검사를 통과했다. 운영 웹은 v0.9.255다. 현재 통합 대전 모드는 멤버십 보상을 골드로 지급하므로 기존 Play 상품 설명의 실버 티켓 문구는 별도 점검이 필요하다.

## 2026-12-14 · Android 116 및 117

- 115에서 결제 기능이 꺼져 있던 문제를 수정했다. Play용 빌드는 결제 활성화를 필수로 검사한다. 116에서 테스트 카드로 다이아 100개를 구매해 잔액이 100에서 200으로 늘었다.
- 117에 Play 등록 아이콘을 적용하고 나로·두두·코리쉬를 각각 5,900원·12,900원·23,900원에 등록했다. 당시 테스트 기기에서 나로 멤버십을 청구 없는 Play 테스트 카드로 구매하고 우편 수령 후 실버 티켓이 10장에서 11장으로 증가했다. 3종의 30일 지급과 중복 수령은 테스트 시계로 검증했다. 12월 27일에 Play 프로덕션의 117 출시 완료를 확인했다.
