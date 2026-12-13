# 맞춤 여행 추천과 일정 관리

홈의 내 여행 카드는 로그인 보호 경로 `/trips`로 연결된다. 탐색 화면은 전국문화축제 데이터와 지도를 사용한다. 스와이프가 사용하는 한국관광공사 TourAPI 여행지에는 콘텐츠 ID, 카테고리, 지역, 주소, 좌표가 있다. 여행 계획은 TourAPI 연동과 좌표 정규화 코드를 재사용한다. [한국관광공사 국문 관광정보 서비스](https://www.data.go.kr/data/15101578/openapi.do)

`AuthProvider`가 로그인 상태를 제공한다. `ProfileProvider`는 `users/{uid}.travelInterests`를 읽고, 이 필드는 프로필 최초 생성 시 기존 `travelPreferences/main` 값으로 채워질 수 있다. 관심 여행지는 `travelChoices`의 `interested` 상태만 사용한다.

## 구성도

```mermaid
flowchart LR
    UI["내 여행 화면"] --> Auth["Firebase Authentication / AuthProvider"]
    UI --> Store["Firestore 웹 SDK / 기존 Firebase 앱"]
    Store --> Pref["프로필과 관심 여행지"]
    Store --> Trips["users/{uid}/trips/{tripId}"]
    UI --> API["FastAPI /api/trips/plan"]
    API --> Admin["Firebase Admin ID 토큰 검증"]
    API --> Source["한국관광공사 TourAPI"]
    API --> Planner["추천 점수 및 좌표 기반 일정 계산"]
```

## 데이터 흐름

```mermaid
sequenceDiagram
    actor U as 사용자
    participant UI as 내 여행
    participant DB as Firestore
    participant API as FastAPI
    participant Tour as TourAPI
    U->>UI: 지역, 날짜, 예산, 스타일 입력
    UI->>DB: 본인 프로필과 관심 여행지 조회
    UI->>API: Firebase ID 토큰, 입력 조건, 취향, 관심 콘텐츠 ID
    API->>API: 토큰 검증 및 입력 검증
    API->>Tour: 지역별 후보와 기존 관심 여행지 조회
    Tour-->>API: 공식 콘텐츠 ID, 좌표 및 행사일
    API-->>UI: 추천 후보와 날짜별 일정 초안
    U->>UI: 장소 추가·제거·순서 변경
    UI->>DB: 사용자 소유 일정 생성 또는 수정
    DB-->>UI: 일정 목록 및 상세
```

## 일정과 저장 기준

- 추천은 취향, 관심 콘텐츠, 스타일, 좌표 간 거리를 반영하는 규칙 기반 점수 방식이다. 외부 생성형 AI API 호출과 관련 과금은 없다.
- 일정은 기본 1~7일과 하루 최대 4곳으로 제한한다. 예산은 하루당 방문 수와 가까운 동선의 우선순위에 반영한다. 가격 데이터가 없으므로 총비용이나 예산 충족 여부는 계산하지 않는다.
- 추천 방문 시각은 편집 가능한 일정 제안이다. 직선 거리로 방문 순서를 계산하며, 도로·대중교통 소요 시간과 영업시간은 제공하지 않는다. 축제는 공식 행사 기간과 방문일이 겹칠 때 사용한다.
- Firestore 여행 문서는 여행명, 지역, 날짜 범위, 예산, 스타일, 날짜별 장소 ID 목록과 서버 타임스탬프를 보관한다. 방문 목록은 `days/{0..6}` 문서로 분리하며 같은 배치/트랜잭션에서 저장한다. 장소 이름과 좌표는 저장 시점의 출처 정보를 유지한다. 같은 일정의 동시 수정은 서버에서 저장 버전을 비교해 감지한다. 기존 문서 안의 `days` 형식은 읽기 호환성을 유지하고 수정 저장 시 전환한다.
- 운영 반영은 기존 운영 규칙과 비교 후 일정 규칙을 병합하고 기본 데이터베이스에 적용하는 과정이 필요하다.

## 패턴 적용 후 책임

`MyTripPage`는 `TravelPlanningFacade.prepare`에 설정·취향·관심 이력을 전달한다. Facade는 관심 ID 선택, `HttpPlanAdapter`의 인증·응답 변환, `TripDraftBuilder`의 초안 조립을 연결한다. 백엔드 `make_plan`은 `TravelStrategy`에 스타일별 보너스 점수와 방문 시각을 위임한다.

`TripSchedule`는 편집 명령을 `TripEditor`에 전달한다. `TripDocument`가 공통 규칙으로 검증한 후 `TripHistory`에 Memento를 보관하고 구독 화면에 알린다. 실행 취소·다시 실행은 로컬 편집 상태에만 적용된다. 저장·삭제와 버전 충돌 감지는 기존 Firestore 트랜잭션을 사용한다. 자세한 역할·구조도는 [패턴 기록](../design-patterns/index.md)을 참고한다.

## 실행과 검증

- `POST /api/trips/plan` 요청에는 Firebase ID 토큰을 Bearer 헤더에 담는다. 본문은 `region`, `startDate`, `endDate`, `budget`, `style`, `travelInterests`, `savedIds`를 사용한다. 응답은 `days`와 `recommendations`를 반환한다. 인증 누락은 401, 입력 오류는 422, 관광 API 키 누락은 503을 반환한다.
- 실제 여행지를 조회하려면 공공데이터포털의 국문 관광정보 서비스 이용 승인을 받은 후 백엔드 `.env`에 `TOUR_API_SERVICE_KEY`를 설정한다. TourAPI 사용 비용은 무료이며, 이 구현은 외부 생성형 AI API를 호출하지 않는다. [공공데이터포털 TourAPI](https://www.data.go.kr/data/15101578/openapi.do)
- 백엔드는 `backend/`에서 `python -m unittest discover -s tests -v`, 프런트엔드는 `frontend/`에서 `npm.cmd test`와 `npm.cmd run build`를 실행한다. 샘플 편집 화면과 실제 서비스 검증의 차이는 [검증 기록](../verification/design-patterns.md)에 정리했다.
- Firebase Rules·실제 저장 모듈은 `frontend/`의 `npm.cmd run test:firebase`로 검증한다. Auth·Firestore Emulator에 연결한 제품 화면의 CRUD·재로그인·저장 실패·동시 수정 결과는 [Firebase 검증 기록](../verification/firebase.md)에 정리했다.
