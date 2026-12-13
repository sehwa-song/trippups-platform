# Firebase 권한·저장 검증

검증일: 2026-12-13 (한국 시간). 로컬 Auth·Firestore Emulator의 `demo-trippups` 프로젝트를 사용했다. 운영 Firebase의 데이터·Rules를 수정하거나 배포하지 않았다.

## 구현과 발견한 문제

기존 Rules에서 계정별 접근 제한은 동작했지만 공백 제목, 잘못된 날짜, 방문 장소의 세부 값, 중복 장소·축제 기간을 거절하는 테스트 5개가 실패했다. 테스트를 먼저 작성한 후 Rules를 보완했다.

중첩된 최대 28개 장소를 하나의 문서에서 검사하면 Rules의 표현식 평가 한도에 걸려 정상 저장도 거절됐다. 날짜별 문서로 검증을 분리하고 반복되는 표현식을 줄였다. 축제 날짜는 저장 시 UTC 자정의 Firestore Timestamp로 변환하고, 화면에서는 기존 ISO 날짜 문자열을 사용한다. 최대 7일·하루 4곳이 모두 축제인 경우도 통과한다.

화면 검증에서는 누락된 `/api/trips` 개발 프록시와 브라우저 `fetch`의 호출 컨텍스트 오류를 발견해 수정했다. fetch 바인딩은 기존 프런트엔드 테스트에 회귀 검사로 추가했다.

## 저장 구조와 원자성

| 경로 | 저장 내용 |
| --- | --- |
| `users/{uid}` | 프로필, 취향, 생성·수정 시각 |
| `users/{uid}/travelChoices/{id}` | 관심·제외 이력과 여행지 스냅샷 |
| `users/{uid}/trips/{tripId}` | `schemaVersion: 2`, 제목·지역·기간·예산·스타일, `dayPlaceIds: [{ids: [...]}]`, 생성·수정 시각 |
| `users/{uid}/trips/{tripId}/days/{0..6}` | `index`, `visits`, `placeIds`, 수정 시각 |

새 일정은 여행 정보와 날짜별 문서를 하나의 WriteBatch로 저장한다. 수정·삭제는 기존 `updatedAt`을 비교하는 Transaction으로 수행한다. 수정 시 모든 날짜 문서의 수정 시각과 여행 정보의 수정 시각을 일치시키며, 줄어든 일정의 날짜 문서는 삭제한다. 전체 일정 삭제 시 날짜 문서도 함께 삭제한다.

Rules는 `getAfter`로 같은 커밋의 여행 정보와 날짜별 문서를 대조한다. ID 목록, 날짜별 장소 수, 전체 중복, 변경 시각이 일치해야 한다. 날짜 문서만 수정·삭제하거나 여행 정보만 생성하는 불완전한 쓰기는 거절한다. 각 장소의 필수 필드를 직접 검사하며 필드 수 검사로 추가 필드를 차단한다.

조회는 확인된 서버 스냅샷의 여행 정보와 날짜 문서를 결합한다. 이전 비동기 조회 결과는 무시하고 문서 수·인덱스·장소 ID·수정 시각을 검사한다. 기존 `days`를 여행 문서 안에 저장한 일정은 계속 읽을 수 있으며, 다음 수정 저장 시 새 형식으로 원자적으로 전환된다. 새 Rules 적용 후에는 함께 변경된 프런트엔드를 사용해야 한다.

## 자동화 결과

`frontend/`에서 `npm.cmd run test:firebase`: **19개 통과**.

| 묶음 | 실제 검증 내용 | 결과 |
| --- | --- | --- |
| 프로필 | 본인 조회·생성·수정, 비로그인·타인 접근 거절, UID·생성 시각 변경 거절 | 통과 |
| 일정 권한 | 본인 CRUD·목록, 비로그인·계정 B의 계정 A 데이터 읽기·쓰기·삭제 거절 | 통과 |
| 입력·규칙 | 제목·필드·예산·달력 날짜·기간·일수·좌표·카테고리·시각·축제 방문일 | 통과 |
| 한도·원자성 | 마지막 날·마지막 장소, 하루 4곳, 전체 중복, 최대 28개 축제, 실패한 배치의 원본 유지 | 통과 |
| 날짜 문서 | 타인 조회·쓰기 거절, 독립 수정·삭제 거절, 불완전한 여행 생성 거절 | 통과 |
| 실제 저장 모듈 | Auth 가입·재로그인, 프로필·관심 저장, 일정 저장·조회·수정·삭제·동시 수정 충돌 | 통과 |
| 이전 형식 | 기존 일정 조회·다음 저장 시 전환, 기간 축소·삭제 후 날짜 문서 정리 | 통과 |

테스트는 [Rules 테스트](../../frontend/tests/firebase/rules.test.mjs)와 [실제 저장 모듈 테스트](../../frontend/tests/firebase/storage.test.mjs)로 구성했다. 후자는 제품의 `profileStore`, `choices`, `tripStore`를 직접 실행하며 모의 Firestore가 아닌 로컬 Emulator에 저장한다. 테스트 시작 시 프로젝트 ID와 Emulator 호스트를 확인해 운영 접근을 차단한다. 비로그인·A·B의 직접 요청으로 Security Rules의 허용·거절을 검증한다.

## 제품 화면 확인 결과

테스트용 화면 컴포넌트가 아닌 제품의 `/login`, `/trips`, `/swipe`, `/saved`를 사용했다. Auth와 Firestore는 실제 로컬 Emulator, 백엔드 토큰 검증·추천 알고리즘은 제품 코드다. 관광 데이터만 [데모 서버](../../backend/tests/serve_demo.py)의 고정된 샘플로 대체했다.

| 수행 | 예상·실제 결과 |
| --- | --- |
| 비로그인 `/trips` 진입 | 로그인 화면으로 이동 |
| 계정 A 회원가입·일정 생성·저장 | 백엔드 토큰 검증 성공, 저장 목록에 표시 |
| 새로고침 | 저장 목록 유지 |
| 로그아웃·잘못된 비밀번호·재로그인 | 잘못된 로그인 거절, 정상 로그인 후 저장 목록 유지 |
| Emulator에서만 일정 쓰기 일시 거절 후 저장 | 권한 오류 안내, 기존 저장값·입력 초안 유지, 성공 메시지 없음 |
| 원래 Rules 복원 후 재시도 | 저장 성공 |
| 다른 화면의 수정 이후 오래된 초안 저장 | 충돌 안내, 다른 화면의 변경 보존 |
| 계정 B로 가입·로그인 | 계정 A의 저장 일정이 목록에 표시되지 않음 |
| 계정 A로 돌아와 일정 삭제·새로고침 | 삭제 유지 |
| 스와이프 관심 저장·관심 목록 이동·새로고침 | 관심 여행지 유지 |

저장 실패·충돌의 데이터 보존과 메시지, 재시도 성공을 DOM에서 확인했다. 직접 권한 요청은 자동화 테스트에서 별도로 검증했다. 브라우저 검증에서 일시 변경한 Emulator Rules는 원본으로 복원했다.

## 재현 방법

Node.js **24.12 이상**, Java **21 이상**, 기존 Python 가상환경이 필요하다.

자동화 테스트:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run test:firebase
```

CLI가 Auth·Firestore Emulator를 시작하고 테스트 후 종료한다. 첫 실행에는 Emulator 다운로드가 필요할 수 있다. 서버를 이미 실행 중이면 종료한 후 테스트 명령을 실행한다.

화면 검증은 별도 터미널 3개에서 프로젝트 루트를 기준으로 실행한다.

```powershell
# 터미널 1: 로컬 Firebase
Set-Location frontend
npm.cmd run emulators
```

```powershell
# 터미널 2: 실제 토큰 검증 + 고정 관광 데이터
Set-Location backend
.\.venv\Scripts\python.exe -m tests.serve_demo
```

```powershell
# 터미널 3: 제품 화면을 로컬 demo Firebase에 연결
Set-Location frontend
npm.cmd run dev:emulator
```

`http://127.0.0.1:5174/trips`를 열고 임의의 테스트 이메일로 가입한다. 이 명령은 `.env.local`을 수정하지 않고 고정된 demo 설정을 사용한다. 데모 서버는 `127.0.0.1:8001`에서 실행하고, 일반 제품 API와 분리한다.

저장 실패와 충돌을 재현할 때만 `frontend/`에서 다음 설정을 적용한다.

```powershell
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
$env:GCLOUD_PROJECT='demo-trippups'
node tests/firebase/control-demo.mjs deny-writes
# 제품 화면에서 저장 실패를 확인한 뒤 원래 Rules 복원
node tests/firebase/control-demo.mjs restore
```

동시 수정은 제목이 `브라우저 권한 검증 여행`인 일정을 저장한 뒤 화면에서 미저장 편집 상태를 만들고 `node tests/firebase/control-demo.mjs remote-edit`를 실행해 재현한다. 도구는 고정 demo 프로젝트·로컬 호스트를 확인하고서만 실행한다.

## CI와 다음 단계

[GitHub Actions](../../.github/workflows/checks.yml)에 Node 24·Java 21 기반의 `firebase` job을 추가했다. 프런트엔드 단위 테스트·빌드, 백엔드 테스트, Firebase Emulator 검증은 각각 별도로 실행한다. 로컬 결과는 확인했으며 GitHub 호스팅 결과는 push 후 제출 SHA에서 확인한다.

다음 단계는 운영 Firebase Rules와 이번 변경의 차이를 검토해 적용하고, 변경된 프런트엔드와 FastAPI 연결을 JCloud에서 검증하는 것이다. 운영 로그인·저장, 실제 TourAPI 데이터, 외부 브라우저 접속은 이번 로컬 검증과 별도로 확인해야 한다.
