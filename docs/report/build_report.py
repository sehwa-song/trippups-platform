"""Build the editable, standalone HTML used to print the term-project PDF.

Run from the repository root: python docs/report/build_report.py
Identity/deployment fields are in report-meta.json. No .env files are read.
"""
from pathlib import Path
import base64
import html
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/pdf'
OUT.mkdir(parents=True, exist_ok=True)
META = json.loads((Path(__file__).parent / 'report-meta.json').read_text(encoding='utf-8'))
HEAD = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
REPO = 'https://github.com/sehwa-song/trippups-platform'
CI = META['ci_url']
SOURCE_REF = META['submission_sha']
assert re.fullmatch(r'[0-9a-f]{40}', SOURCE_REF), 'A full submission source SHA is required'


def esc(value):
    return html.escape(str(value))


JCLOUD_LINK = f'<a href="{esc(META["jcloud_url"])}">{esc(META["jcloud_url"])}</a>'
VIDEO_LINK = f'<a href="{esc(META["video_url"])}">Google Drive 시연 영상 열기</a>'


def uri(path, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode((ROOT / path).read_bytes()).decode()


LOGO = uri('frontend/src/assets/brand/trippups-globe-logo.png', 'image/png')
FONT = uri('frontend/src/assets/fonts/PretendardVariable.woff2', 'font/woff2')


def logo(size=78):
    return f'<svg width="{size}" viewBox="138 236 819 616" aria-label="TripPups 여행자 로고"><image href="{LOGO}" width="1403" height="1121"/></svg>'


def table(headers, rows, widths=None):
    cols = '' if not widths else '<colgroup>' + ''.join(f'<col style="width:{v}%">' for v in widths) + '</colgroup>'
    return '<table>' + cols + '<thead><tr>' + ''.join(f'<th>{v}</th>' for v in headers) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td>{v}</td>' for v in row) + '</tr>' for row in rows) + '</tbody></table>'


def callout(text, kind='note'):
    return f'<aside class="{kind}">{text}</aside>'


def source(path, needle, count):
    lines = subprocess.check_output(['git', 'show', f'{SOURCE_REF}:{path}'], cwd=ROOT, text=True, encoding='utf-8').splitlines()
    index = next(i for i, line in enumerate(lines) if needle in line)
    code = '\n'.join(lines[index:index + count])
    link = f'{REPO}/blob/{SOURCE_REF}/{path}#L{index + 1}'
    return f'<div class="code-source"><a href="{link}">{esc(path)}:{index + 1}</a></div><pre>{esc(code)}</pre>'


def diagram(nodes, edges, height=190):
    # Each node: (column, row, title, responsibility). Native SVG stays crisp in the PDF.
    positions = [(col * 250 + 8, row * 95 + 10) for col, row, _, _ in nodes]
    parts = ['<svg class="diagram" viewBox="0 0 730 '+str(height)+'" role="img" aria-label="구현 참여 요소와 협력 관계 구조도">',
        '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#bd4e2b"/></marker></defs>']
    for start, end in edges:
        x1, y1 = positions[start]
        x2, y2 = positions[end]
        if y1 == y2:
            path = f'M{x1+214} {y1+29} L{x2-5} {y2+29}'
        else:
            path = f'M{x1+107} {y1+58} L{x1+107} {y1+72} L{x2+107} {y1+72} L{x2+107} {y2-5}'
        parts.append(f'<path d="{path}" fill="none" stroke="#bd4e2b" stroke-width="1.5" marker-end="url(#arrow)"/>')
    for (col, row, title, desc), (x, y) in zip(nodes, positions):
        parts.append(f'<rect x="{x}" y="{y}" width="214" height="58" rx="9" fill="#fff" stroke="#dedee2"/><text x="{x+107}" y="{y+24}" text-anchor="middle" font-size="12" font-weight="650">{esc(title)}</text><text x="{x+107}" y="{y+43}" text-anchor="middle" font-size="10" fill="#666">{esc(desc)}</text>')
    return ''.join(parts) + '</svg>'


CSS = '''
@font-face {font-family:Report;src:url(FONT_URI) format('woff2');font-weight:100 900;font-display:block}
@page {size:A4;margin:0}
* {box-sizing:border-box} body {margin:0;background:#ededf0;color:#242424;font:400 10.1pt/1.62 Report,sans-serif;letter-spacing:-.012em}
.sheet {width:210mm;height:297mm;padding:22mm 18mm 18mm;margin:18px auto;background:#fff;position:relative;break-after:page}
.sheet:last-child {break-after:auto}.running {position:absolute;top:9mm;left:18mm;right:18mm;display:flex;justify-content:space-between;border-bottom:1px solid #e7e7ea;padding-bottom:6px;font-size:8pt;color:#777;letter-spacing:.03em}
.footer {position:absolute;bottom:9mm;left:18mm;right:18mm;display:flex;justify-content:space-between;color:#777;font-size:8pt;border-top:1px solid #e7e7ea;padding-top:6px}
.pagebody {position:relative} .kicker {font-size:8pt;color:#a14327;letter-spacing:.12em;font-weight:650;margin:0 0 8px}
h1,h2,h3,p {margin:0} h1 {font-size:40pt;line-height:1.2;font-weight:680;letter-spacing:-.04em} h2 {font-size:22pt;line-height:1.32;font-weight:650;letter-spacing:-.025em;margin:0 0 16px} h3 {font-size:11.1pt;font-weight:650;margin:16px 0 6px} p {margin:0 0 10px;word-break:keep-all;overflow-wrap:break-word}
ul,ol {padding-left:20px;margin:7px 0 12px} li {margin:4px 0} strong {font-weight:650} a {color:#9b4027;text-underline-offset:2px;overflow-wrap:anywhere}
table {width:100%;border-collapse:collapse;table-layout:fixed;margin:10px 0 14px;font-size:9pt;line-height:1.55} th {background:#f6f6f7;text-align:left;font-weight:650} td,th {padding:8px 9px;border-bottom:1px solid #e5e5e8;vertical-align:top;overflow-wrap:anywhere} th:first-child {border-radius:5px 0 0 0}
pre {font:400 8.1pt/1.55 Consolas,'Malgun Gothic',monospace;background:#f7f7f8;border:1px solid #e7e7ea;border-radius:8px;padding:11px 13px;margin:6px 0 12px;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2} code {font-family:Consolas,'Malgun Gothic',monospace;font-size:.9em;overflow-wrap:anywhere}
.code-source {font-size:8pt;color:#666;margin-top:8px;overflow-wrap:anywhere}.diagram {display:block;width:100%;margin:8px 0 12px;font-family:Report,sans-serif}.note,.pending {padding:11px 13px;border-left:3px solid #bd4e2b;background:#fff6f1;border-radius:0 7px 7px 0;margin:12px 0;font-size:9pt;line-height:1.6}.pending {border-color:#929297;background:#f7f7f8}.small {font-size:8.5pt;color:#666}.muted {color:#666}.two {display:grid;grid-template-columns:1fr 1fr;gap:18px}.box {border:1px solid #e5e5e8;border-radius:10px;padding:15px}.box h3 {margin-top:0}.tag {display:inline-block;background:#fff3ed;color:#9b4027;border-radius:20px;padding:3px 10px;font-size:8pt;font-weight:600}
.cover {padding-top:18mm}.cover-brand {display:flex;align-items:center;gap:18px;font-size:25pt;font-weight:680;margin:25px 0 42px}.cover-brand svg {width:115px}.cover .subtitle {font-size:16pt;line-height:1.6;margin:17px 0 22px;max-width:140mm}.cover-meta {margin-top:30px;border-top:2px solid #bd4e2b;padding-top:15px}.cover-meta td {padding:8px 0}.cover-meta td:first-child {width:27%;color:#666}.cover-summary {margin-top:26px;font-size:11pt;color:#666;line-height:1.8}.hero-rule {width:48px;height:4px;background:#bd4e2b;margin:24px 0}
.screen {display:block;width:100%;border:1px solid #e5e5e8;border-radius:9px;margin:8px 0;object-fit:contain}.screen-grid {display:grid;grid-template-columns:1fr 1fr;gap:14px}.caption {font-size:8pt;color:#666;margin:7px 0 13px}.pattern .intro {font-size:10.5pt}.pattern h3 {margin-top:12px}.pattern .diagram {margin:5px 0;height:144px}.pattern pre {font-size:8pt;line-height:1.5}.pattern table {font-size:8.5pt;margin:8px 0}.pattern td,.pattern th {padding:6px 8px}.sources {font-size:8.5pt;line-height:1.55}.sources li {margin-bottom:8px}
@media print {body {background:#fff}.sheet {margin:0;box-shadow:none}}
'''.replace('FONT_URI', FONT)

PAGES = []


def page(title, body, section='', cls=''):
    PAGES.append({'title':title, 'body':body, 'section':section, 'cls':cls})


PATTERNS = [
 dict(name='Strategy',sub='여행 스타일에 따른 추천 정책',kind='행동',path='backend/app/trip_planner.py',needle='    strategy = TRAVEL_STRATEGIES',count=8,
 problem='여유·균형·활동 스타일마다 선호 점수와 하루 방문 시각이 다르다. 조건문이나 두 개의 설정 테이블을 함께 수정하던 구조는 정책 변경 시 누락 가능성이 있었다.',
 reason='공통 TravelStrategy 계약 뒤로 정책을 묶어 make_plan이 계산을 위임하도록 했다. 단순 설정값 테이블보다 객체는 늘지만, 점수 계산 자체가 달라져도 공통 동선 생성기를 유지할 수 있다.',
 roles='Context는 make_plan, 계약은 TravelStrategy Protocol, 구체 정책은 RelaxedStrategy·BalancedStrategy·ActiveStrategy다. 요청 style로 등록된 정책을 선택한다.',
 nodes=[(0,0,'make_plan','Context / 동선 생성'),(1,0,'TravelStrategy','category_bonus / visit_times'),(0,1,'RelaxedStrategy','자연·문화 / 하루 2곳'),(1,1,'BalancedStrategy','기본 정책 / 하루 3곳'),(2,1,'ActiveStrategy','활동·지역 / 하루 4곳')],edges=[(0,1),(1,2),(1,3),(1,4)],
 before='스타일별 테이블과 생성기 분기를 함께 관리.',after='공통 생성기는 유지하고 정책 객체로 점수·시각을 교체.',
 tests='backend/tests/test_trip_planner.py: test_style_strategies_change_priorities_and_visit_density, test_budget_limit_and_saved_priority_are_shared_by_all_strategies 통과.',
 limit='관심 저장 8점·취향 4점은 공통 규칙이다. 저예산이면 방문 수를 제한한다. 직선 거리와 고정 시각 기반이므로 실제 교통·영업시간·총비용을 보장하지 않는다.'),
 dict(name='Adapter',sub='Firebase 인증과 HTTP 응답의 변환',kind='구조',path='frontend/src/features/trips/planGateway.ts',needle='    const token = await user.getIdToken()',count=9,
 problem='화면이 Firebase 토큰, HTTP 상태 코드, 검증되지 않은 JSON 구조까지 함께 처리하면 외부 통신 변경이 UI에 전파된다.',
 reason='PlanGateway를 애플리케이션의 계약으로 정의하고 HttpPlanAdapter가 Firebase 사용자와 서버 API 형식을 변환한다. 단순 함수 분리와 달리 대체 구현을 주입할 수 있는 명시적 경계다.',
 roles='Client는 TravelPlanningFacade, Target은 PlanGateway, Adapter는 HttpPlanAdapter다. Adaptee는 User.getIdToken, fetch 및 외부 JSON 형식이다.',
 nodes=[(0,0,'TravelPlanningFacade','Client'),(1,0,'PlanGateway.plan','Target 계약'),(2,0,'HttpPlanAdapter','인증·요청·응답 변환'),(1,1,'Firebase User','getIdToken'),(2,1,'FastAPI / JSON','HTTP 응답 검증')],edges=[(0,1),(1,2),(2,3),(2,4)],
 before='요청 함수가 response.json()을 그대로 반환.',after='Bearer 요청을 만들고 검증된 PlanResult만 반환.',
 tests='frontend/tests/planning.test.mjs: Bearer 헤더·본문, 401·503, 잘못된 결과, 축제 방문일, 토큰 취득 중 취소를 검증했고 통과했다.',
 limit='새 응답 계약이 생기면 변환·검증도 갱신해야 한다. 응답 검증은 서버 인증과 Firestore Rules를 대체하지 않는다.'),
 dict(name='Facade',sub='개인화 추천 준비의 단일 진입점',kind='구조',path='frontend/src/features/trips/travelPlanningFacade.ts',needle='    const result = await this.#gateway.plan',count=5,
 problem='화면이 관심 목록의 지역 필터·최신순 정렬·ID 중복 제거·요청·제목 생성·초안 조립의 순서를 모두 알고 있었다.',
 reason='TravelPlanningFacade.prepare가 하위 객체들의 협력 순서를 감춘다. Adapter가 통신 형식을 다루는 반면 Facade는 추천 준비라는 사용자 작업을 조정한다.',
 roles='MyTripPage가 Client, TravelPlanningFacade가 Facade, PlanGateway와 TripDraftBuilder가 하위 기능이다. 화면이 이미 읽은 취향과 선택 이력을 입력받는다.',
 nodes=[(0,0,'MyTripPage','화면 / 요청 전달'),(1,0,'Facade.prepare','관심 ID 최대 12개 선택'),(2,0,'PlanGateway','개인화 추천 요청'),(1,1,'추천 목록 + 초안','화면에 결과 반환'),(2,1,'TripDraftBuilder','검증된 초안 조립')],edges=[(0,1),(1,2),(2,4),(4,3)],
 before='JSX 주변에서 필터·정렬·요청·객체 조립을 수행.',after='화면은 prepare 결과인 recommendations와 draft를 사용.',
 tests='frontend/tests/planning.test.mjs: 다른 지역·관심 없음 제외, 최신 고유 ID 12개, 입력 보존, 빈 결과, 실패·취소 전달 테스트 통과.',
 limit='실제 DB 읽기는 기존 저장 모듈의 책임이다. 빈 추천에는 가짜 초안을 만들지 않으며 인증·Rules 권한은 별도로 검증한다.'),
 dict(name='Builder',sub='유효한 일정 초안의 단계별 조립',kind='생성',path='frontend/src/features/trips/tripDraftBuilder.ts',needle='  build(): TripDraft',count=6,
 problem='설정과 응답을 스프레드 문법으로 합치면 날짜가 누락되거나 잘못된 값이 포함된 일정도 생성될 수 있다.',
 reason='설정 확인 → 선택적 제목 → 날짜별 일정 → build 검증의 조립 단계를 둔다. 단일 팩토리보다 단계와 기본값 처리가 명확하고, 중첩 데이터 복사로 생성 결과를 독립시킨다.',
 roles='Director는 TravelPlanningFacade, Builder는 TripDraftBuilder, Product는 TripDraft다. 공통 validateTripDraft를 저장·편집 경계에서도 재사용한다.',
 nodes=[(0,0,'TripDraftBuilder','constructor: 설정 검증'),(1,0,'withTitle / withDays','제목·일정 복사'),(2,0,'build','validateTripDraft'),(2,1,'TripDraft','독립된 일정 결과')],edges=[(0,1),(1,2),(2,3)],
 before='화면에서 설정과 서버 응답을 직접 합침.',after='기본 제목·필수 날짜·도메인 규칙을 조립 시점에 보장.',
 tests='frontend/tests/trip-editor.test.mjs: 미완성 설정 거절, 독립 초안 생성, 중복·하루 최대 수·축제 기간 검증 테스트 통과.',
 limit='편집 중 빈 제목은 허용할 수 있지만 저장 시에는 거절한다. Builder의 검사는 프런트엔드 규칙이며 보안 경계는 Rules와 서버가 담당한다.'),
 dict(name='Command',sub='다섯 종류 일정 편집 요청의 객체화',kind='행동',path='frontend/src/features/trips/tripEditor.ts',needle='  execute(command: TripCommand)',count=6,
 problem='화면 이벤트에서 배열 조작을 반복하면 편집 종류마다 검증·실패 처리·이력 기록이 달라진다.',
 reason='요청 종류와 입력을 TripCommand 객체에 담고 동일한 Invoker로 실행한다. 단순 배열 유틸보다 호출 책임이 명확하고 실패 처리와 이력 기록 순서를 통일한다.',
 roles='Client는 TripSchedule, Commands는 RenameTrip·AddVisit·RemoveVisit·MoveVisit·ChangeVisitTimeCommand다. Invoker는 TripEditor, Receiver는 TripDocument다.',
 nodes=[(0,0,'TripSchedule','Client / 사용자 입력'),(1,0,'ConcreteCommand 5종','입력과 execute 보관'),(2,0,'TripEditor.execute','Invoker'),(2,1,'TripDocument.execute','Receiver / 다음 상태 검증'),(1,1,'TripHistory + 알림','성공한 변경만 반영')],edges=[(0,1),(1,2),(2,3),(3,4)],
 before='각 이벤트가 배열을 복사하고 직접 변경.',after='명령 실행 → 다음 상태 검증 → 이력 기록 → 알림.',
 tests='frontend/tests/trip-editor.test.mjs: 다섯 편집 종류, 이동 시 시간 슬롯 보존, 잘못된 ID·시각·중복 거절, 실패 시 원본·이력·알림 유지 테스트 통과.',
 limit='간단한 연산에도 클래스가 생긴다. 명령 객체는 현재 편집 세션용이며 Firestore 저장 요청의 재시도 큐나 분산 작업 큐는 아니다.'),
 dict(name='Memento',sub='일정 편집의 실행 취소와 다시 실행',kind='행동',path='frontend/src/features/trips/tripHistory.ts',needle='export class TripMemento',count=5,
 problem='장소 삭제와 순서 변경을 복구하려면 중첩 일정의 이전 상태를 안전하게 보존해야 한다.',
 reason='명령마다 역연산을 구현하는 대신 상태 스냅샷을 캡슐화했다. Caretaker는 스냅샷 내부에 접근하지 않고 보관·반환하며, Originator가 복구한다.',
 roles='Originator는 TripDocument, Memento는 TripMemento, Caretaker는 TripHistory다. TripEditor가 실행 취소·다시 실행을 요청한다.',
 nodes=[(0,0,'TripDocument','Originator / capture'),(1,0,'TripMemento','private draft / 깊은 복사'),(2,0,'TripHistory','Caretaker / past·future'),(2,1,'TripEditor.undo / redo','현재 상태도 이력에 보관'),(0,1,'TripDocument.restore','복구 후 화면에 알림')],edges=[(0,1),(1,2),(2,3),(3,4)],
 before='편집 결과를 되돌리는 기능이 없음.',after='이전 중첩 상태를 캡처하고 undo·redo로 복구.',
 tests='frontend/tests/trip-editor.test.mjs: 다섯 명령 복구, 깊은 복사 독립성, 새 편집 시 redo 초기화, 새 일정 열기·최대 이력 길이 테스트 통과.',
 limit='기본 50개 상태만 보관해 메모리를 제한한다. 새로고침 후 이력은 사라지며 서버에 저장·삭제한 데이터를 되돌리는 기능은 아니다.'),
 dict(name='Observer',sub='도메인 편집기와 화면의 변경 알림',kind='행동',path='frontend/src/features/trips/tripEditor.ts',needle='  subscribe = (listener:',count=4,
 problem='도메인 편집기가 React setter를 직접 알면 화면과 편집 로직이 강하게 결합되고 undo·redo 상태 갱신도 분산된다.',
 reason='TripEditor가 리스너 집합, 구독·해제, 변경 통지를 직접 제공한다. React는 useSyncExternalStore로 구독한다. React 라이브러리 사용 자체를 패턴으로 계산한 것이 아니다.',
 roles='Subject는 TripEditor, Observer는 TripSchedule의 구독 콜백이다. getSnapshot은 안정적인 상태 참조를 제공하고 #publish가 성공한 변경을 알린다.',
 nodes=[(0,0,'TripSchedule','Observer / subscribe'),(1,0,'TripEditor','Subject / 리스너 Set'),(2,0,'execute · undo · redo','성공한 상태 변경'),(1,1,'#publish / snapshot','새 상태와 버튼 가능 여부'),(0,1,'React 화면 갱신','unsubscribe로 수명 관리')],edges=[(0,1),(1,2),(2,3),(3,4)],
 before='편집과 React 상태 갱신을 각 이벤트에서 처리.',after='도메인이 상태를 통지하고 화면은 구독하여 반영.',
 tests='frontend/tests/trip-editor.test.mjs: 여러 구독자, 해제 후 미통지, 변경 성공 시 1회 통지, 실패 시 미통지, 안정적·불변 snapshot 테스트 통과.',
 limit='화면은 구독 해제와 외부 초안 교체를 관리해야 한다. 이 Observer는 원격 DB 동기화나 Firebase 실시간 리스너를 대신하지 않는다.'),
 dict(name='Proxy',sub='공개 여행지 설명 조회의 캐시',kind='구조',path='frontend/src/features/travel/destinationGateway.ts',needle='    const cached = this.#cache.get(id)',count=9,
 problem='같은 여행지를 여러 화면에서 열 때 설명 API를 반복 호출해 응답 대기와 외부 호출량이 늘어난다.',
 reason='실제 객체와 같은 DestinationGateway 계약을 구현한 CachedDestinationGateway가 HTTP 접근 여부를 제어한다. Adapter의 형식 변환이나 Decorator의 기능 추가와 구분된다.',
 roles='Client는 describeDestination을 사용하는 화면, Proxy는 CachedDestinationGateway, RealSubject는 HttpDestinationGateway다. 캐시가 유효하면 복사한 결과를 반환한다.',
 nodes=[(0,0,'describeDestination','Client / 화면 조회'),(1,0,'CachedDestinationGateway','Proxy / TTL·수량 검사'),(2,0,'HttpDestinationGateway','RealSubject / HTTP'),(1,1,'메모리 캐시','성공 결과의 복사본'),(2,1,'FastAPI / TourAPI','캐시 미적중 시 호출')],edges=[(0,1),(1,2),(1,3),(2,4)],
 before='설명을 열 때마다 HTTP 조회.',after='5분·최대 100개 성공 결과만 캐시하며 목록은 위임.',
 tests='frontend/tests/destination-cache.test.mjs: TTL 경계, 수량 제한, 객체 변조 차단, 실패 미캐시·재시도, 잘못된 응답, 캐시 적중·진행 중 취소 테스트 통과.',
 limit='공개 설명만 캐시하며 토큰·개인정보·일정은 저장하지 않는다. 동시에 시작한 미완료 요청은 합치지 않고 최대 5분 정보 지연이 가능하다.'),
]

page('TripPups', f'''
<span class="tag">TERM PROJECT · 최종 보고서</span>
<div class="cover-brand">{logo(115)}<span>TripPups<span style="color:#bd4e2b">.</span></span></div>
<h1>취향으로 고르고,<br>함께 떠나는 여행.</h1>
<p class="subtitle">Firebase 기반 국내 여행 탐색·일정 관리 웹서비스<br>설계·구현·검증 보고서</p>
<div class="cover-meta">{table(['항목','내용'],[
('과목',esc(META['course'])),('성명 / 학번',esc(META['name'])+' / '+esc(META['student_id'])),
('진행 형태',esc(META['team'])),('작성 기준일',esc(META['date'])+' · 한국 시간'),
('저장소',f'<a href="{REPO}">sehwa-song/trippups-platform</a>'),
('JCloud 주소',JCLOUD_LINK),('시연 영상',VIDEO_LINK)],[27,73])}</div>
<p class="cover-summary">React · TypeScript · Firebase Authentication · Cloud Firestore<br>FastAPI · 한국관광공사 TourAPI · 디자인 패턴 8종</p>
{callout('송세화(202346113)의 개인 프로젝트다. 제출 기준 소스는 df4a479이며 JCloud 배포, 최신 CI와 제공된 실제 시연 영상을 근거로 작성했다. 운영 검증과 에뮬레이터 검증의 범위를 구분하고 확인되지 않은 항목은 한계로 명시했다.')}
''',cls='cover')

page('서비스 소개와 구현 범위',f'''
<p>TripPups는 국내 여행지를 취향에 따라 고르고, 관심 장소를 바탕으로 일정을 편집·저장하며, 동행자를 찾는 웹서비스다. 여행 탐색과 일정 기록이 분리되어 생기는 반복 입력을 줄이고 사용자 계정에 여행 정보를 연결하는 것을 목표로 한다.</p>
<div class="two"><div class="box"><h3>대상 사용자</h3><p>국내 여행 후보를 빠르게 비교하고 싶은 개인 여행자, 일정과 관심 장소를 기록하려는 사용자, 비슷한 취향의 동행자를 찾는 사용자.</p></div><div class="box"><h3>해결할 문제</h3><p>여행지 후보의 과다, 일정 편집 과정의 실수, 브라우저를 닫은 뒤 기록 소실, 동행 모집글의 소유권·연락처 공개 범위 관리.</p></div></div>
{table(['기능','사용자 작업','저장·처리'],[
('여행지 탐색·스와이프','카드 탐색, 관심·관심 없음 선택','TourAPI 조회 / 계정별 Firestore 선택 이력'),
('내 여행','지역·기간·예산·스타일 입력, 추천·편집','규칙 기반 추천 / 개인 일정 CRUD'),
('여행 메이트','모집글 등록·수정·마감·삭제','공개 모집글과 비공개 연락처 분리'),
('내 프로필','닉네임·소개·사진·여행 취향 관리','본인 UID의 Firestore 문서'),
('로컬 가이드','101곳과 산책 코스 2개 검색·관심 저장','제공된 기존 자료 이식 / 브라우저 저장'),
('여행 준비 노트','준비물·예산 분담·메모','localStorage / 현재 브라우저에 저장'),
('활동 기록','모임 사진·활동 상세 조회','저장소의 정적 활동 자료')],[20,37,43])}
<h3>범위와 서비스 규칙</h3><p>여행 일정은 1~7일, 하루 최대 4곳이다. 중복 장소와 잘못된 좌표·날짜·시간을 거절한다. 메이트 모집은 최대 30일이며 작성자만 수정·상태 변경·삭제한다. 개인 데이터는 UID별 소유 경로에 저장한다.</p>
{callout('추천은 규칙 기반 점수와 직선 거리로 계산한다. 실시간 교통, 영업시간, 실제 가격·예약, 생성형 AI 여행 상담, 실시간 채팅은 구현 범위에 포함하지 않는다.')}
''','01 · 서비스 소개')

HOME=uri('output/pdf/assets/report-home.png','image/png')
LOGIN=uri('output/pdf/assets/report-login.png','image/png')
page('화면 흐름과 인터페이스',f'''
<div class="screen-grid"><div><img class="screen" src="{HOME}" alt="새 로고가 적용된 실제 홈 화면"><p class="caption">그림 1. 실제 로컬 홈 화면. 흰색 바탕, 주황색 포인트, 사진 배너와 최종 로고.</p></div><div><img class="screen" src="{LOGIN}" alt="Firebase 로그인 화면"><p class="caption">그림 2. 실제 로그인 화면. 이메일·비밀번호, Google 로그인, 회원가입.</p></div></div>
{diagram([(0,0,'탐색 / 스와이프','공개 여행지 확인'),(1,0,'로그인 / 관심 저장','Firebase 사용자 확인'),(2,0,'내 여행','추천 생성·편집·저장'),(0,1,'메이트 목록','공개 읽기'),(1,1,'모집글 작성·관리','로그인·작성자 권한'),(2,1,'새로고침·재로그인','계정 데이터 다시 읽기')],[(0,1),(1,2),(3,4),(4,5)],180)}
{table(['경로','역할','접근'],[('/login','이메일·비밀번호 / Google 로그인 / 회원가입','공개'),('/swipe, /discover','관광지 카드·지역·축제 탐색','공개 탐색, 저장은 로그인'),('/trips, /saved, /account','여행 일정·관심 목록·내 프로필','로그인 필수'),('/mates','공개 모집글·내 글 관리·연락처 확인','작성·연락처는 로그인'),('/guide, /tools, /activities','가이드·준비 노트·활동 기록','공개')],[31,49,20])}
<p class="small">공개 페이지를 비로그인으로 열 수 있는 것은 서비스 설계다. 개인 페이지는 RequireAuth로 보호하고 데이터 요청은 Security Rules로 다시 제한한다. 분할 오프닝은 같은 탭 세션에서 반복하지 않으며 모션 감소 설정을 존중한다.</p>
''','02 · 화면·데이터 설계')

page('시스템 구조와 데이터 모델',f'''
{diagram([(0,0,'React / TypeScript','화면·입력·상태 표시'),(1,0,'Firebase Authentication','사용자 UID / ID 토큰'),(2,0,'Cloud Firestore','개인 일정·프로필·메이트'),(0,1,'FastAPI','토큰 검증·요청 검증'),(1,1,'추천 정책 / 편집 로직','Strategy·Gateway·Editor'),(2,1,'공공데이터 API','TourAPI / 전국문화축제')],[(0,1),(1,2),(0,3),(3,4),(4,5)],190)}
<p>React는 Firebase Web SDK로 인증 상태와 Firestore 저장을 처리한다. 일정 추천 요청에는 ID 토큰을 붙이고 FastAPI의 Admin SDK가 검증한다. 관광정보는 FastAPI가 외부 API에서 조회·정규화한다. Firestore 저장을 FastAPI가 중계하는 구조는 아니다.</p>
{table(['데이터 경로','주요 필드·관계','접근 범위'],[
('users/{uid}','uid, displayName, bio, photoURL, travelInterests, preferredLanguage, 생성·수정 시각','본인 단건 조회·생성·수정'),
('users/{uid}/travelChoices/{id}','여행지 스냅샷, decision, description, 시각','본인 조회·선택·관심 해제'),
('users/{uid}/trips/{tripId}','schemaVersion, title, region, startDate, endDate, budget, style, dayPlaceIds','본인 CRUD'),
('…/trips/{tripId}/days/{index}','index, visits, placeIds, updatedAt / 부모 일정과 연결','본인 / 부모와 원자적 쓰기'),
('matePosts/{postId}','title, ownerId, displayName, region, 기간, interests, status, 시각','공개 읽기 / 작성자 쓰기'),
('…/matePosts/{postId}/private/contact','email, updatedAt / 공개 글의 하위 문서','로그인·모집 상태·기간 제한')],[32,44,24])}
<h3>개인 일정 저장의 일관성</h3><p>여행 정보와 날짜별 방문 문서를 배치·트랜잭션으로 함께 저장한다. Rules의 getAfter로 장소 ID 목록과 수정 시각을 대조한다. 이전 저장 형식은 읽기 호환성을 유지하고 수정 저장 시 schemaVersion 2로 전환한다.</p>
{callout('가이드 관심 장소와 준비 노트의 localStorage 저장은 Firebase 저장 검증에 포함하지 않는다. 현재 브라우저에서만 유지되며 계정·브라우저 간 동기화는 제공하지 않는다.')}
''','02 · 화면·데이터 설계')

page('Firebase 인증과 접근 권한',f'''
<h3>인증 구현</h3><p>LoginPage는 createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup(GoogleAuthProvider), signOut을 사용한다. AuthProvider는 onAuthStateChanged를 구독하고, RequireAuth는 비로그인 사용자를 로그인 화면으로 보낸다. 백엔드는 /api/auth/me와 일정 생성 요청의 Firebase ID 토큰을 검증한다.</p>
{source('frontend/src/pages/LoginPage.tsx',"      if (mode === 'register') await",3)}
{source('firebase/firestore.rules','    function owner(uid)',3)}
{table(['요청자 / 데이터','허용 범위','거절해야 하는 요청'],[
('비로그인 사용자','공개 여행지·메이트 목록 읽기','개인 프로필·일정 읽기, 모집글 작성'),
('로그인 사용자 A','A의 프로필·여행 선택·일정, 본인 모집글 관리','사용자 B의 개인 문서 읽기·수정·삭제'),
('로그인 사용자 B','공개 모집글 읽기, 조건에 맞는 연락처 단건 확인','A의 모집글 수정·삭제, 연락처 목록 조회'),
('메이트 작성자','본인 글·연락처 관리','공개 문서에 이메일 필드 추가'),
('일정 저장 요청','유효한 값과 연결된 날짜 문서의 원자적 변경','중복 장소, 날짜 문서만 독립 변경, 잘못된 기간')],[24,39,37])}
<h3>실제 문제 해결과 검증 범위</h3><p>초기 운영 규칙에는 trips·matePosts 권한이 누락되어 permission-denied가 발생했다. 저장소 규칙을 CLI로 배포한 뒤 공개 목록 조회와 모집글 등록을 확인했다. 제출자가 제공한 실제 JCloud 시연에서는 Google 로그인, 관심 목록, 모집글 수정 결과, 로그아웃 후 개인 페이지의 로그인 전환을 확인했다.</p>
{callout('검증 구분: 운영 화면·시연 영상, 제출자의 이전 CRUD 확인, 에뮬레이터 A/B 직접 요청 테스트를 구분한다. 운영 계정 B의 A 데이터 직접 변경 거절과 일정 전체 CRUD·재로그인 유지의 연속 검증은 이 영상만으로 확인하지 않았다.','pending')}
<p class="small">운영 프로젝트는 trippups이며 에뮬레이터 설정은 꺼져 있다. 서버 Admin SDK 자격 증명과 공개 데이터 조회도 실제 JCloud에서 검증했다. 에뮬레이터의 A/B 허용·거절 결과는 최신 CI의 firebase job 성공으로 교차 확인했다.</p>
''','02 · 화면·데이터 설계')

page('디자인 패턴 적용 개요',f'''
<p>화면·처리 규칙·데이터 접근을 분리하면서 실제 사용자 기능에 서로 다른 패턴 8종을 적용했다. React Context나 Firebase SDK 사용, 단순 파일 분리는 별도의 패턴으로 계산하지 않는다. 다음 8개 페이지에서 선택 이유·참여 요소·구조·핵심 코드·전후 차이·검증·한계를 각각 설명한다.</p>
{table(['패턴','분류','실제 적용 기능','주요 파일'],[(p['name'],p['kind'],p['sub'],'<code>'+esc(p['path'])+'</code>') for p in PATTERNS],[15,10,33,42])}
<div class="two"><div class="box"><h3>변경 전</h3><p>화면이 관심 목록 필터링, 인증 요청, 초안 조립, 편집 배열 변경을 함께 수행했다. 실행 취소가 없고 여행지 설명을 반복 조회했다.</p></div><div class="box"><h3>변경 후</h3><p>추천 준비는 Facade, 통신은 Adapter, 조립은 Builder가 담당한다. 편집 요청은 Command, 복구는 Memento, 알림은 Observer로 분리했다.</p></div></div>
{diagram([(0,0,'MyTripPage','사용자 작업'),(1,0,'Facade → Adapter','개인화 자료·인증·HTTP'),(2,0,'Strategy → Builder','추천 정책·일정 초안'),(0,1,'TripSchedule','편집 요청'),(1,1,'Command → Editor','검증 후 변경'),(2,1,'Memento / Observer','복구·화면 알림')],[(0,1),(1,2),(3,4),(4,5)],180)}
<p class="small">전체 구조·선택 근거의 상세 원본: docs/design-patterns/index.md. 핵심 코드는 제출 기준 소스 SHA에서 읽었으며 파일 링크와 줄 번호도 같은 버전을 가리킨다.</p>
''','03 · 디자인 패턴 8종')

for index,p in enumerate(PATTERNS,1):
    extra = source('frontend/src/features/trips/tripEditor.ts','  #publish(action:',4) if p['name']=='Observer' else ''
    page(f'{index:02}. {p["name"]}',f'''
<p class="intro"><strong>{p['sub']}</strong> <span class="tag">{p['kind']} 패턴</span></p>
<h3>문제와 선택 이유</h3><p>{p['problem']}</p><p>{p['reason']}</p>
<h3>참여 요소와 구조도</h3><p>{p['roles']}</p>
{diagram(p['nodes'],p['edges'])}
<h3>핵심 코드와 적용 위치</h3>{source(p['path'],p['needle'],p['count'])}{extra}
{table(['적용 전','적용 후'],[(p['before'],p['after'])],[50,50])}
<h3>검증 결과</h3><p class="small">{p['tests']}</p>
<h3>장점·복잡도·한계</h3><p class="small">{p['limit']}</p>
''','03 · 디자인 패턴 8종',cls='pattern')

page('검증 결과와 오류 개선',f'''
{table(['검사','결과','근거·범위'],[
('프런트엔드 단위 테스트','25개 통과','보고서 작성 중 npm.cmd test 재실행'),
('백엔드 단위·API 테스트','10개 통과','unittest 재실행 / 외부 응답은 모의 처리'),
('TypeScript·제품 빌드','통과','보고서 작성 중 npm.cmd run build 재실행'),
('Firebase 에뮬레이터','기존 로컬 23개 통과','Rules·실제 저장 모듈·A/B 직접 요청. 이번 작성 중 재실행하지 않음'),
('실제 TourAPI 목록·상세','HTTP 200','6개 카테고리 30건, 문화시설 5건, 상세 179자'),
('실행 중인 앱 API 프록시','HTTP 200 / 5건','localhost:5173/api/destinations?category=culture&page=1'),
('GitHub Actions','4개 job 성공',f'제출 소스 df4a479의 <a href="{CI}">frontend·backend·firebase·deployment</a>'),
('반응형 로고·레이아웃','가로 넘침 없음','실제 1440·768·390·320px / PC 간격 10px·모바일 8px')],[29,22,49])}
<p class="small">JCloud 외부 검사도 통과했다. 관광정보 문화 5건·상세 179자, 축제 29건이 HTTP 200으로 반환되었고 지도·마커 표시를 확인했다. 웹·API 컨테이너는 healthy이며 서버 Firebase 자격 증명도 검증했다.</p>
<h3>관광정보 API: 성공 응답을 오류로 처리하던 문제</h3><p>공식 API는 HTTP 200, resultCode "0000", resultMsg "OK"를 반환했다. 기존 코드는 "00"과 "0"만 성공으로 인식해 정상 응답을 502로 표시했다. "0000"을 성공 코드에 추가하고, 오류 코드가 성공으로 바뀌지 않는 회귀 테스트를 추가했다.</p>
{source('backend/app/destinations.py','        if code not in',2)}
<h3>저장 실패와 원본 보존</h3><p>에뮬레이터 검증에서는 쓰기 거절 시 성공 메시지를 표시하지 않고 입력 초안과 기존 데이터를 유지했다. 다른 화면이 먼저 수정한 일정의 오래된 저장은 충돌 안내와 함께 거절했다. 실제 Firebase의 메이트 CRUD는 사용자 확인 결과로 별도 기록한다.</p>
{callout('한계: JCloud 외부 접속·공개 API·지도·자격 증명과 제공 영상의 핵심 화면을 검증했다. 운영 개인 일정의 전체 CRUD·재로그인 유지 및 운영 A/B 직접 요청의 연속 검증은 미확인으로 남긴다. 확인한 결과와 자동화 테스트 결과를 혼동하지 않는다.','pending')}
''','04 · 검증 결과')

DEMO_MATE = uri('output/pdf/assets/demo-mate-updated.png','image/png')
DEMO_LOGIN = uri('output/pdf/assets/demo-login-protected.png','image/png')
page('실제 시연과 권한 검증 기록',f'''
<p>제출자가 제공한 JCloud 시연 영상의 실제 화면을 검토했다. 아래 시각은 원본 영상 기준이며 1.06배속 제출용 사본에서는 조금 앞당겨진다. 준비 상태·수행 동작·예상 결과·실제 결과를 구분해 기록한다.</p>
<div class="screen-grid"><div><img class="screen" src="{DEMO_MATE}" alt="JCloud 모집글 수정 성공 화면"><p class="caption">그림 3. 원본 2:10 부근. 제목·지역 변경 후 모집글 수정 성공 안내.</p></div><div><img class="screen" src="{DEMO_LOGIN}" alt="비로그인 개인 페이지 접근의 로그인 화면"><p class="caption">그림 4. 원본 2:15~2:30 부근. 로그아웃 후 /trips 접근 시 로그인 화면.</p></div></div>
{table(['준비 상태·수행 동작','예상 결과','실제 결과·근거'],[
('비로그인 → Google 계정 선택','인증 후 회원 메뉴 표시','원본 0:18~0:30 로그인 화면·Google 창·로그아웃 메뉴 확인'),
('로그인 → 관심 여행지 목록 열기','저장한 후보 목록 표시','원본 1:00 관심 여행지 4곳과 실제 장소 설명 표시'),
('본인 모집글 제목·지역 수정 후 저장','변경 내용과 성공 안내 표시','원본 1:45~2:10 제주 → 전남, 제목 변경 및 수정 성공 안내 확인'),
('로그아웃 → /trips 직접 접근','개인 페이지 대신 로그인 요구','원본 2:15~2:30 로그인 화면 표시 확인'),
('에뮬레이터 A/B·비로그인 직접 요청','본인 허용, 비로그인·타인 거절','rules·storage·mates 테스트를 실행하는 df4a479 firebase CI job 성공')],[36,25,39])}
<h3>재현과 증거의 구분</h3><p class="small">운영 화면은 실제 제공 영상과 외부 브라우저 검사에 근거한다. 직접 권한 요청은 frontend/tests/firebase의 제품 저장 모듈·Rules 테스트에 근거하며 운영 계정 B의 직접 요청 화면으로 대체하지 않는다. 제출 영상의 패턴 설명은 보고서 6쪽 목록·구조도와 연결된다.</p>
{callout('남아 있는 검증 한계: 영상만으로 운영 일정 전체 CRUD·새로고침·재로그인 유지, 운영 A/B 직접 요청을 모두 입증하지는 않는다. 해당 항목의 에뮬레이터 결과와 운영 화면 확인 범위를 분리해 제시한다.','pending')}
''','04 · 실제 화면·권한 검증')

page('배포 구성과 재현 방법',f'''
<p>JCloud에서는 Nginx가 React 빌드 결과를 제공하고 같은 주소의 /api 요청을 내부 FastAPI 컨테이너로 전달한다. 직접 경로 접속·새로고침은 SPA 라우팅으로 처리한다. Firebase 설정은 프런트엔드 빌드에 반영하고, 서버 키·서비스 계정은 서버 런타임에서 제공한다.</p>
{diagram([(0,0,'외부 브라우저','JCloud 서비스 URL'),(1,0,'Nginx / React dist','프런트엔드 정적 화면'),(2,0,'FastAPI 컨테이너','/api 프록시'),(1,1,'Firebase','Auth / Firestore 직접 연결'),(2,1,'공공데이터포털','관광지·축제 조회')],[(0,1),(1,2),(1,3),(2,4)],185)}
{table(['항목','현재 상태'],[('JCloud 서버·컨테이너','Ubuntu 24.04 / Docker Engine·Compose 설치. 웹·API 모두 healthy, 내부 HTTP 80번 포트 사용'),('GitHub deployment job','기존 CI 빌드·스모크 검사 성공과 실제 서버 배포를 구분'),('JCloud 실제 외부 접속',JCLOUD_LINK+'<br>홈·SPA 경로·API 프록시·정적 파일 검사 통과'),('Firebase·지도 도메인','승인 도메인 s.jedutools.io, 지도 허용 사이트에 배포 주소 추가. 지도·마커 표시 확인'),('최종 서비스 유지','채점 기간 동안 서버와 접근 권한 유지 필요')],[34,66])}
<h3>로컬 실행·테스트</h3><pre>cd frontend
npm.cmd ci
npm.cmd run dev
# 다른 터미널: backend에서 가상환경과 requirements 설치 후
./.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
# 프런트엔드: npm.cmd test / npm.cmd run build
# 백엔드: python -m unittest discover -s tests -v</pre>
<p class="small">Firebase Rules 재현: frontend에서 npm.cmd run test:firebase (Node 24.12 이상·Java 21 이상). 서버 배포: 환경 준비 후 bash deploy/up.sh. 외부 경로 확인: python3 deploy/smoke.py &lt;JCloud 주소&gt;. 자세한 환경 변수 이름과 실행 순서는 README.md 및 docs/deployment/jcloud.md 참조.</p>
{callout('채점 재현: Google 로그인 또는 이메일 회원가입·로그인 → 관심 저장 → 내 여행 추천·편집·저장 → 메이트 관리 → 로그아웃 후 보호 경로 확인. 운영 전체 CRUD·재로그인 유지와 A/B 직접 요청의 미확인 범위는 앞쪽 검증 기록에 명시했다.')}
''','05 · 개발 과정·배포')

page('개발 과정·기여와 자료 활용',f'''
{table(['단계 / 커밋','변경과 근거'],[('07309e2','디자인 패턴 8종을 추천·편집·설명 조회의 실제 흐름에 적용하고 테스트 추가'),('b94f630','일정 저장 구조를 날짜 문서로 분리하고 권한·원자성·충돌 검증 보완'),('f955d61','기존 소스의 로컬 가이드·준비 도구 이식, 디자인·사진 출처 정리'),('e717d3a','Firebase 연동 관련 변경'),('454e741','공공데이터 API 연결 및 성공 코드 처리 수정'),('8c7a5ca → df4a479','최종 로고·보고서 정보·JCloud 배포 수정. df4a479의 CI 4개 job 성공')],[28,72])}
<h3>기존 코드와 직접 변경한 부분</h3><p>사용자 제공 Tour_modoo-dev.zip에서 장소·코스·사진 출처 자료와 가이드·준비 도구의 기능 흐름을 참고했다. 공개 출처가 있는 장소 101곳, 산책 코스 2개와 사진 7개를 이식했고, 현재 React/Firebase 구조에 맞춰 검색·조건 필터·저장·예산·체크리스트를 재구현했다. 외부 로그인 서버·운영 CRM·AI 전화 예약은 이식 범위에서 제외했다.</p>
<h3>AI 사용과 사용자 확인</h3><p>코드·문서 초안, 디자인 조정, 테스트 작성, API·브라우저 검증에 Codex를 사용했다. Firebase 서비스별 역할, 권한 규칙, TourAPI 성공 코드 등은 소스·실제 응답·테스트로 대조했다. 최종 로고는 사용자가 제공한 생성 이미지이며 원본과 투명 배경을 유지하고 표시 영역만 조정했다. 제출자는 각 코드와 설계 선택을 직접 확인하고 설명해야 한다.</p>
<h3>출처와 라이선스</h3><p>로컬 사진은 docs/guide-photo-credits.md에 원본·저작자·라이선스를 기록했다. TourAPI 이미지는 코드상 공공누리 제1유형으로 확인된 이미지에 한해 표시한다. Pretendard Variable은 자체 제공하며 SIL OFL 라이선스 파일을 함께 보관한다. 사진은 화면에 맞춰 크롭되어 표시될 수 있다.</p>
{table(['개인 프로젝트 기여 항목','내용'],[('성명·학번',esc(META['name'])+' / '+esc(META['student_id'])),('진행 형태',esc(META['team'])),('개인별 담당·검증','송세화 1인 진행. 기존 자료와 AI 활용 범위는 본문에 별도 기재하며 실제 커밋·검증 기록을 근거로 제시한다.'),('Issue·PR 기록','기존 GitHub 조회 기준 Issue·PR 기록 없음. 커밋과 검증 기록으로 변경 근거 제시')],[29,71])}
''','05 · 개발 과정·기여')

page('제출 전 확인과 참고 자료',f'''
{table(['제출 항목','제출 정보'],[('GitHub 저장소',f'<a href="{REPO}">{REPO}</a>'),('제출 기준 소스 SHA','<code>'+esc(SOURCE_REF)+'</code>'),('보고서 버전 구분','본 보고서는 위 소스를 기준으로 시연 영상·제출 정보를 정리한 후속 문서다. 문서 정리와 앱 소스 버전을 구분한다.'),('JCloud 접속 주소',JCLOUD_LINK),('로그인 방법','Google 로그인 또는 이메일 회원가입 후 로그인. 별도 테스트 계정 정보를 제공한다면 LMS에만 기입'),('시연 영상',VIDEO_LINK+'<br>영상과 저장소 링크는 채점자가 열람할 수 있도록 유지'),('LMS 제출','송세화 / 202346113 / 개인 프로젝트. 보고서 PDF 첨부, 저장소·커밋 SHA·JCloud·로그인 방법·영상 링크 작성')],[28,72])}
<h3>참고 자료와 저장소 내 근거</h3>
<ol class="sources">
<li>수업 제공 「Term_Project_안내문 (1).pdf」, 8쪽. 필수 기술·패턴 8종·JCloud 배포·보고서 구성·시연·LMS 제출 기준.</li>
<li><a href="{REPO}">TripPups GitHub 저장소</a>. README.md, docs/architecture/, docs/design-patterns/index.md, docs/verification/, docs/development-log/.</li>
<li><a href="{CI}">최신 GitHub Actions 실행</a>. 제출 소스 df4a479 기준 frontend·backend·firebase·deployment 모두 성공.</li>
<li><a href="https://firebase.google.com/docs/auth/web/start">Firebase Authentication Web</a> / <a href="https://firebase.google.com/docs/firestore/security/get-started">Cloud Firestore Security Rules</a> / <a href="https://firebase.google.com/docs/rules/manage-deploy">Rules 배포</a>.</li>
<li><a href="https://www.data.go.kr/data/15101578/openapi.do">한국관광공사 국문 관광정보 서비스_GW</a>. KorService2 목록·상세 응답을 실제 검증. 전국문화축제표준데이터는 별도 API.</li>
<li>사용자 제공 Tour_modoo-dev.zip 및 「성숙한 여행자와 황금빛 지구본.png」. 이식 범위·사진 출처는 docs/development-log/06-legacy-guide-and-details.md와 docs/guide-photo-credits.md에 기록.</li>
</ol>
{callout('영상 파일 검토: 제공 원본은 3분 8.07초다. 내용·음성을 보존한 1.06배속 제출용 사본은 2분 57.47초다. Drive에 실제 공유한 파일도 과제의 1~3분 기준에 맞는지 확인한다. 영상의 실제 화면 검증 기록은 16쪽에 정리했다.')}
<p class="small">안내문 제출 마감: 2026-12-15 23:59 한국 시간. 공유 링크의 외부 열람, 업로드된 영상 길이, LMS 제출 완료 여부와 채점 기간 서비스 유지는 제출 시 확인한다. 비밀키·환경 파일·개인 계정 비밀번호는 제출물에 포함하지 않는다.</p>
''','부록 · 제출 정보·참고 자료')

assert len(PAGES)==19, len(PAGES)
sections=[]
for number,p in enumerate(PAGES,1):
    heading='' if p['cls']=='cover' else f'<p class="kicker">{p["section"]}</p><h2>{p["title"]}</h2>'
    sections.append(f'<section class="sheet {p["cls"]}" data-page="{number}"><header class="running"><span>TripPups · TERM PROJECT</span><span>2026.12.15 / 최종 보고서</span></header><main class="pagebody">{heading}{p["body"]}</main><footer class="footer"><span>{p["section"] or "서비스 구현·설계·검증"}</span><span>{number:02} / {len(PAGES):02}</span></footer></section>')
document='<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>TripPups Term Project 최종 보고서</title><style>'+CSS+'</style></head><body>'+''.join(sections)+'</body></html>'
target=OUT/'TripPups_Term_Project_Report_Final.html'
target.write_text(document,encoding='utf-8')
print(json.dumps({'html':str(target),'pages':len(PAGES),'head':HEAD,'missing_fields':[k for k,v in META.items() if '확인 요청' in v]},ensure_ascii=True))

