# iOS 출시 현황 — 2026-12-07

이 문서는 별도 Capacitor 빌드에 해당합니다. 기존 StoreKit 2 출시 경로는 Unity main의 Docs/IOS-UNITY-RELEASE.md를 사용합니다.

## 확인된 프로젝트

- Capacitor 프로젝트: `ios/App/App.xcodeproj`, 앱 ID `com.baragames.logoscardgame`.
- 서명 팀 `78KBLJG22W`, Apple 로그인 entitlement, Google iOS URL scheme이 기존 프로젝트에 있다.
- 1024px 앱 아이콘과 지원/개인정보/계정 삭제 웹페이지가 있다.
- Google/Apple 로그인은 `src/nativeAuth.ts`의 Capacitor SocialLogin 경로를 사용한다.
- Capacitor의 iOS 앱에는 Unity StoreKit 브리지가 포함되지 않는다.

최신 웹 빌드의 `cap sync ios`가 통과해 웹 리소스와 3개 네이티브 플러그인 참조를 동기화했다. 이는 Xcode 컴파일 성공을 뜻하지 않는다.

## 아직 출시 완료가 아닌 이유

이번 작업 환경은 Windows다. Xcode archive, iPhone 실기기 인증, TestFlight 업로드, 심사 제출을 수행하지 않았다. App Store Connect 앱/계약/상품 상태도 이번 작업에서 확인하지 않았다.

**iOS StoreKit 결제는 현재 구현되어 있지 않다.** Android Google Play 구매 검증을 iOS에서 재사용할 수 없다. iOS 결제를 활성화하기 전에 StoreKit 구매·미완료 거래 복구와 Apple 서버 거래 검증, 중복 거래 원장, 계정 귀속, 환불/취소 처리가 필요하다. 현재 iOS에서 결제 버튼을 억지로 활성화하지 않는다.

## Mac에서 이어서 실행

```sh
npm ci
npm run build
npx cap sync ios
npx cap open ios
```

1. Xcode의 App 타깃과 기존 서명 팀을 확인한다. 기존 App Store Connect 버전보다 높은 build number를 사용한다.
2. 실제 iPhone에서 신규 로그인, 재로그인, Apple 로그인, 계정 삭제, 최초 튜토리얼·완료 후 재접속, 홈 저장, 네트워크 재연결을 검사한다.
3. 세로/가로, 키보드, safe area, 앱 복귀, 카드 이동·점수 카운트업, WebView 스크롤바, 두 줄 한글 버튼을 검사한다.
4. StoreKit 기능을 구현한 빌드에서 sandbox 구매·취소·중복 전달·완료되지 않은 거래 복구를 검사한다.
5. Archive → Validate App → Distribute App으로 TestFlight에 올린 뒤 처리 완료와 테스터 설치를 확인한다. 심사 메타데이터·연령 등급·개인정보 응답은 실제 수집 기능에 맞춰 작성한다.

공식 근거: [빌드 업로드](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds), [StoreKit 테스트](https://developer.apple.com/documentation/storekit/testing-at-all-stages-of-development-with-xcode-and-the-sandbox).
