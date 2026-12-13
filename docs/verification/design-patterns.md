# 디자인 패턴 적용 검증

검증일: 2026-12-13 (한국 시간). 로컬 Windows, Node.js 24.22.3, Python 3.13.3. 실제 Firebase·TourAPI 계정 데이터에 접근하지 않는 자동화 및 샘플 화면 검증이다.

## 자동화 결과

| 대상 | 명령 | 실제 결과 | 검증 범위 |
| --- | --- | --- | --- |
| 프런트엔드 | `cd frontend` 후 `npm.cmd test` | 18개 통과 | 초안 생성 규칙, 다섯 편집 명령, undo/redo, 알림·해제, API 변환·실패·취소, 캐시 정책 |
| 프런트엔드 빌드 | `npm.cmd run build` | 통과 | TypeScript 검사와 Vite 프로덕션 빌드 |
| 백엔드 | `cd backend` 후 `.\.venv\Scripts\python.exe -m unittest discover -s tests -v` | 8개 통과 | 기존 API·인증·기간·좌표·축제 규칙 회귀 6개, 스타일·예산 전략 2개 |

백엔드 테스트 실행 시 기존 Starlette의 httpx 사용 중단 예정 경고가 출력되며 테스트는 통과한다. 이 변경에서 HTTP 테스트 라이브러리 버전은 바꾸지 않았다.

테스트 소스:

- [trip-editor.test.mjs](../../frontend/tests/trip-editor.test.mjs): Builder, Command, Memento, Observer 및 경계 조건.
- [planning.test.mjs](../../frontend/tests/planning.test.mjs): Adapter, Facade, Builder 협력과 실패·취소.
- [destination-cache.test.mjs](../../frontend/tests/destination-cache.test.mjs): Proxy의 TTL·용량·취소·오류.
- [test_trip_planner.py](../../backend/tests/test_trip_planner.py): 실제 라우터를 통한 회귀 및 Strategy 결과.

Node 24의 내장 TypeScript 실행 기능과 작은 상대경로 해석 훅을 사용하므로 테스트 프레임워크 의존성을 추가하지 않았다. 외부 요청은 주입한 가짜 Gateway/fetch 또는 Python mock으로 대체하며 자격 증명이 필요 없다.

## 실제 편집 컴포넌트 확인

`frontend/`에서 `npm.cmd run dev`를 실행한 후 `http://localhost:5173/tests/trip-editor.html`을 연다. 제품과 동일한 `TripSchedule`을 샘플 데이터로 렌더링하는 개발용 페이지이며, 프로덕션 빌드 진입점과 사용자 메뉴에는 포함하지 않는다.

| 준비 상태·동작 | 예상 결과 | 실제 결과 |
| --- | --- | --- |
| 초기 1일 차 2곳에서 경복궁 제거 | 1곳만 남고 undo 활성화 | 일치 |
| 실행 취소 → 다시 실행 | 2곳 복원 → 다시 1곳 | 일치 |
| 2일 차 후보에서 북촌한옥마을 추가 | 2일 차에 추가, 후보에서 제외 | 일치 |
| 여행 이름 변경 | 입력과 상위 화면 초안에 같은 이름 반영 | 일치 |
| 다른 일정 열기 | 새 제목·일정 표시, 이전 undo/redo 제거 | 일치 |
| 처리 중 상태 전환 | 편집 fieldset 비활성화 | 일치 |
| 국립민속박물관을 앞 순서로 이동 | 장소 순서 교체, 09:30·12:30 슬롯 유지 | 일치 |
| 화면 너비 390px | 가로 스크롤 없이 버튼과 입력 사용 가능 | 일치, 가로 넘침 없음 |

브라우저에서 DOM의 상위 초안 결과를 읽어 각 편집 결과를 단언했고 데스크톱·모바일 화면도 확인했다. 이 결과는 인증된 `/trips` 전체 흐름이나 실제 저장 성공을 의미하지 않는다.

## 커밋 후 다음 단계

GitHub Actions [checks.yml](../../.github/workflows/checks.yml)에 프런트엔드 테스트·빌드와 백엔드 테스트를 구성했다. 로컬 명령은 통과했으며 GitHub 호스팅 실행 결과는 push 후 확인해야 한다.

아래는 패턴 작업 직후 정리한 후속 항목이다. 이후 Firebase의 로컬 권한 테스트·실제 제품 화면의 저장 흐름 검증은 [Firebase 검증 기록](./firebase.md)에서 완료했다. 운영 Firebase 적용, 실제 TourAPI, JCloud와 GitHub 호스팅 실행은 별도로 확인해야 한다.

| 순서 | 준비·수행 | 완료 기준 |
| --- | --- | --- |
| 1 | 커밋·push 후 Actions 열기 | 두 job이 제출 대상 SHA에서 통과 |
| 2 | Firebase 설정과 배포된 Rules 확인 | 저장소 규칙과 운영 규칙 차이 확인·반영 |
| 3 | 계정 A로 로그인 → 관심 저장 → 일정 생성·저장·수정·삭제 | 화면과 Firestore 결과 일치 |
| 4 | 새로고침·로그아웃·재로그인 | 저장한 일정과 프로필 유지 |
| 5 | 비로그인·계정 B로 A 경로의 읽기·쓰기 요청 | 데이터 저장 단계에서 거절, 기존 데이터 유지 |
| 6 | 잘못된 입력·네트워크 실패·동시 수정 | 실패 안내, 성공으로 오표시하지 않음 |
| 7 | JCloud에서 화면과 `/api` 연결 구성 | 외부 접속·직접 경로 새로고침·로그인·저장 성공 |
| 8 | 보고서 PDF와 1~3분 시연 영상 | 패턴별 구조·전후 비교·검증, 최종 SHA와 링크 포함 |

현재 프런트엔드 도메인 검증은 Firestore Security Rules의 대체 수단이 아니다. 특히 다른 사용자의 요청은 Firebase 저장 단계의 실제 거절 결과를 별도로 확인한다. 운영 인증·저장·JCloud 배포를 완료한 것으로 표시하지 않는다.
