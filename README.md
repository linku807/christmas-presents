# Winter Craft Tree

Minecraft 크리스마스 선물 교환을 테마로 만든 정적 웹 앱입니다. 트리와 겨울 풍경을 중심으로, 사용자가 선물 상자를 채워 다른 데모 계정에 보내고 받은 선물을 카드처럼 열어볼 수 있습니다.

## 주요 기능

- 데모 계정 로그인과 계정 전환
- 메시지, Minecraft 아이템, 사진, 오디오를 담는 27칸 선물 상자
- 아이템 검색·분류·페이지 탐색
- 이미지 및 오디오 파일 첨부, 마이크 오디오 녹음
- 받은 선물 확인, 새 선물 표시, 카드 순차 공개와 드래그 탐색
- 사진 확대 보기와 오디오 재생
- 온라인 CDN 아이콘과 오프라인 스프라이트 시트 비교 페이지

## 화면

`index.html`은 메인 앱이고 `compare.html`은 온라인·오프라인 아이템 아이콘 비교 화면입니다. 메인 화면은 `assets/background.png`를 배경으로 사용합니다.

## 데모 계정

모든 계정의 비밀번호는 `1234`입니다.

| 아이디 | 표시 이름 |
| --- | --- |
| `admin` | 산타 관리자 |
| `steve` | 스티브 |
| `alex` | 알렉스 |
| `creeper` | 크리퍼 |
| `enderman` | 엔더맨 |
| `villager` | 주민 |
| `fox` | 북극여우 |
| `bee` | 꿀벌 |
| `allay` | 알레이 |

로그인 화면에서 `admin`, `steve`, `alex`는 빠른 로그인 버튼으로 선택할 수 있습니다. 나머지 계정은 아이디와 비밀번호를 직접 입력합니다.

## 로컬에서 보기

간단한 정적 서버로 프로젝트 루트에서 실행합니다.

```bash
python -m http.server 8000
```

그 다음 `http://localhost:8000/`을 엽니다. 오디오 녹음 기능은 브라우저의 마이크 권한이 필요합니다. HTTPS인 GitHub Pages와 localhost는 브라우저가 일반적으로 허용하는 보안 컨텍스트입니다.

## GitHub Pages 배포

`.github/workflows/pages.yml`은 `main` 브랜치에 push하거나 Actions 탭에서 수동 실행할 때 정적 사이트를 배포합니다. 빌드 과정 없이 `index.html`, `compare.html`, `css/`, `js/`, `assets/`를 Pages 아티팩트로 올립니다.

프로젝트는 현재 정적 파일만으로 실행되므로 사이트 배포에 Node.js나 프런트엔드 빌드 단계가 필요하지 않습니다. 폴더를 GitHub에 처음 올리는 경우, 먼저 빈 GitHub 저장소를 만든 다음 프로젝트 폴더에서 다음처럼 연결합니다.

```bash
git init -b main
git add .
git commit -m "Prepare GitHub Pages deployment"
git remote add origin https://github.com/<사용자명>/<저장소명>.git
git push -u origin main
```

1. 기본 브랜치가 `main`이 아니라면 `pages.yml`의 브랜치 이름을 바꿉니다.
2. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
3. **Actions** 탭에서 `Deploy static site to GitHub Pages` 실행을 확인합니다. 완료되면 배포 작업의 환경 링크 또는 **Settings → Pages**에서 사이트 주소를 확인할 수 있습니다.

저장소 이름이 `winter-craft-tree`인 경우 주소 형식은 `https://<GitHub 사용자명>.github.io/winter-craft-tree/`입니다. 실제 주소는 계정과 저장소 설정에 따라 달라집니다.

## 데이터 저장과 배포 범위

현재 API는 `js/api.js`의 Mock 구현입니다. 서버나 계정 인증 서비스는 연결되어 있지 않습니다.

- 로그인 세션은 브라우저 `sessionStorage`에 저장됩니다.
- 선물 데이터는 브라우저 `localStorage`에 저장됩니다.
- 따라서 선물은 같은 브라우저 프로필 안에서만 공유되고, 사이트 방문자 간 또는 기기 간 동기화되지 않습니다.
- 브라우저 저장 공간을 지우면 저장된 선물이 없어집니다. 사진과 오디오는 데이터 URL로 저장되어 저장 공간을 빠르게 사용할 수 있습니다.
- 데모 계정과 공통 비밀번호는 공개되어 있으므로 실제 개인정보나 민감한 파일을 입력하지 마세요.

GitHub Pages 배포는 앱 파일을 정적으로 공개할 뿐, 백엔드나 데이터베이스를 만들지 않습니다. 여러 사용자가 실제로 선물을 주고받으려면 서버/API와 안전한 인증이 별도로 필요합니다.

## 아이템 데이터와 에셋

메인 화면은 `js/mc-items-offline.js`와 `assets/mc-sprite.png`의 Minecraft 1.21.4 카탈로그를 사용합니다. 현재 1,384개 아이템 항목이 있으며, 그중 1,281개는 개별 원본 텍스처를 스프라이트 시트에 넣었습니다. 단독 텍스처가 없는 103개 항목은 가까운 아이콘을 대체로 사용합니다. 아이템 목록은 54개씩 페이지로 표시됩니다.

`compare.html`은 `js/mc-items-online.js`의 CDN 이미지와 오프라인 스프라이트를 나란히 보여줍니다. 온라인 비교는 인터넷 연결이 필요하고, CDN 이미지가 로드되지 않으면 오프라인 아이콘을 대체 표시합니다.

### 아이템 에셋 다시 만들기

에셋 생성 스크립트에는 Python 3.10 이상과 Pillow가 필요합니다.

```bash
python -m pip install -r requirements.txt
python scripts/build_mc_assets.py
```

기본 실행은 Minecraft 데이터와 텍스처를 인터넷에서 가져와 `js/mc-items-online.js`, `js/mc-items-offline.js`, `assets/mc-sprite.png`를 다시 만듭니다. 로컬 Minecraft JAR에서 데이터와 텍스처를 읽으려면 다음처럼 실행합니다.

```bash
python scripts/build_mc_assets.py --jar "C:/path/to/1.21.4.jar"
```

기본 데이터 출처는 스크립트에 지정된 PrismarineJS 및 mcasset.cloud입니다. 프로젝트의 기존 생성 에셋은 배포에 포함되므로 웹 방문자는 별도 빌드 도구 없이 사용할 수 있습니다.

## 프로젝트 구조

```text
index.html                    메인 앱 화면
compare.html                  아이템 아이콘 방식 비교 화면
css/style.css                 메인 앱 스타일
css/compare.css               비교 페이지 스타일
js/app.js                     메인 화면 동작과 UI 상태
js/api.js                     브라우저 저장소 기반 Mock API와 데모 데이터
js/mc-items.js                기존 아이콘 카탈로그와 공통 선물 아이콘
js/mc-items-online.js         CDN 기반 생성 아이템 목록
js/mc-items-offline.js        오프라인 스프라이트 좌표와 아이템 목록
js/compare.js                 비교 화면 검색·페이지·아이콘 렌더링
assets/                       배경, 버튼, 스프라이트 이미지
scripts/build_mc_assets.py    Minecraft 아이템 에셋 생성 도구
TODO.md                       남은 3D 아이템 렌더링 작업
requirements.txt              Python 에셋 빌더 의존성
.nojekyll                     Pages에서 정적 파일 직접 제공
.github/workflows/pages.yml   GitHub Pages 자동 배포 설정
```

## 현재 상태와 남은 작업

- 정적 사이트 파일과 GitHub Pages 자동 배포 워크플로를 준비했습니다.
- 실제 백엔드 연결은 아직 없습니다. `js/api.js`는 테스트용 Mock API입니다.
- 아이템 이미지는 게임 내 GUI 모델 렌더 결과가 아니라 텍스처 기반 2D 아이콘입니다. 게임과 같은 모델·GUI 변환·색조 적용 렌더링은 [TODO.md](TODO.md)에 기록되어 있습니다.
- 자동화 테스트나 브라우저별 시각 검증은 구성되어 있지 않습니다.
