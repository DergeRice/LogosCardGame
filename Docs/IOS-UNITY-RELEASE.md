# Unity iOS 빌드

Unity 웹 대전 화면은 iOS에서 WKWebView로 운영 게임을 엽니다. 로그인 버튼은 iOS의 Google Sign-In 및 Sign in with Apple을 호출합니다. 앱 ID는 `com.baragames.logoscardgame`이며 서명 팀은 `78KBLJG22W`입니다.

## Mac 준비

- Unity Hub에서 **6000.4.5f1**과 **iOS Build Support**를 설치하고 Unity 라이선스를 활성화합니다.
- Xcode 26 이상 및 iOS 26 SDK 이상을 설치합니다. Xcode를 한 번 열어 초기 설정을 끝내고 **Settings → Accounts**에서 해당 Apple Developer 팀 계정을 로그인합니다. 자동 서명에 필요한 권한과 인증서가 있어야 합니다. [Apple SDK 요구 사항](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a/)
- Git LFS와 CocoaPods를 설치합니다. Apple Developer의 이 Bundle ID에서 **Sign in with Apple**이 켜져 있는지 확인합니다.

## Git 체크아웃과 아카이브

```bash
git clone --branch codex/ios-release https://github.com/DergeRice/LogosCardGame.git
cd LogosCardGame
git lfs pull
bash Tools/build-ios.sh 101 1.0.0
```

`101`은 App Store Connect에 이미 올린 빌드보다 큰 번호로 바꿉니다. 필요하면 두 번째 인수로 출시 버전을 지정합니다. Unity 설치 위치가 기본과 다르면 `UNITY_EDITOR`에 Unity 실행 파일의 절대 경로를 지정합니다.

스크립트는 활성 씬으로 Unity iOS 프로젝트를 내보내고, CocoaPods 워크스페이스를 사용해 Release 아카이브를 생성합니다. 결과는 `Builds/iOS-101/LogosCardGame.xcarchive`이며 Unity 로그는 `Builds/ios-101.log`에 저장됩니다. 같은 빌드 번호로 재실행하려면 기존 출력 폴더를 옮기거나 새 번호를 사용합니다.

## 실기기 및 업로드

iPhone에서 로비의 웹 대전 진입과 닫기, Google·Apple 로그인, 재접속, 가로·세로 전환을 확인합니다. Xcode Organizer에서 아카이브를 선택해 **Validate App → Distribute App → App Store Connect**로 TestFlight에 올립니다. [Apple 빌드 업로드](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)

이 브랜치에는 웹 상점용 StoreKit 구매와 Apple 서버 거래 검증이 아직 없습니다. 기존 Android 결제와 별개입니다. 결제 상품 출시까지 하려면 iOS 구매·복구·검증 및 Sandbox 실기기 결제 확인이 필요합니다. 현재 변경의 실제 Xcode 아카이브와 서명은 Mac에서 확인해야 합니다.
