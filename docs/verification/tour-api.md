# 관광정보 API 연결 검증

2026-12-15 한국 시간 기준. 로컬 프로젝트의 실제 설정과 한국관광공사 공식 API로 확인했다. 키 값은 문서와 로그에 포함하지 않았다.

## 인증키와 활용 승인

공공데이터포털은 사용자에게 발급한 서비스키를 여러 서비스에 공통으로 사용할 수 있다. 키가 같아도 이용하려는 서비스의 활용 신청과 승인이 필요하다. [공식 안내 FAQ](https://bigdata.gyeongnam.go.kr/board/list.gn?boardId=BBS_0000003&categoryCode1=BIG%2CPUB%2CCOMMON%2CCENTER&menuCd=DOM_000000111005000000&paging=ok&startPage=2)

- `DATA_GO_KR_SERVICE_KEY`: 전국문화축제표준데이터.
- `TOUR_API_SERVICE_KEY`: [한국관광공사 국문 관광정보 서비스_GW](https://www.data.go.kr/data/15101578/openapi.do). 일반 인증키 Decoding 값을 사용한다.
- 두 환경 변수의 값이 같아도 정상이다. 실제 값은 Git에서 제외한 `backend/.env`에 둔다.

## 발견한 문제와 수정

초기에는 키 누락으로 로컬 서버가 503을 반환했고, 키 설정 후 공식 API의 403 응답을 확인했다. 이후 재확인에서 공식 API가 HTTP 200과 `resultCode: "0000"`, `resultMsg: "OK"`를 반환했다. 기존 파서는 `"00"`과 `"0"`만 성공으로 인식해 이 응답을 502로 잘못 처리했다.

`backend/app/destinations.py`에서 실제 응답의 `"0000"`도 성공으로 처리하도록 수정했다. 오류 코드는 계속 거절한다. `backend/tests/test_tour_api.py`에 현재 성공 코드와 이전 코드, 오류 코드에 대한 회귀 테스트를 추가했다.

## 실제 결과

| 검사 | 결과 |
| --- | --- |
| 공식 문화시설 목록을 제품 API로 조회 | HTTP 200, 5건 |
| 국립공주박물관 상세 조회 | HTTP 200, 설명 179자 |
| 전체 카테고리 목록 | HTTP 200, 30건. nature/culture/food/festival/activity/local 포함 |
| 현재 실행 중인 로컬 백엔드 목록 조회 | HTTP 200, 5건 |
| 백엔드 자동화 테스트 | 10개 통과 |

목록과 상세 검증은 실제 외부 관광 데이터를 사용한다. 전체 30건 검사는 새 설정을 읽은 프로세스에서 제품 FastAPI 라우터를 통해 수행했다. 이 기록은 로그인 사용자의 일정 생성·Firestore 저장이나 JCloud 배포까지 검증한 결과는 아니다. 배포 서버의 키 설정과 실제 도메인에서의 핵심 흐름은 별도로 확인한다.
