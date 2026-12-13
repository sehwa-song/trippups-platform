# 디자인 패턴 8종 적용 기록

2026-12-13 기준. 여행 추천, 일정 생성·편집, 공개 여행지 조회의 실제 실행 경로에 다음 8종을 적용했다. React Context, Firebase SDK, 단순 파일 분리는 별도의 패턴으로 세지 않는다. 실행 확인 결과와 다음 검증 항목은 [검증 기록](../verification/design-patterns.md)을 참고한다.

| 패턴 | 분류 | 적용 기능 | 주요 참여 요소와 소스 위치 |
| --- | --- | --- | --- |
| Strategy | 행동 | 여행 스타일별 추천 점수·방문 시각 | [TravelStrategy, RelaxedStrategy, BalancedStrategy, ActiveStrategy](../../backend/app/planning_strategies.py), [make_plan](../../backend/app/trip_planner.py) |
| Adapter | 구조 | Firebase 토큰·HTTP JSON을 도메인 요청·응답으로 변환 | [PlanGateway, HttpPlanAdapter.plan / #readResult](../../frontend/src/features/trips/planGateway.ts) |
| Facade | 구조 | 개인화 자료 선택 → 추천 요청 → 초안 조립 | [TravelPlanningFacade.prepare](../../frontend/src/features/trips/travelPlanningFacade.ts), [MyTripPage.fetchRecommendations](../../frontend/src/pages/MyTripPage.tsx) |
| Builder | 생성 | 설정·제목·날짜별 일정으로 유효한 초안 생성 | [TripDraftBuilder](../../frontend/src/features/trips/tripDraftBuilder.ts) |
| Command | 행동 | 장소 추가·제거·이동, 시각·여행명 편집 | [TripCommand와 구체 명령 5종](../../frontend/src/features/trips/tripCommands.ts), [TripEditor.execute](../../frontend/src/features/trips/tripEditor.ts) |
| Memento | 행동 | 실행 취소·다시 실행용 일정 상태 보관 | [TripDocument, TripMemento, TripHistory](../../frontend/src/features/trips/tripHistory.ts) |
| Observer | 행동 | 편집 상태와 이력 버튼의 변경 알림 | [TripEditor.subscribe / #publish](../../frontend/src/features/trips/tripEditor.ts), [TripSchedule](../../frontend/src/pages/TripSchedule.tsx) |
| Proxy | 구조 | 공개 여행지 설명 조회의 메모리 캐시 | [DestinationGateway, HttpDestinationGateway, CachedDestinationGateway](../../frontend/src/features/travel/destinationGateway.ts), [describeDestination](../../frontend/src/features/travel/destinations.ts) |

## 변경 전과 후

변경 전 `MyTripPage.fetchRecommendations`는 관심 여행지를 필터링·정렬하고 토큰을 사용하는 요청 함수에 전달한 뒤 응답에서 직접 초안을 만들었다. `TripSchedule`는 이벤트마다 배열을 복사해 편집했으며 복구 기능은 없었다. 여행지 설명은 매번 HTTP로 조회했다. 추천 스타일은 `trip_planner.py`의 두 테이블을 함께 수정해야 했다.

변경 후 화면은 사용자의 요청을 전달하고 결과를 표시한다. 추천 준비는 Facade, 통신 변환은 Adapter, 초안 조립은 Builder가 맡는다. 일정 편집은 Command → TripDocument로 실행하고 Memento로 복구하며 Observer로 화면에 알린다. 설명 조회는 Proxy를 통과하고, 추천 계산은 선택한 Strategy를 사용한다.

```mermaid
flowchart LR
  Page["MyTripPage"] --> Facade["TravelPlanningFacade"]
  Facade --> Adapter["HttpPlanAdapter / PlanGateway"]
  Facade --> Builder["TripDraftBuilder"]
  Adapter --> API["FastAPI make_plan"]
  API --> Strategy["TravelStrategy 3종"]
  Schedule["TripSchedule"] --> Command["TripCommand"]
  Command --> Editor["TripEditor / TripDocument"]
  Editor --> History["TripHistory / TripMemento"]
  Editor -->|"변경 알림"| Schedule
  Swipe["SwipePage / SavedDestinationsPage"] --> Proxy["CachedDestinationGateway"]
  Proxy --> HTTP["HttpDestinationGateway"]
```

## 1. Strategy: 스타일별 추천 정책

**문제와 선택 이유.** 여유·균형·활동 스타일은 선호 카테고리와 하루 방문 시각이 함께 달라진다. 정책을 공통 계약 뒤로 모아 추천 순서 계산에서 스타일 분기를 제거했다. 기존 테이블만 사용하는 방법보다 정책 객체가 늘어나지만, 각 스타일의 계산 방식이 바뀌어도 공통 동선 알고리즘을 유지할 수 있다.

**참여 요소.** `make_plan`은 Context, `TravelStrategy` Protocol은 Strategy, 세 구현 클래스는 ConcreteStrategy다. `TRAVEL_STRATEGIES`에서 요청 스타일의 객체를 선택하고 보너스 점수와 방문 시각을 위임한다. 관심 저장 8점, 취향 4점, 저예산 방문 수 제한은 공통 규칙으로 유지한다.

```mermaid
classDiagram
  make_plan --> TravelStrategy : uses
  TravelStrategy <|.. RelaxedStrategy
  TravelStrategy <|.. BalancedStrategy
  TravelStrategy <|.. ActiveStrategy
  class TravelStrategy {
    category_bonus(category)
    visit_times()
  }
```

핵심 코드 (`backend/app/trip_planner.py::make_plan`):

```python
strategy = TRAVEL_STRATEGIES[request.style]
times = strategy.visit_times()[:2] if compact else strategy.visit_times()
return 8 * (place.id in saved) + 4 * (place.category in interests) + strategy.category_bonus(place.category)
```

**전후 차이·검증.** 같은 후보에서 여유형은 문화 장소와 2개 시각, 활동형은 활동 장소와 4개 시각을 선택한다. 기존 결과를 보존하는 회귀 테스트 6개에 스타일·예산 테스트 2개를 추가했다. `test_style_strategies_change_priorities_and_visit_density`, `test_budget_limit_and_saved_priority_are_shared_by_all_strategies`가 통과했다. 새 스타일은 Strategy 등록과 API의 `TravelStyle` 값 확장이 필요하다. 직선 거리와 고정 시각에 기반하므로 실제 교통·영업시간을 보장하지 않는다.

## 2. Adapter: 인증·HTTP 응답 경계

**문제와 선택 이유.** 화면이 Firebase 토큰과 HTTP 상태, 신뢰할 수 없는 JSON 구조를 함께 다루고 있었다. 도메인의 `PlanGateway`를 정의하고 `HttpPlanAdapter`가 Firebase의 `getIdToken`, 브라우저 `fetch`, API 본문 형식 사이를 변환한다. 단순 통신 함수 추출과 달리 공통 계약의 대체 구현을 주입할 수 있고 외부 형식의 검증 책임이 명확하다.

```mermaid
flowchart LR
  Client["TravelPlanningFacade"] --> Target["PlanGateway.plan"]
  Target --> Adapter["HttpPlanAdapter"]
  Adapter --> Token["Firebase User.getIdToken"]
  Adapter --> HTTP["fetch / HTTP status / unknown JSON"]
  Adapter --> Domain["검증된 PlanResult"]
```

핵심 코드 (`planGateway.ts::HttpPlanAdapter.plan`):

```ts
const token = await user.getIdToken()
signal.throwIfAborted()
// token과 PlanInput을 Bearer 헤더 및 JSON 본문으로 변환해 fetch에 전달
const data: unknown = await response.json()
return this.#readResult(data, input.settings)
```

**전후 차이·검증.** 이전 `requestTripPlan`은 응답을 그대로 `response.json()`으로 반환했다. 현재는 날짜별 일정과 추천 후보의 좌표·기간·중복 등 도메인 규칙을 검사한 뒤 반환한다. `planning.test.mjs`에서 Bearer 헤더와 본문, 401·503, 잘못된 응답, 축제 후보의 방문 가능일, 토큰 취득 중 취소를 검증했다. 전부 통과했다. 새로운 서버 응답 계약을 도입하면 Adapter 검증도 함께 갱신해야 한다.

## 3. Facade: 추천 준비의 진입점

**문제와 선택 이유.** 화면이 관심 목록 선택·정렬, 최대 12개 ID 추출, API 호출, 기본 제목과 초안 생성의 순서를 알고 있었다. `TravelPlanningFacade.prepare`가 이 협력을 수행하고 화면에는 `recommendations`와 `draft`만 반환한다. Adapter는 통신 형식 변환을 담당하고 Facade는 여러 하위 기능의 작업 순서를 담당한다.

```mermaid
flowchart LR
  UI["MyTripPage"] --> F["TravelPlanningFacade.prepare"]
  F --> Selection["지역·관심 상태·최신순·고유 ID 12개"]
  F --> Gateway["PlanGateway.plan"]
  F --> Builder["TripDraftBuilder"]
  F --> Result["추천 목록 + 초안 또는 null"]
```

핵심 코드 (`travelPlanningFacade.ts::prepare`):

```ts
const result = await this.#gateway.plan(user, { settings, travelInterests: [...interests], savedIds }, signal)
signal.throwIfAborted()
const draft = result.days.some(({ visits }) => visits.length)
  ? new TripDraftBuilder(settings).withTitle(title?.trim() || undefined).withDays(result.days).build() : null
```

**전후 차이·검증.** 화면의 필터·정렬·객체 조립을 `prepare` 한 번의 호출로 바꿨다. 테스트에서 다른 지역·관심 없음 제외, 최신 12개, 입력 배열 보존, 빈 결과, 실패·취소 전달을 확인했다. 하위 모듈을 주입하므로 실제 Firebase나 TourAPI 없이 협력 순서를 테스트할 수 있다. 화면이 이미 읽은 취향·선택 이력을 입력으로 받으며, 이 Facade 자체가 Firebase 접근 권한을 대신 검사하지 않는다.

## 4. Builder: 검증된 일정 초안 조립

**문제와 선택 이유.** 스프레드 문법으로 설정과 응답을 합치면 잘못된 기간이나 누락된 날짜별 일정도 초안이 될 수 있었다. `TripDraftBuilder`는 설정 → 선택적 제목 → 날짜별 일정 → 검증·생성 순서를 제공한다. Facade는 Director, `TripDraft`는 Product다. 단일 팩토리 함수보다 조립 단계와 기본 제목 처리가 명시적이며, 반복 생성 시 중첩 데이터도 독립적이다.

```mermaid
flowchart LR
  Director["TravelPlanningFacade"] --> Builder["TripDraftBuilder"]
  Builder --> Settings["constructor: 설정 검증"]
  Settings --> Title["withTitle: 제목"]
  Title --> Days["withDays: 일정 복사"]
  Days --> Build["build: 규칙 검증"]
  Build --> Product["독립적인 TripDraft"]
```

핵심 코드 (`tripDraftBuilder.ts::TripDraftBuilder.build`):

```ts
if (!this.#days) throw new Error('날짜별 일정을 먼저 구성해 주세요.')
const draft = { ...this.#settings, title: this.#title, days: structuredClone(this.#days) }
validateTripDraft(draft)
return draft
```

**전후 차이·검증.** 기간 1~7일, 날짜 형식, 예산 범위, 제목 길이, 하루 4곳, 중복 장소, 좌표와 축제 방문일을 검증한다. 같은 검사 함수를 API 경계·편집 수신자·Firestore 읽기와 저장에서도 사용한다. Builder 테스트와 편집 실패 테스트가 통과했다. 편집 중 빈 제목은 허용하되 저장 시 거절한다. 프런트엔드 검증은 보안 경계가 아니므로 Security Rules와 실제 권한 검증은 별도로 필요하다.

## 5. Command: 일정 편집 요청

**문제와 선택 이유.** JSX 안에서 배열 조작을 반복하면 변경 규칙을 화면 없이 실행하거나 검증하기 어렵다. `TripCommand.execute` 계약으로 요청을 객체화했다. 단순 유틸 함수와 달리 요청 종류·입력을 보관하고 동일한 Invoker를 통해 수신자에게 전달한다.

```mermaid
flowchart LR
  UI["TripSchedule: Client"] --> Command["Rename / Add / Remove / Move / ChangeTime"]
  Command --> Invoker["TripEditor.execute"]
  Invoker --> Receiver["TripDocument.execute"]
  Receiver --> Validate["다음 상태 검증 후 반영"]
```

핵심 코드 (`tripEditor.ts::execute`, `tripHistory.ts::TripDocument.execute`):

```ts
const before = this.#document.capture()
this.#document.execute(command)
this.#history.record(before)
this.#publish(command.label)
```

**전후 차이·검증.** 화면은 `new AddVisitCommand(day, candidate)`처럼 요청만 만든다. 수신자가 다음 상태를 검증하므로 실패하면 원본·이력·알림을 모두 유지한다. 순서 이동 시 시간 슬롯을 보존하고, 오래된 ID·잘못된 날짜·중복·일일 최대 수·부정확한 시각을 거절하는 테스트가 통과했다. 간단한 연산에도 클래스가 필요하지만 다섯 편집 종류의 호출·실패 처리를 통일할 수 있다.

## 6. Memento: 실행 취소·다시 실행

**문제와 선택 이유.** 삭제나 순서 변경을 복구하려면 이전 중첩 데이터를 보존해야 한다. 각 명령의 역연산을 구현하는 대신 상태를 캡슐화한 Memento를 사용한다. Originator는 `TripDocument`, Memento는 `TripMemento`, Caretaker는 `TripHistory`다. Caretaker는 내부 데이터를 읽지 않고 보관·반환한다.

```mermaid
flowchart LR
  Document["TripDocument: Originator"] -->|"capture"| Memento["TripMemento: private draft"]
  History["TripHistory: Caretaker"] -->|"past / future 보관"| Memento
  History -->|"undo / redo"| Editor["TripEditor"]
  Editor -->|"restore"| Document
```

핵심 코드 (`tripHistory.ts::TripMemento`):

```ts
constructor(draft: TripDraft) { this.#draft = structuredClone(draft) }
restore() { return structuredClone(this.#draft) }
```

**전후 차이·검증.** 편집 화면에 실행 취소·다시 실행 버튼이 생겼다. 명령 실행 전 상태를 기록하며 새 편집은 redo 목록을 비운다. 다른 일정 열기·추천 재생성·저장 완료 시 이력을 초기화한다. 기본 50개 상태만 보관한다. 중첩 데이터 독립성, 다섯 명령의 복구, redo 무효화, 초기화·최대 길이를 테스트했고 실제 화면에서도 확인했다. 메모리는 상태 크기에 비례하고 새로고침 후 이력은 유지되지 않는다. Firestore 저장·삭제 요청 자체를 되돌리는 기능은 아니다.

## 7. Observer: 편집 변경 알림

**문제와 선택 이유.** 편집기 상태와 undo·redo 버튼을 화면에 반영하면서 도메인 객체가 React setter를 참조하지 않도록 했다. `TripEditor`가 Subject로 리스너 집합과 구독·해제·알림을 직접 구현하고, React 컴포넌트는 `useSyncExternalStore`로 구독하는 Observer다. React 라이브러리 사용 자체를 패턴 적용으로 세지 않는다.

```mermaid
flowchart LR
  Editor["TripEditor: Subject"] --> Listeners["Set of listeners"]
  Schedule["TripSchedule: Observer"] -->|"subscribe / unsubscribe"| Editor
  Editor -->|"publish after execute / undo / redo / reset"| Schedule
  Schedule --> Snapshot["동일 상태에서는 동일한 snapshot 참조"]
```

핵심 코드 (`tripEditor.ts::subscribe / #publish`):

```ts
this.#listeners.add(listener)
return () => { this.#listeners.delete(listener) }
// 변경 시:
this.#snapshot = this.#state(action)
for (const listener of [...this.#listeners]) listener()
```

**전후 차이·검증.** 변경 성공 후 한 번의 알림으로 화면·버튼·마지막 작업 표시가 갱신된다. 실패한 명령은 알리지 않는다. 여러 구독자, 구독 해제, 안정적인 snapshot 참조, 중첩 상태의 외부 변경 차단 테스트가 통과했다. React가 없는 Node 환경에서도 Subject 동작을 확인했다. 화면은 구독 수명과 외부 초안 교체를 관리해야 하며, 원격 Firestore 동기화는 기존 저장 모듈이 담당한다.

## 8. Proxy: 공개 설명 조회 캐시

**문제와 선택 이유.** 같은 여행지 설명을 여러 화면에서 열면 동일한 HTTP 요청을 반복했다. 실제 객체와 같은 `DestinationGateway`를 구현하는 `CachedDestinationGateway`를 두어 캐시가 유효할 때 실제 객체의 접근을 생략한다. 표현 형식을 바꾸는 Adapter나 새 결과 기능을 덧붙이는 Decorator와 달리 실제 조회의 수행 여부를 제어한다.

```mermaid
flowchart LR
  UI["describeDestination"] --> Proxy["CachedDestinationGateway"]
  Proxy -->|"유효한 항목"| Cache["메모리에서 복사 반환"]
  Proxy -->|"없음 / 만료"| Real["HttpDestinationGateway"]
  Real --> API["GET /api/destinations/:id"]
```

핵심 코드 (`destinationGateway.ts::CachedDestinationGateway.describe`):

```ts
signal.throwIfAborted()
const cached = this.#cache.get(id)
if (cached && cached.expiresAt > this.#now()) return { ...cached.value }
const value = await this.#source.describe(id, signal)
signal.throwIfAborted()
```

**전후 차이·검증.** 성공한 공개 설명만 5분·최대 100개까지 메모리에 보관한다. 목록 조회는 그대로 위임하며 사용자 토큰·프로필·개인 일정은 캐시하지 않는다. TTL 경계, 수량 제한, 반환 객체 변조, 오류 재시도, 잘못된 응답, 캐시 적중·진행 중 취소를 테스트했다. 모두 통과했다. 새로고침하면 캐시는 사라지고 동시에 시작한 미완료 요청을 합치지는 않으며, 최대 5분의 정보 지연이 가능하다.

## 실제 호출 경로와 재현

추천: `/trips`의 일정 생성 → `TravelPlanningFacade.prepare` → `HttpPlanAdapter.plan` → `/api/trips/plan` → `make_plan`과 선택한 Strategy → Builder → `TripSchedule`.

편집: `TripSchedule` 버튼·입력 → ConcreteCommand → `TripEditor` → `TripDocument` 검증 → `TripHistory` 기록 → Observer 알림. 실행 취소·다시 실행은 Memento를 복구하고 같은 알림 경로를 사용한다.

설명 조회: `/swipe` 또는 `/saved` → `describeDestination` → 캐시 Proxy → 필요할 때만 HTTP Subject.

자동화 테스트, 화면 검증의 재현 절차와 운영 환경에서 아직 확인할 항목은 [검증 기록](../verification/design-patterns.md)에 구분했다. 이 문서는 보고서의 디자인 패턴 장에 사용할 근거이며, 최종 보고서 PDF와 서비스 전체 검증을 대신하지 않는다.
