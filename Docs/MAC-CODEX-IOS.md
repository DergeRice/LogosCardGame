# Mac Codex 인계 — 로고스 카드게임 iOS 출시

이 저장소의 Unity iOS 앱을 아카이브하고 TestFlight에서 검증해 주세요. 게임 화면은 운영 웹을 불러옵니다.

- 브랜치 `main` · Bundle ID `com.baragames.logoscardgame` · 서명 팀 `78KBLJG22W`
- Unity `6000.4.5f1` (iOS Build Support), Xcode 26 이상, Git LFS, CocoaPods
- Unity 설치 경로가 다르면 `UNITY_EDITOR`에 실행 파일 경로를 지정합니다.

```sh
git pull --ff-only
git lfs pull
bash Tools/build-ios.sh BUILD_NUMBER 1.0.0
```

`BUILD_NUMBER`를 App Store Connect의 마지막 빌드보다 큰 정수로 바꿉니다. 아카이브는 `Builds/iOS-<번호>/LogosCardGame.xcarchive`에 생성됩니다.

1. iPhone에서 Google·Apple 로그인, 계정 삭제 진입, 대전 카드 이동과 점수 연출, 가로·세로 잘림, 스크롤바를 확인합니다.
2. 같은 App Store Connect 앱의 다이아·30일 멤버십 상품을 확인합니다. Sandbox에서 구매, 취소, 미완료 거래 복구, 중복 지급 방지를 검증합니다. 상품 ID와 서버 설정은 [Unity 출시 문서](IOS-UNITY-RELEASE.md)를 사용합니다.
3. Xcode Organizer에서 **Validate App → Distribute App → App Store Connect**로 올리고, TestFlight 설치를 확인합니다. 심사 제출 전 앱 설명, 스크린샷, 개인정보 응답, 심사용 로그인 안내를 확인합니다.

마지막에 커밋, 빌드 번호, 아카이브 경로, iPhone 검증 결과, TestFlight 처리 상태를 알려주세요. Windows에서는 iOS 아카이브와 실기기 검증을 하지 못했습니다.
