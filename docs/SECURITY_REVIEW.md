# 바탕화면에서 들어오는 길 · 2026-12-23 KST (v1.3.182)

- 액티비티가 하나 늘었다(`EntryActivity`). `android:exported="false"`라 앱 밖에서는 부를 수 없고, 인텐트의 내용을 읽지 않는다. 하는 일은 같은 태스크의 `MainActivity`를 앞으로 올리고 끝나는 것뿐이다. 새 권한은 없다.
- 앱 본체 다리에 `entryShown()`이 하나 늘었다(인자 없음, 화면을 드러내라는 신호). `entryView()`는 넘겨받은 구도 글 끝에 이 화면의 위·왼쪽 시스템 여백(숫자 둘)을 덧붙여 돌려준다. 넘겨받는 구도는 여전히 서비스의 `framing`이 거른 숫자뿐인 짧은 객체이고, 앱은 그 값으로 카메라만 옮긴다. 유효 시간은 15초에서 5초로 줄였다(창이 그 진입을 기다리는 동안은 예외).
- 앱의 창이 진입을 기다리는 동안 잠깐 비쳐 보인다(`FLAG_SHOW_WALLPAPER`, 투명 배경). 뒤에 보이는 것은 이 앱 자신의 바탕화면이다. 알림이 오지 않아도 시한(1.5초, 새로 뜰 때 8초)과 `onStop`에서 반드시 걷힌다.
- 바탕화면 쪽 자바 다리는 이제 읽기 전용이 아니다. 같은 날 먼저 병합된 v1.3.181(PR #414, Codex)이 `publish(stamp, json)`을 더했다 — 설치된 바탕화면이 보이고 앱이 떠나 있는 동안 흐른 숲을 저장으로 넘기는 길이다. 받는 쪽(`ForestSaveQueue.publish`)은 지금 보이는 설치 표면인지, 앱이 저장을 쥐고 있지 않은지, 페이지가 든 세대 표식이 지금 것과 같은지를 한 잠금 안에서 확인하고, 쓰기 전에 크기 상한과 `schema` 값을 본다(`writeState`). 미리보기와 앱이 돌아온 뒤의 틱은 받지 않는다. 앱 본체 다리에는 `takeWallpaper`·`leaveForest`가 늘었다. 이 문서의 아래 절들이 "읽기만"이라고 적은 것은 v1.3.180까지의 이야기다.
- 이 버전(v1.3.182)은 그 위에 진입 전환을 얹었을 뿐 `publish` 경로를 고치지 않았다. 앱이 넘겨받는 숲은 `F.migrate`·`F.valid`를 거친다(#414의 `nativeResume`).
- v1.3.175의 코드 스캐닝 경고 2건(WebView의 자바스크립트 실행, 자바 다리)은 그대로 열려 있다. **CodeQL 통과로 적지 않는다.**

---

# 바탕화면 워커와 렌더러 회수 · 2026-12-22 KST (v1.3.179)

- 바탕화면 페이지가 같은 출처의 워커(`wallpaper-sim.js`)를 하나 띄워 숲 계산을 맡긴다. 워커는 번들 엔진 스크립트만 싣는다(받은 이름 가운데 `[a-z0-9-]+\.js` 꼴만). 저장도 자바 다리도 닿지 않는다 — 다리는 페이지에만 있고 워커에는 넘기지 않는다. 페이지의 CSP(`script-src 'self'`)와 서비스의 자산 제공 규칙(번들 자산만)은 그대로다.
- 바탕화면 쪽 자바 다리는 여전히 읽기 셋(`read`·`stamp`·`view`)뿐이다. WebView는 서비스에 하나로 줄었다(전에는 엔진마다 하나).
- 앱 본체와 바탕화면 WebView에 `onRenderProcessGone`을 넣었다. 렌더러가 회수되면 앱은 화면을 다시 만들고 바탕화면은 다음에 새로 띄운다. 저장은 건드리지 않는다.
- v1.3.175의 코드 스캐닝 경고 2건(WebView의 자바스크립트 실행, 자바 다리)은 그대로 열려 있다. **CodeQL 통과로 적지 않는다.**

---

# 바탕화면 구도와 진입 · 2026-12-22 KST (v1.3.177)

- 바탕화면 WebView의 자바 다리에 읽기 메서드 `view`(앱에서 고른 구도 글)가 하나 늘었다. 여전히 쓰는 메서드는 없다. v1.3.175의 코드 스캐닝 경고 2건(WebView의 자바스크립트 실행, 자바 다리)은 같은 이유로 그대로 남는다. **CodeQL 통과로 적지 않는다.**
- 앱 본체 다리에 `wallpaperView`·`setWallpaperView`·`entryView`가 늘었다. 구도는 앱 전용 `SharedPreferences`의 400자 이하 글 하나이고, 읽는 쪽(바탕화면 페이지와 앱)이 숫자와 범위를 다시 확인한다. 저장 파일에는 들어가지 않는다.
- 바탕화면에서 앱을 열 때 넘기는 구도는 같은 프로세스의 정적 필드로 건넨다(인텐트 extra가 아니다). 서비스는 페이지가 준 값이 숫자로만 된 짧고 평평한 객체일 때만 넘기고(`framing`), 15초가 지나면 버린다. 앱은 그 값으로 카메라만 옮긴다.
- 런처가 알려 주는 톡 치기 좌표와 홈 화면 넘김 값은 숫자로만 페이지에 넘어간다. 새 권한은 없다.

# 바탕화면 WebView · 2026-12-22 KST (v1.3.175)

- 라이브 월페이퍼(`ForestWallpaperService`)가 WebView를 하나 더 만든다. PR [#408](https://github.com/sia080808-lgtm/Forest-of-Space/pull/408)의 CodeQL 분석 작업 3종은 success였고, 코드 스캐닝 결과는 **새 경고 2건(high)** 을 냈다: `JavaScript execution enabled in WebView`, `JavaScript interface to Java object added in Android WebView`. 둘 다 이 WebView가 번들 게임을 돌리려면 있어야 하는 설정이라 없애지 못했다. 앱 본체의 WebView(`MainActivity`)와 같은 종류다. **CodeQL 통과로 적지 않는다.**
- 막아 둔 것: 번들 자산(`https://appassets.androidplatform.net/`)만 돌려주고 그 밖의 요청은 빈 응답, 탐색 거부, 파일·콘텐츠 URL 접근 끔, mixed content 차단, 앱과 같은 CSP. 자바 쪽 다리는 `read`(저장 글)·`stamp`(저장 시각) 둘뿐이고 쓰는 메서드가 없다. 서비스는 `BIND_WALLPAPER` 권한으로 시스템만 붙을 수 있다. 새 권한 없음.
- 같은 PR의 품질 경고 2건(테스트 파일의 연산자 띄어쓰기, 안 쓰는 변수)은 고쳤다.

# 검사 기록 · 2026-11-15 KST

## CodeQL 재실행 · 2026-11-17 KST (저장소 공개 전환 후)

- 사용자가 저장소를 공개로 전환한 뒤 PR [#7](https://github.com/sia080808-lgtm/Forest-of-Space/pull/7)의 실패한 CodeQL 작업을 재실행했다: https://github.com/sia080808-lgtm/Forest-of-Space/actions/runs/44032888677 (attempt 2, 커밋 `276db4e5c6bbaa161e7ffd91e4122fd8d391d4f0`).
- `Analyze (javascript-typescript)`·`Analyze (python)`: success, 결과 등록됨. 이전의 `Code scanning is not enabled` 구성 오류는 해소.
- PR 신규 경고 2건(note): `docs/planning-v2.22/build.py`의 미사용 import(`shutil`·`hashlib`, `Table`·`TableStyle`). 같은 PR에서 제거.
- `Analyze (java-kotlin)`: 기록 시점 분석 중. 최종 결과는 PR 체크와 Security 탭을 따른다. 이 기록만으로 전체 취약점 0건을 주장하지 않는다.
- 공개 전환 전 확인: Git 현재 파일과 전체 이력에 서명 키(.jks/.keystore/.p12/.pem/.key)·`.env` 파일 없음.

## 완료한 검사

- Android manifest: 인터넷/위치/파일 전체 접근/오버레이 권한 없음.
- WebView: 앱에 포함된 `https://appassets.androidplatform.net/` 자산만 반환. 외부 탐색 거부, 파일 URL/콘텐츠 URL 접근 끔, mixed content 차단.
- HTML CSP: 스크립트/그림/폰트는 자기 출처, 임의 프레임·object·form 제출 없음.
- 가져온 별명과 기록은 HTML로 표시 전 escape. 개체 ID는 영숫자/대시/밑줄만 허용. 임의 평가 함수 없음.
- 백업: 16MiB 상한, 스키마/버전/수치/중복 ID/목적지 참조/용량/좌표 검증 후 적용. 임의 파일 경로 대신 Android SAF 선택 파일만 처리.
- 중요 변경: 성공한 원자 저장 이후 화면에 반영. 기존 상태는 저장 실패 시 유지.
- 서명 키/비밀번호·사용자 저장 데이터는 소스/검사 로그/배포 ZIP에 포함하지 않음.

위 항목은 구현 검토 및 테스트 범위이며 보안 취약점이 전혀 없음을 보증하지 않습니다.

## CodeQL: 실행됨, 결과 등록 차단 — 통과 아님 (2026-11-15 기록, 아래 2026-11-17 재실행으로 등록 해소)

2026-11-15 KST 실제 GitHub Actions 실행:
- 소스 커밋: `ba15da807e57946210962a303e5ce54390b92d59`.
- 기능 검사(push): https://github.com/sia080808-lgtm/Forest-of-Space/actions/runs/43613913528 — 26개 및 JavaScript 문법 검사 통과.
- 기능 검사(PR #1): https://github.com/sia080808-lgtm/Forest-of-Space/actions/runs/43613928562 — 통과.
- CodeQL(push): https://github.com/sia080808-lgtm/Forest-of-Space/actions/runs/43613913499
- CodeQL(PR #1): https://github.com/sia080808-lgtm/Forest-of-Space/actions/runs/43613928567

JavaScript/TypeScript와 Python 작업 로그에서 분석 결과의 SARIF 생성을 확인했지만, GitHub 결과 등록 단계가 다음 오류로 실패했습니다: `Code scanning is not enabled for this repository`. 작업 상태는 `configuration error`였습니다. Java/Kotlin 작업도 구성·실행했으며 이 기록 시점에는 분석 중입니다. 전체 CodeQL 통과 또는 취약점 0건으로 간주하지 않습니다. 스캔 결과 등록과 전체 결과 확인은 아직 완료되지 않았습니다.

이전 저장소 Security 화면에는 `Code scanning alerts • Disabled — Advanced Security is only available for Organizations`가 표시됐습니다. 현재 개인 비공개 저장소의 기능/라이선스 문제를 해결한 뒤 전체 작업을 다시 실행하고 실제 결과를 확인해야 합니다. 공개 전환·조직 이전·유료 보안 기능 구매는 수행하지 않았습니다. 실패한 검사를 숨기거나 성공 처리하도록 workflow를 변경하지 않았습니다.

## 원격 업로드 권한

2026-11-15 KST 재개 시 `sia080808-lgtm/Forest-of-Space`의 읽기·쓰기 접근이 정상임을 확인했습니다. 이전의 404 접근 차단은 해소됐습니다. 기존 다른 저장소의 접근 범위는 변경하지 않았습니다.

최초 이미지 blob 업로드는 자동 승인 심사에서 파일 전송의 명시적 승인 부족을 이유로 거절됐습니다. 사용자가 이어서 “소스와 에셋을 해당 저장소에 전송하도록 승인”하였고, 이를 근거로 소스·이미지·폰트·기준 명세서·검사 설정 43개 파일의 업로드를 진행했습니다. APK와 서명 비밀은 Git에 포함하지 않습니다.

검사 근거:
- https://developer.android.com/develop/ui/views/layout/webapps/load-local-content
- https://github.com/github/codeql-action/blob/main/README.md
- https://docs.github.com/en/code-security/reference/code-scanning/workflow-configuration-options

## 0.4.0

로컬 기능 검사 40개, DOM 입력 하네스, Android 빌드/서명/정렬, 이전 인증서 일치와 APK 자산 일치 검사를 수행했다. 전체 브라우저와 Android 실기기 검수는 미수행이다. 사용자가 변경 파일 50개(음원 17개 포함)의 업로드와 검사 후 main 반영을 명시적으로 승인했다. 이번 커밋의 기능 CI/CodeQL 결과는 해당 PR 검사에서 각각 확인한다. 기존 main의 CodeQL 실행 43616879557은 failure이며 이를 새 버전 통과로 사용하지 않는다.

## 0.4.1
렌더링/급수음 회귀 검사 포함 로컬 44개와 DOM 하네스 통과. 새 커밋의 CodeQL은 GitHub Actions에서 별도 확인한다. Android 실기기/전체 브라우저 검사는 미수행.
