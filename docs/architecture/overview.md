# 시스템 구조

| 계층 | 위치 | 책임 |
| --- | --- | --- |
| 화면 | `frontend/src/pages/`, `components/` | React Router 화면과 입력·결과 표시. 일정 편집은 명령 객체로 요청하고 편집 상태를 구독합니다. |
| API | `backend/app/` | FastAPI의 인증·여행지·축제·추천 API와 Pydantic 요청·응답 계약을 제공합니다. |
| 비즈니스 로직 | `frontend/src/features/trips/`, `backend/app/trip_planner.py`, `planning_strategies.py` | 추천 준비·초안 생성·일정 편집 검증·상태 복구, 스타일별 추천·거리 계산을 담당합니다. |
| 데이터 접근 | `features/trips/tripStore.ts`, `features/profile/`, `features/travel/` | Firebase 저장·조회와 HTTP Gateway, 공개 설명 캐시. Firestore 규칙은 `firebase/`에서 관리합니다. |

화면과 API는 각각 실행할 수 있습니다. 인증은 Firebase Authentication, 데이터는 사용자 UID 경로의 Cloud Firestore에 저장합니다. 프런트엔드의 검증과 보호 화면 외에 Security Rules가 저장 단계의 접근을 제한합니다.

추천·편집의 협력 관계는 [여행 계획 구조](./trip-planner.md), 8종의 실제 패턴 적용은 [패턴 기록](../design-patterns/index.md)에 정리했습니다. 자동화·샘플 화면 확인과 실제 Firebase/JCloud에서 남은 검증은 [검증 기록](../verification/design-patterns.md)에서 구분합니다.
