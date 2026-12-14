# JCloud 배포

React 빌드 결과는 Nginx가 제공하고, 같은 주소의 `/api/` 요청은 내부 FastAPI 컨테이너로 전달한다. `/trips`, `/saved`, `/account`의 직접 접속·새로고침은 `index.html`로 처리한다. 프런트엔드의 Firebase 설정은 빌드에 들어가며 서버 API 키와 서비스 계정은 런타임 설정으로만 제공한다.

## 2026-12-14 확인 결과

| 항목 | 결과 |
| --- | --- |
| 제출 후보 커밋 `b94f630`의 Actions | frontend·backend·firebase 모두 성공. [실행 결과](https://github.com/sehwa-song/trippups-platform/actions/runs/49153359492) |
| 로컬 배포 이미지 | Node 24 + Nginx, Python 3.13 API 빌드 성공 |
| 컨테이너 상태 | web·api 모두 healthy |
| Nginx 검사 | `nginx -t` 통과 |
| HTTP 스모크 검사 | 홈·SPA 직접 경로·헬스·인증 API 프록시 통과. 없는 정적 파일·개발 소스·환경 파일은 404 |
| 배포 패키지 | 소스별 해시 manifest와 아카이브 체크섬 생성. `.env`·키·서비스 계정·의존성 폴더 제외 확인 |
| 로컬 웹 환경 변수 | 잘못된 따옴표·쉼표 형식 수정. 비밀 설정은 Git에 추가하지 않음 |
| JCloud 서버 | 저장된 SSH 접속 정보로 연결 거절. 서버 상태·접속 경로 확인 필요 |
| 운영 Firebase | 프로젝트 `trippups` 인증 설정 조회 성공. 현재 서비스 계정으로 Firestore DB·Rules 조회는 403. 콘솔은 Google 본인 인증 대기 |
| 실제 TourAPI | 키 미설정. 기존 축제용 키의 관광정보 조회는 HTTP 403 |

로컬 검사는 웹서버 제공·라우팅·컨테이너 상태의 근거다. 운영 Rules를 반영하거나 JCloud 외부 주소에서 로그인·저장을 완료한 상태는 아니다. 본 문서의 새 deployment CI job은 커밋·push 후 실행 결과를 확인한다.

## 서버 준비

서버의 OS·기존 서비스·사용 가능한 포트를 먼저 확인하고 Docker Engine과 Compose plugin을 준비한다. 기존 웹서버가 있다면 사용 중인 포트를 덮어쓰지 않고 JCloud에 지정된 포트를 사용한다. 외부 포트 포워딩 대상과 `APP_HTTP_PORT`를 맞춘다.

다음 파일을 서버에 별도로 준비한다. 이 파일들은 배포 아카이브에 포함하지 않는다.

| 파일 | 설정 |
| --- | --- |
| `frontend/.env.local` | `frontend/.env.example`의 웹 앱 설정. 프런트엔드 Firebase 프로젝트는 운영 프로젝트와 일치 |
| `backend/.env` | 실제 축제 키, 승인된 `TOUR_API_SERVICE_KEY`, 같은 `FIREBASE_PROJECT_ID` |
| `.env.deploy` | `.env.deploy.example`을 복사해 포트·릴리스 태그·서버의 서비스 계정 파일 경로 지정 |
| 서비스 계정 JSON | `FIREBASE_CREDENTIALS_FILE`이 가리키는 별도 파일. 이미지와 Git에 넣지 않음 |

API 컨테이너는 UID/GID `10001`로 실행한다. Linux 서버의 서비스 계정 파일은 배포 사용자 소유와 GID `10001`, 모드 `0640` 등으로 설정해 해당 컨테이너가 읽을 수 있게 한다. 파일은 `/run/secrets/firebase_admin`에 읽기 전용으로 연결한다. 서버의 Windows 로컬 자격 증명 경로를 그대로 사용하지 않는다.

Firebase Authentication의 승인 도메인과 Google Maps 브라우저 키의 사이트 제한에 실제 배포 주소를 맞춘다. 운영 Rules는 기존 소스를 백업하고 저장소 규칙과 비교·병합한 후 반영한다. 이번 일정 저장 구조는 변경된 프런트엔드와 Rules를 함께 반영해야 한다.

## 배포 파일 생성

프로젝트 루트에서 실행한다.

```powershell
python deploy/package_release.py
```

`tmp/releases/`에 소스 아카이브와 SHA-256 체크섬 파일을 만든다. 아카이브의 `release-manifest.json`에는 원본 Git SHA, 미커밋 변경 여부, 포함한 파일별 해시가 있다. 제출 버전의 SHA를 고정하려면 변경을 커밋한 뒤 패키지를 다시 만든다. 패키지에는 실제 환경 변수·개인 키·서비스 계정이 들어가지 않는다.

아카이브를 JCloud의 새 릴리스 디렉터리에 전송하고 압축을 푼다. 서버에 이전 배포가 있으면 해당 소스·환경 설정·사용하던 이미지 태그를 보관한 상태로 진행한다.

## 서버 실행

별도의 환경 설정을 준비한 릴리스 루트에서 실행한다.

```bash
python3 deploy/check_env.py
bash deploy/up.sh
```

설정 검사는 필요한 값의 존재, Firebase 프로젝트 일치, Emulator 설정 제외, 서비스 계정 프로젝트 일치 등을 확인한다. 값과 토큰은 출력하지 않는다. `up.sh`는 검사 → 이미지 빌드 → healthy 대기 순서로 진행하며, API 포트는 호스트에 공개하지 않는다.

빌드가 성공한 뒤 서비스를 교체한다. 파일 변경 후 단순 컨테이너 재시작만 하면 웹 설정은 바뀌지 않으므로, 프런트엔드 Firebase·지도 설정을 바꿨다면 이미지를 다시 빌드한다.

```bash
python3 deploy/smoke.py http://<외부주소>:<외부포트>
```

스모크 검사는 계정 데이터를 바꾸지 않는다. 다음으로 외부 브라우저에서 로그인 → 관심 저장 → 일정 생성·저장·수정·삭제 → 새로고침·재로그인을 확인한다. 잘못된 로그인, 비로그인 보호 경로, 저장 실패와 다른 사용자 접근의 결과를 기록한다. HTTPS 또는 상위 프록시가 있는 경우에도 최종 외부 주소에서 동일하게 확인한다.

## 배포 후 확인할 항목

- 실제 TourAPI와 축제 API가 정상 데이터를 반환하는지 확인한다.
- 운영 Rules가 새 날짜별 일정 문서를 허용하고 타인의 요청은 거절하는지 확인한다.
- 제출 대상 커밋의 Actions에서 새 `deployment` job도 성공했는지 확인한다.
- JCloud 접속 주소·로그인 방법·최종 SHA·검증 결과를 README와 보고서에 반영한다.

구성 참고: [Compose secrets](https://docs.docker.com/compose/how-tos/use-secrets/), [Compose 환경 변수](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/), [Nginx try_files](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files).
