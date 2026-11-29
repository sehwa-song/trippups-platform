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
