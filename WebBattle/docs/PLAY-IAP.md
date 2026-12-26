# Google Play 일회성 다이아몬드 상품

대상 패키지: `com.baragames.logoscardgame`  
초기 판매 국가: 대한민국만.

| Play product ID | 표시명 | 다이아 | 한국 가격 |
| --- | --- | ---: | ---: |
| `diamonds_100` | 다이아몬드 100개 | 100 | ₩1,200 |
| `diamonds_300` | 다이아몬드 300개 | 300 | ₩2,900 |
| `diamonds_1000` | 다이아몬드 1,000개 | 1,000 | ₩8,900 |
| `diamonds_3000` | 다이아몬드 3,000개 | 3,000 | ₩24,900 |

각 항목은 **일회성 제품 · 소모성**이다. 2026-10-22에 Google Play Developer API로 네 상품 모두 `ACTIVE`, `standard` 구매 옵션, 위 한국 가격을 확인했다. 상품 ID와 가격은 `shared/store.ts`의 `DIAMOND_PACKS`와 반드시 동일해야 한다.

## 지급 안전 규칙

결제 성공 UI만으로 다이아를 지급하지 않는다. Android Billing Client가 반환한 `purchaseToken`을 서버에 전송하고, 서버가 Google Play Developer API로 패키지·상품 ID·구매 상태를 검증한 뒤 계정별 토큰을 한 번만 처리한다. 이 검증용 서비스 계정은 Play Console API 액세스 권한을 받아야 하며 키는 배포 비밀값으로만 보관한다.

Unity 앱은 로그인된 계정 ID의 SHA-256 해시를 Billing의 `obfuscatedAccountId`에 넣는다. 서버는 Play ProductPurchaseV2의 구매 상태·완료 시각·상품·수량·미소모 상태·해시를 검사한다. 토큰 해시를 영구 원장에 기록하고 다이아 지급을 같은 SQLite 트랜잭션으로 확정한 뒤 Play consume을 호출한다. 동일 토큰 재전송은 추가 지급하지 않는다.

서버의 `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` secret과 `iapPurchase` 검증 로직은 Cloudflare에 배포했다. `LOGOS_COMMERCE_ENABLED=1`인 기기 테스트 APK에서도 구매 브리지가 활성화되어 있다. 다만 `.dev` 패키지 APK는 운영 패키지의 Play 상품 결제창을 검증할 수 없다. 운영 패키지 AAB 버전 코드 14를 내부 테스트에 게시하고 Play Store에서 설치했다. Play가 처음 제공한 코드 13에서 라이선스 테스터가 `diamonds_100`을 테스트 카드로 구매했고, 서버 검증 후 앱의 다이아 잔액이 0에서 100으로 증가했다. 이어 Play Store에서 코드 14로 업데이트했으며 잔액 100이 유지됐다. 구매 취소·재설치 복구·중복 요청은 별도 실측이 필요하다.

기존 업로드 키 `~/.android/logoscardgame-upload.jks`는 2026-10-21 Codex가 생성했다. 같은 때 만들어 Git에서 제외한 `WebBattle/android/keystore.properties`가 원본 프로젝트에 남아 있으며, 이 파일의 비밀번호로 키를 열어 업로드 인증서 SHA-1 `16:A5:BA:D5:79:6D:BB:FC:24:94:4C:67:4F:56:BB:88:70:1F:00:02`를 확인했다. 기존 내부 테스트 AAB와 일치하므로 업로드 키 재설정이 필요 없다. 프로젝트의 `user.keystore`는 다른 인증서이므로 업데이트 AAB 서명에 사용하지 않는다. 2026-10-22에 별도로 만든 `~/.android/logoscardgame-upload-2026.jks` 역시 현재 Play 업로드에 사용하지 않는다. 웹 상점은 가격을 보여주지만 Play 결제를 실행하지 않는다.

## 2026-12-14 실기기 재검증

Play Store에서 설치한 버전 코드 115 (`1.1.5`)의 상점에서 `diamonds_100`을 누르면 구매창 없이 "Google Play 결제를 준비 중이에요"가 표시됐다. 설치 APK의 Unity 리소스에서 `commerceEnabled:false`를 확인했다. 이 값 때문에 WebView의 `playBillingReady()`가 false를 반환하며, 구매 요청은 Billing Client와 서버 검증에 도달하지 못한다. 과거 코드 13 구매 성공은 **현재 버전 115의 성공을 보장하지 않는다**.

원본 Unity 프로젝트에서 `LOGOS_COMMERCE_ENABLED=1`, 버전 코드 116, 기존 업로드 키로 `Builds/LogosCardGame-Unity.aab`를 다시 빌드했다. AAB 내부 `commerceEnabled:true`와 업로드 인증서 SHA-1 일치를 확인했다. Play Console에서 116이 내부 테스터에게 제공됨을 확인했다. Google Play Developer API에서 Google이 서명한 116 APK를 받아 ADB로 기존 설치본에 업데이트했다. 상점 → 재화 → 다이아몬드 100개를 누르면 Play 구매창이 열렸고, 청구되지 않는 테스트 카드로 결제 완료 후 앱이 지급 메시지를 표시했다. 다이아 잔액은 100에서 200으로 증가했다. 이 테스트는 Android 내부 테스트 버전의 단일 구매를 확인한 것이다. 프로덕션 트랙은 코드 115였다.
