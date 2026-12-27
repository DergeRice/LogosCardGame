# 그래머 카드 서비스 운영 기준

## 2026-12-28 · 배포 기준과 심사 동선

- 08:40 KST [App Store Connect 1.1.6](https://appstoreconnect.apple.com/apps/6829671850/distribution/ios/version/inflight)로 빌드 123 업로드 100%와 EXPORT SUCCEEDED를 확인했다. iOS SDK 26.5의 2027년 4월 기한과 UnityRuntime.framework dSYM 누락 경고가 있다. 브라우저 접근이 없어 처리 완료·빌드 교체·심사 제출은 미확인이다. 마지막으로 선택된 빌드는 122다. 한국 App Store 공개 조회 0건이며 Play 운영 118, 내부 119, 구독 두 상품은 초안이다.
- 운영 웹 v0.9.259, 승인 전 서버 정책 유지. iOS 빌드 123을 iPhone 16 Pro에 설치하고 실행했다. StoreKit에서 정기 결제 두 상품의 원화 표시와 구매 가능 상태를 조회했다. 실제 결제·복원·만료 검증은 남아 있다. 12월 28일 Play 재조회에서 공개 118, 내부 119, 두 구독은 초안이다.
- iOS 심사자는 게스트로 로그인한 뒤 프로필 → 계정 로그인에서 전달받은 게임 계정으로 접속한다. 첫 안내를 마치고 홈 → 무료 플랜에서 1개월 또는 1년을 선택하거나 구매 복원, 구독 관리·해지를 확인한다. Apple 계정 비밀번호나 개발자 계정은 전달하지 않는다. 제출 전 이 경로를 실기기에서 확인한다. 스토어 계정과 심사용 게임 계정은 서로 다르다.
- [Apple 엔지니어 답변](https://developer.apple.com/forums/thread/806452)에 따르면 첫 공개 전에는 운영 API 접근이 제한된다. 현재 샌드박스 200, 운영 401은 이 설명과 일치한다. 샌드박스 결과를 운영 거래로 인정하지 않는다. 최초 공개 직후 운영 API를 재확인하고 실제 거래를 검증한다. 일반 판매는 그때까지 닫아 둔다.
- [첫 구독의 버전 동시 제출](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase/)과 [스크린샷 규격](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)을 참조한다. 로그인 화면 외에 실제 게임 진행 화면과 결제 화면을 별도로 준비한다. 제출 시 수출 규정, 연령·개인정보, 심사 연락처와 각 상품의 심사 정보를 검토한다.

## 2026-12-27 판매 전 검증 상태

- WebBattle v0.9.257의 운영 서버는 승인 전 설정이다. 인증된 심사용 게임 계정 하나에 한해 iOS 샌드박스 구매와 무료 제한을 시험한다. 게스트와 일반 이용자는 판수 무제한, 구독 판매 중지 상태다. 광고 보상은 모두 꺼져 있다. 심사용 계정은 스토어 샌드박스 계정과 별개다.
- iOS 1.1.6 (122)는 기기 설치와 버전 선택까지, Android 119는 내부 테스트까지 진행했다. Play 운영은 118이다. 양쪽 월·연 구독의 실제 구매·갱신·취소·복원·만료와 iOS 운영 API 인증을 확인하고 심사 후 공개한다. 운영 전환 시 샌드박스 권한과 잔여 테스트 이용권을 정리한다. 구체적인 상태는 [작업 기록](WORKLOG.md)을 본다.

2026-12-27 사용자 요청. 매 작업 시작 시 이 파일과 WORKLOG 상단, 실제 마켓 상태를 함께 확인한다. 요청과 구현·배포·검증을 구분하고 작업 종료 전 두 문서를 갱신한다.

## 무료 플랜과 구독 플랜

- 무료는 한국 시간 하루 두 판이다. 실제 시작된 대전과 AI 연습을 합산한다. 매칭 취소는 차감하지 않는다. 홈과 친구 접속 현황, 로그인·탈퇴, 설정, 결제 관리 및 기존 구매 복원은 유지한다. 잠긴 탭은 반투명 회색으로 덮고 누르면 구독 안내를 표시한다.
- 구독은 월 5,900원, 연 59,000원. 희망 2년 99,000원은 기본 자동 갱신 주기로 제공할 수 없다. 지원되지 않는 상품을 임의로 분할 청구하지 않는다. 기존 나로·두두·코리쉬는 판매 종료하고 남은 기간 및 미지급분을 보전한다.
- 홈, 미니게임, 학습, 미션, 상점, 프로필 순서. 홈에는 친구 온라인 수와 펼침 목록을 둔다. 미션 탭에는 받을 보상이 있을 때 빨간 점을 표시한다. 탭 전환 시 본문이 움직이고 동작 줄이기를 존중한다.
- 광고 SDK와 광고 보상을 제거한다. 상자는 남긴다. 자체 퀴즈와 미니게임 성과에 코인을 지급한다. 유튜브 자체는 무료로 분리한다. 재생 진도를 참고용으로만 쓰고 시청에 대가를 주거나 시청을 퀴즈 참여 조건으로 삼지 않는다.
- 이전 버전 앱과 웹이 같은 서버를 쓴다. 스토어 승인 전에 기존 사용자가 결제할 방법 없이 잠기지 않도록 운영 전환 시점을 구분한다.

## 한국 출시 체크리스트

무료 계정에는 결제 예약이 없다. 사용자가 명시적으로 선택한 유료 상품의 총액, 청구 주기, 갱신 방식, 이용 범위, 해지 경로와 만료 시점을 구매 전에 알린다. 기간 종료까지 이용 가능 여부와 환불·철회 안내를 구분한다. 체험·도입 할인은 기본 적용하지 않는다. 전자상거래법 제13조 제6항은 정기결제 대금 증액 또는 무상 공급 후 유료 정기결제로 전환할 때 사전 동의와 고지를 규정한다. 시행령 제20조의2의 기간은 변경 전 30일 이내다. 동일 조건 갱신과 구분한다. 제21조의2에 따라 총액을 숨기거나 해지를 가입보다 어렵게 만들지 않는다. 미성년자 결제, 환불·청약철회, 계속거래 해당 여부와 교육 서비스 관련 신고는 국내 판매 주체와 서비스 내용에 맞춰 별도 검토한다.

[전자상거래법 제13조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029562011) · [시행령 제20조의2](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1034118783) · [제21조의2](https://www.law.go.kr/LSW/lsSideInfoP.do?docCls=jo&joBrNo=02&joNo=0021&lsiSeq=282793&urlMode=lsScJoRltInfoR)
[Apple 기간](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/auto-renewable-subscription-information/) · [Apple 한국 전환 동의](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/consent-for-subscription-offer-conversions) · [Apple 심사 3.1.2](https://developer.apple.com/app-store/review/guidelines/) · [Google 기간](https://support.google.com/googleplay/android-developer/answer/140504?hl=en) · [Google 한국 전환 동의](https://support.google.com/googleplay/android-developer/answer/15722617?hl=ko) · [YouTube 정책](https://developers.google.com/youtube/terms/developer-policies/)

## 2026-12-27 적용 및 출시 기록

사용자가 월간·연간만 출시하기로 확정했다. 자동 갱신 가격은 한국 스토어 기준이다. 무료 체험, 할인가, 2년 상품, 12개월 월납 약정은 등록하지 않는다.

|기간|상품 ID|총액|Apple ID|Play 기본 요금제|
|---|---|---|---|---|
|1개월|grammar_monthly|5,900원|6852718536|standard · P1M|
|1년|grammar_yearly|59,000원|6852718596|standard · P1Y|

- [Apple 구독 그룹](https://appstoreconnect.apple.com/apps/6829671850/distribution/subscription-groups/22765464) 22765464에서 두 상품은 같은 1등급이며 한국어 표시 정보와 한국 판매가를 저장했다. 최초 구독은 iOS 버전과 함께 제출한다. [Play 상품](https://play.google.com/console/u/0/developers/6296890565211359500/app/4976165117613464293/subscriptions)은 대한민국만 지정했다. 등록과 판매 개시, 테스트 결제, 심사 통과를 따로 확인한다.
- [프린서플 영상](https://www.youtube.com/@로고스영어-b9d/shorts)은 26개다. WebBattle/shared/principle.ts의 영상 ID와 자체 2지선다 문제, server/principle.ts의 답을 함께 갱신한다. 영상은 탭으로 시작하고 백그라운드에서 일시 정지한다. 기기의 이어보기 위치는 학습 성취나 시청 인증으로 취급하지 않는다. 자체 문제 최초 정답 3개가 해당 일일 미션의 목표다. 하루 첫 10문제 각 50골드, 동사 분류 정답당 5골드 하루 최대 500골드로 임시 설정했다.
- WebView가 plansVersion 1을 알려야 새 구매 버튼을 사용한다. 기존 다이아 구매자는 이미 산 재화와 치장을 쓸 수 있도록 상점과 프로필 접근을 유지한다. 무료 2판은 서버 계정 또는 게스트 세션 기준이다. 새 게스트를 만들어 제한을 우회할 수 있다는 한계가 있다.
- Worker에서 PLAN_GATE=0과 빈 PLAN_STORES가 승인 전 기본값이다. 이때 탭과 판수는 제한하지 않고 구독 판매는 닫는다. PLAN_STORES는 쉼표로 구분한 android,ios 목록이고 PLAN_GATE=1이 정식 제한이다. 판매 개시 전 스토어 활성 상태, 양쪽 앱 결제 가능 버전 보급과 테스트 결과를 확인한다. APPLE_IAP_MODE는 production 또는 sandbox, sandbox는 APPLE_IAP_SANDBOX_ACCOUNTS에 지정한 계정만 사용한다. Play 테스트 구매는 PLAN_TEST_ACCOUNTS 명단을 따로 쓴다. 계정 식별자와 영수증은 Git에 넣지 않는다.
- [Google 구독 검증](https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2)에서는 계정 해시, 상품과 기본 요금제, 상태와 유효기간을 확인하고 저장 후 승인한다. 구독을 소비하지 않는다. [Apple 구독 상태](https://developer.apple.com/documentation/appstoreserverapi/get-all-subscription-statuses)는 인증된 서버 응답의 그룹·번들·환경·계정 토큰·갱신 내역으로 판정한다. 접속과 포커스 복귀, 홈 화면 4분 간격으로 갱신한다. 스토어 실시간 알림과 오프라인 승인 재처리는 미구현이다. 재결제, 중복 구매 방지, 결제 직후 앱 종료, 계정 변경, 취소 후 만료, 환불 및 유예 기간을 테스트해야 한다.
- [방문판매법 제31조](https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1026852729)상 계속거래로 분류되면 계약기간 중 해지권이 문제된다. 자동 갱신 중단만 제공하면 충분하다고 단정하지 않는다. 중도해지·잔여분 환불 처리, 판매자 정보와 청약철회 안내, 미성년자 결제와 개인정보 처리를 정식 판매 전에 검토한다.
