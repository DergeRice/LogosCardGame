# 그래머 카드 작업 기록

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
