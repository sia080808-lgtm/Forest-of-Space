# 여백의 숲 · 지역 그래픽 검수

한 장면의 분위기는 색, 재질, 그림자에 반영한다. 캐릭터가 밟는 땅에 수평선, 하늘, 정면에서 본 숲, 실제 길과 다른 길을 그리지 않는다. 사진 한 장이 자연스러워도, 한 칸 옆으로 옮겨 보았을 때 지면이 끊기면 배포를 보류한다.

## 배포 전 확인할 장면

| 범위 | 검수 도구의 장면 이름 | 통과 기준 |
| --- | --- | --- |
| 억새숲 | `summerField` · `fieldPan` · `meadowClose` · `fieldMax` | 여름과 가을 해질녘에 오솔길이 돌문 안팎으로 이어진다. 돌탑 뒤에도 지면이 보인다. |
| 돌문 | `gate` · `gateMoved` · `gateStored` | 돌문을 옮기거나 보관해도 지형과 햇빛은 고정된다. 기둥에 닿는 그림자, 주변 풀과 실제 재배치만 따라간다. |
| 그늘 대숲 | `summerGrove` · `springWide` · `springMid` · `groveMax` | 물받이를 길 중앙으로 옮기고 뒤집어 본다. 물받이 두 부분이 땅에 닿고, 별도 숲이나 사각 경계가 보이지 않는다. |
| 대숲 쉼터 | `seats` · `seatsMoved` · `seatsStored` | 두 쉼터를 옮기고 보관한다. 빈자리와 새 자리의 그림자를 확인한다. 대숲 바깥으로 옮겨도 화면 배율에 따라 그림자가 사라지지 않는다. |
| 시냇가 | `creek` · `creekIce` | 물길 위로 봄 지면 장식이 번지지 않는다. 양쪽 제방과 징검다리, 얼음 경계를 본다. |
| 호수 | `lake` · `lakeNight` | 수면의 반사를 확인한다. 달이 위로 사라져도 화면에 남은 잔물결이 갑자기 꺼지지 않아야 한다. |
| 남쪽 숲 | `south` · `southPreview` · `southPlaced` | 쉼터 이동 미리보기부터 확정까지 풀과 꽃이 따라간다. 산벚나무의 가지와 꽃은 같은 방향으로 흔들린다. |
| 이동과 가림 | `walkField` · `walkGrove` | 테스트 저장에서 친구를 옮기고 돌문과 대숲을 가로지르는 각 걸음을 렌더링한다. 실제 걷기 경로가 막히거나 캐릭터의 선택 영역이 사라지면 실패한다. |

## 비교 순서

1. **기준 화면을 고정한다.** 배포 커밋, 화면 크기, 저장 상태, 날씨, 시간, 카메라 중심과 배율을 기록한다. 같은 지역 배치를 재현한 테스트 저장에서 두 버전을 시작한다. 원본 휴대폰 캡처는 구도 참고용으로만 사용한다.
2. **먼 거리부터 본다.** 여름 첫날 맑은 낮에 손으로 축소한 화면과 세로 지도 보기를 비교한다. 다음으로 중간 거리와 가까운 화면을 본다. UI가 열린 일반 월드에서 친구, 길, 장식, 지형의 순서를 바꾸지 않는다.
3. **조건을 바꾼다.** 여름 첫날 해질녘을 기준으로 먼저 본다. 가을 노을의 돌문과 여름 아침 대숲에서도 같은 지면이 이어져야 한다. 계절별 근접 화면으로 여름 낮의 원경 검수를 대체하지 않는다. 비, 밤, 눈이 쌓인 겨울에는 해와 그림자, 설면의 경계를 본다.
4. **움직이며 확인한다.** 같은 저장에서 1배속으로 두 버전을 각각 실행한다. 그리기 시간과 실제 프레임 간격을 구분하고, 10초 이후 밀림과 품질 자동 조절을 함께 기록한다. 움직이는 친구와 닿는 풀, 바람, 오솔길 주변 가림을 확인한다.
5. **한 지역씩 판정한다.** 전후 화면과 남은 차이를 남긴다. 재현 가능한 결함은 테스트에 추가한다. 배포 전에는 Android에서 같은 두 거리와 드래그, 배치, 장시간 플레이를 별도로 확인한다.

## 배포본과 수정본 비교 방법

기준은 v1.3.169의 4b94619fc563bf8a4d4f3881a2f312b4a18d4ed4다. 시드 17에서 두 지역과 연결된 땅을 열고 실제 배치 기능으로 징검다리, 나무, 쉼터, 돌탑과 모듈 길을 놓는다. 사용자 저장 파일은 포함하지 않는다. 같은 저장 생성기와 기준 엔진을 전후 실행에 모두 쓴다.

Node와 Playwright Chromium이 필요하다. 별도 검수 폴더에 Playwright를 설치할 수 있다. 이미 설치했다면 NODE_PATH와 필요시 CHROMIUM_PATH만 지정한다. 저장소 루트에서 실행한다.

```sh
npm ci --ignore-scripts
mkdir -p build/landscape
npm install --prefix build/landscape playwright
build/landscape/node_modules/.bin/playwright install chromium
export NODE_PATH="$PWD/build/landscape/node_modules"
git archive 4b94619fc563bf8a4d4f3881a2f312b4a18d4ed4 app/src/main/assets/web | tar -x -C build/landscape
export SOURCE="$PWD/build/landscape/app/src/main/assets/web"
WEB="$SOURCE" node tools/landscape-review.cjs build/landscape/old
node tools/landscape-review.cjs build/landscape/new
WEB="$SOURCE" node tools/landscape-review.cjs build/landscape/old-play --live fieldPan grovePan
node tools/landscape-review.cjs build/landscape/new-play --live fieldPan grovePan
node --test tests/forest/{meadow-composition,bamboo-composition,ground-projection,regional-art,camera,render}.test.cjs
```

- 출력 폴더 뒤에 `meadow bamboo` 같은 장면 이름을 쓰면 선택한 화면만 만든다. 고정 비교는 장면마다 별도 브라우저 컨텍스트에서 렌더링한다. 테스트 서버가 앱 진입점에 접근 코드를 넣고 시간과 그림 위상을 고정한다. 앱 배포 파일에는 이 코드가 들어가지 않는다.
- 게임 영역은 386 × 588 CSS 픽셀이다. 원경은 카메라의 최소 배율 약 0.282, 가로 중심 1.525, 세로 중심 3.330 또는 −1.740이다. 중간 배율은 0.6이다. 세로 지도 보기와 손으로 축소한 화면은 같은 바탕을 공유한다.
- `--live`는 같은 조건으로 만든 저장에서 시작해 일반 월드의 시계와 장면을 그대로 돌린다. 중앙 위치를 맞춘 후 1.6초 대기하고 15초 동안 측정한다. 캡처는 측정 후에 한다. 두 판을 동시에 측정하지 않는다.
- `review.json`의 drawMs는 자바스크립트 그리기 호출 시간, intervalMs는 그리기 시작 사이의 간격이다. 순서대로 중앙값, 95백분위, 최댓값을 밀리초로 기록한다. over100은 100ms 초과 간격의 횟수, lite는 측정 종료 시 장식 축소 상태다. 이 값은 동일 환경에서 변화 방향을 보는 참고치다. Android 기기별 체감 성능은 따로 확인한다.

## 판정 기록

- 배포 커밋과 수정 커밋, 저장 시드, 기기 또는 브라우저와 시간대, 전후 캡처의 위치를 인수인계에 남긴다. 사용자에게서 받은 스크린샷은 배치 참고용이다. 재현되지 않은 차이를 기록한다.
- `walkField`와 `walkGrove`는 이동 함수로 경로를 지정해 그리는 검사다. 자율 행동과 1배속의 체감은 `--live`로 따로 확인한다.
- `meadow-composition`은 지면 고정, 야생 억새 윤곽 7종, 직접 심은 풀과 새순 보존, 노을 배율 전환 때의 농도를 검사한다. `bamboo-composition`은 실제 굽이의 명도, 지면 레이어 범위, 날씨와 쉼터 그림자를 검사한다. `ground-projection`은 남쪽 숲 미리보기 취소, 하천 경계, 달빛의 끝부분을 검사한다.
- 테스트를 통과해도 전후 화면에 끊긴 길, 공중에 뜬 장식, 시점 전환이나 이동 중 잔상이 있으면 해당 장면을 다시 고친다. 단일 근접 캡처로 검수를 끝내지 않는다.

## 일출과 일몰 검수

위의 Playwright 실행 환경에서 다음 명령을 쓴다.

```sh
node tools/landscape-review.cjs build/landscape/solar --cycle
node tools/landscape-review.cjs build/landscape/solar-live --live grovePan fieldPan
node --test tests/forest/{solar-clock,solar-water,meadow-composition,bamboo-composition,ground-projection}.test.cjs
```

- `--cycle`은 같은 브라우저 탭에서 시드 17의 검수용 저장과 카메라를 고정해 40장을 만든다. 여섯 지역과 억새숲·대숲 전경 각 5장이다. 맑음, 여름 2일째로 맞추고 남쪽 숲은 산벚꽃을 볼 수 있게 봄 2일째를 쓴다.
- 하루 1,200초 중 새벽 1,170초, 아침 60초, 한낮 300초, 해질녘 553초, 밤 750초를 사용한다. 그림자 방향은 아침에 오른쪽, 노을에 왼쪽이고 한낮에 가장 짧다. 돌문 기둥, 쉼터, 나무 밑동에서 그림자 시작점이 떨어지지 않는지 본다. 시냇가의 반짝임은 물 안에서만 보여야 한다.
- `gateMoved`, `seatsMoved`, `creekIce`, `meadowRain`, `bambooRain`으로 배치 변경과 날씨를 점검한다. 실제 플레이 성능은 별도 `--live` 실행으로 측정한다. 구도를 고정한 촬영 결과에서 프레임 속도를 추정하지 않는다.

## 억새숲의 저녁 재검수

직전 일출·일몰 검수본과 현재 검수본을 비교한다. 두 버전의 웹 경로를 구분하고 같은 SOURCE와 Chromium 실행 파일을 지정한다. BASELINE_WEB에는 비교 대상인 직전 검수본의 웹 경로를 지정한다. 다른 촬영이나 테스트와 동시에 측정하지 않는다.

```sh
export SAMPLE_MS=30000
node tools/landscape-review.cjs build/landscape/current-1 --live fieldPan
WEB="$BASELINE_WEB" node tools/landscape-review.cjs build/landscape/previous-1 --live fieldPan
WEB="$BASELINE_WEB" node tools/landscape-review.cjs build/landscape/previous-2 --live fieldPan
node tools/landscape-review.cjs build/landscape/current-2 --live fieldPan
node tools/landscape-review.cjs build/landscape/checks --cycle walkField walkGrove gateMoved seatsMoved creekIce meadowRain bambooRain
```

- 각 실행은 1배속으로 진입해 1.6초 후부터 프레임 간격을 기록한다. SAMPLE_MS 기본값은 15,000이며 10,000~180,000 사이의 정수를 받는다. 고정된 카메라에서 월드와 게임 시계는 계속 움직인다.
- pixelWidth와 pixelHeight는 게임 캔버스의 실제 픽셀 수다. 합산 FPS는 전체 intervals를 전체 durationMs로 나누고 1,000을 곱한다. over100은 100ms를 넘은 프레임 간격 수이고 late100은 그중 첫 프레임 이후 10초 이상 지난 시점에 끝난 간격 수다. drawOver100은 그리기 호출 자체가 100ms를 넘은 횟수다. 실제 화면 표시 시간과 구분해서 본다.
- 배율 0.65에서 억새숲 안쪽을 보다가 물가로 이동하고, 가까이와 멀리에서 같은 돌문과 풀 밑동을 비교한다. 시냇물 편집, 쉼터 이동, 바닥과 눈의 경계에서 빛이나 물의 일부가 사라지지 않는지 확인한다. 계절 전환 중에는 두 고사리 테두리의 농도를 유지하고, 카메라를 움직이거나 설정에서 테두리를 껐을 때 잔상이 사라져야 한다.

검수용 저장에 있는 첫 친구를 억새숲 돌문 앞과 대숲 오솔길에 이동시켜 가까이에서 다섯 시간대를 확인하려면 아래 명령을 쓴다. 캐릭터는 게임의 배치 명령으로 이동한다. 열 장에서 친구의 터치 대상이 존재하는지도 확인한다.

```sh
node tools/landscape-review.cjs build/landscape/friends --friends
```

## 물가와 밤의 추가 확인

- 호숫가를 확대하고 좌우로 천천히 움직인다. 버드나무 근처의 돌과 고사리가 화면 경계에서 갑자기 사라지지 않는지 확인한다. 노을의 밝은 부분이 물 위에서 끊어져 보여야 한다.
- 남쪽 숲에서는 산벚나무 두 그루를 옮긴 뒤 앞쪽 풀밭의 꽃잎과 그늘을 확인한다. 나무를 치운 자리에 그늘이 남거나 시냇물 위에 풀이 생기지 않아야 한다.
- 돌문과 대숲에서 밤에 머리잎과 발밑을 비교한다. 기기 성능이 낮을 때는 근접 화면에만 잎 끝의 빛을 남기므로 거리별로 확인한다.
- 화면 밖의 장식과 샘을 생략하는 변경을 검수할 때는 같은 카메라로 다시 캡처해 지형을 대조한다. 친구의 방향과 말풍선 위치는 달라질 수 있다. 화면 밖과 안을 오갈 때 가려지는 순서와 터치 가능 여부도 확인한다.
- 억새숲 성능 기록에는 시작 직후의 긴 프레임도 포함한다. 10초 이후의 지연은 별도로 기록하고 30초 전체 횟수와 함께 본다. 그림이 고정된 장면과 일반 플레이의 결과를 구분한다.
