# TripPups

## 개발 서버 실행

Windows PowerShell 터미널을 두 개 열고 각각 프로젝트 루트에서 시작합니다.

### 프런트엔드

```powershell
Set-Location frontend
npm.cmd run dev
```

처음 실행할 때는 `frontend` 폴더에서 `npm.cmd ci`로 의존성을 설치합니다. 기본 주소는 `http://localhost:5173/`입니다.

### 백엔드

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

처음 실행할 때는 `backend` 폴더에서 가상환경을 만들고 의존성을 설치합니다.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

서버 실행 후 `http://127.0.0.1:8000/health`에서 상태를 확인할 수 있습니다.

## 축제 지도 설정

1. Google Cloud 프로젝트에 결제를 연결하고 **Maps JavaScript API**를 활성화합니다.
2. **Google Maps Platform → Map Management**에서 지도 유형이 **JavaScript**인 Map ID를 생성합니다. [Map ID 설정 문서](https://developers.google.com/maps/documentation/javascript/map-ids/get-map-id)
3. **API 및 서비스 → 사용자 인증 정보**에서 브라우저용 API 키를 준비합니다. 애플리케이션 제한을 **웹사이트(HTTP 리퍼러)**로 지정하고 `http://localhost:5173/*`과 실제 배포 도메인만 허용합니다. 로컬에서 `127.0.0.1`을 사용한다면 `http://127.0.0.1:5173/*`도 등록합니다. API 제한은 **Maps JavaScript API**로 지정합니다. [Google Maps 키 제한 문서](https://developers.google.com/maps/api-security-best-practices)
4. `frontend/.env.example`을 `frontend/.env.local`로 복사해 `VITE_GOOGLE_MAPS_API_KEY`와 `VITE_GOOGLE_MAPS_MAP_ID`를 채우고 Vite를 다시 실행합니다. `VITE_` 값은 브라우저에 전달되므로 웹사이트 및 API 제한이 적용된 브라우저 키를 사용합니다.

프런트엔드와 백엔드를 실행한 뒤 **여행지 탐색 → 축제 지도**를 엽니다. 설정 전에도 지역 지도와 축제 목록을 사용할 수 있습니다.

## 여행지 스와이프

- 공공데이터포털에서 한국관광공사 국문 관광정보 서비스(15101578)의 활용 승인을 받고 `backend/.env`의 `TOUR_API_SERVICE_KEY`에 승인된 키를 추가합니다. 축제용 `DATA_GO_KR_SERVICE_KEY`는 기존 축제 API에서 사용합니다. [한국관광공사 TourAPI](https://www.data.go.kr/data/15101578/openapi.do)
- 계정별 저장을 사용하려면 Firebase Authentication 이메일/비밀번호 로그인과 Cloud Firestore를 설정합니다. 웹 앱 환경 변수와 규칙 적용 방법은 [Firebase 설정](./firebase/README.md)에 정리되어 있습니다.
- **스와이프**(`/swipe`)에서 지역과 카테고리가 담긴 여행지 카드를 둘러볼 수 있습니다. 로그인한 사용자의 선택은 자동 저장되며, 관심 여행지는 `/saved`에서 확인합니다. 게스트는 미리보기를 사용할 수 있습니다.

| API | 요청과 응답 |
| --- | --- |
| `GET /api/destinations` | `page`와 선택적인 반복 `category` 파라미터를 받습니다. `items`와 `nextPage`를 반환하며 전체 요청은 여섯 카테고리에서 한 장씩 번갈아 제공합니다. |
| `GET /api/destinations/{id}` | TourAPI 콘텐츠 ID로 `description`을 조회합니다. |

목록 카테고리 값은 `nature`, `culture`, `food`, `festival`, `activity`, `local`입니다. TourAPI 키가 없거나 활용 승인이 필요하면 API가 HTTP 503과 설정 안내를 반환합니다.

## 내 여행과 디자인 패턴

로그인 후 `/trips`에서 지역·기간·예산·스타일을 입력해 일정을 만들고 저장·수정·삭제합니다. 일정 편집은 장소·순서·시각·이름 변경의 실행 취소와 다시 실행을 지원합니다. 이력은 현재 편집 세션에 최대 50개를 보관하며 저장·다른 일정 열기·재생성 시 초기화합니다.

실제 기능에 적용한 패턴은 Strategy, Adapter, Facade, Builder, Command, Memento, Observer, Proxy의 8종입니다. [패턴별 구조·코드와 선택 이유](./docs/design-patterns/index.md), [검증 결과와 다음 단계](./docs/verification/design-patterns.md)를 참고합니다.

## 테스트와 빌드

프런트엔드는 Node.js 24.12 이상을 사용합니다. `frontend/`에서 실행합니다.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
```

백엔드는 가상환경과 의존성을 준비한 후 `backend/`에서 실행합니다.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

자동화 테스트는 외부 서비스의 가짜 응답을 사용합니다. 실제 로그인·저장·Security Rules와 배포 환경의 검증은 별도로 수행합니다. 샘플 데이터로 일정 편집 화면만 확인하려면 개발 서버에서 `/tests/trip-editor.html`을 엽니다. 이 개발용 페이지는 제품 빌드에 포함되지 않습니다.

GitHub Actions는 push와 Pull Request에서 테스트·빌드를 실행하도록 설정했습니다. 실행 결과는 저장소의 Actions에서 확인합니다.

Firebase 권한·저장 검증은 Java 21 이상을 준비한 뒤 `frontend/`에서 `npm.cmd run test:firebase`로 실행합니다. 로컬 Auth·Firestore Emulator를 시작하고 테스트 후 종료합니다. 제품 화면의 로컬 가입·저장·재로그인 및 실패·충돌 재현 방법은 [Firebase 검증 기록](./docs/verification/firebase.md)에 정리했습니다. `npm.cmd run dev:emulator`는 `.env.local`을 변경하지 않는 별도의 demo 설정입니다.
