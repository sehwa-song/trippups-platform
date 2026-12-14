"""배포 설정 확인. 값·토큰·개인 키를 출력하지 않습니다."""
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]

def env_file(path):
    result = {}
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        text = line.strip()
        if not text or text.startswith('#'):
            continue
        match = re.fullmatch(r'(?:export\s+)?([A-Z_0-9]+)\s*=\s*(.*)', text)
        if not match:
            raise ValueError(f'{path.name}: invalid environment variable syntax')
        value = match.group(2).strip()
        if value[:1] in {'"', "'"}:
            if len(value) < 2 or value[-1] != value[0]:
                raise ValueError(f'{path.name}: invalid quoting for {match.group(1)}')
            value = value[1:-1]
        result[match.group(1)] = value
    return result

def check():
    frontend = env_file(ROOT / 'frontend/.env.local')
    backend = env_file(ROOT / 'backend/.env')
    deployment = env_file(ROOT / '.env.deploy')
    missing = []
    for suffix in ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'STORAGE_BUCKET', 'MESSAGING_SENDER_ID', 'APP_ID']:
        key = 'VITE_FIREBASE_' + suffix
        if not frontend.get(key):
            missing.append(key)
    for key in ['DATA_GO_KR_SERVICE_KEY', 'TOUR_API_SERVICE_KEY', 'FIREBASE_PROJECT_ID']:
        if not backend.get(key):
            missing.append(key)
    if missing:
        raise ValueError('Missing configuration: ' + ', '.join(missing))
    project = frontend['VITE_FIREBASE_PROJECT_ID']
    if project.startswith('demo-') or project != backend['FIREBASE_PROJECT_ID']:
        raise ValueError('Frontend/backend must use the same production Firebase project')
    if frontend.get('VITE_USE_FIREBASE_EMULATORS', '').lower() == 'true' or any(backend.get(key) for key in ['FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST']):
        raise ValueError('Emulator configuration cannot be used for production')
    port = int(deployment.get('APP_HTTP_PORT', '80'))
    if not 1 <= port <= 65535:
        raise ValueError('Invalid APP_HTTP_PORT')
    path = Path(deployment.get('FIREBASE_CREDENTIALS_FILE', 'deploy/secrets/firebase-admin.json'))
    if not path.is_absolute():
        path = ROOT / path
    account = json.loads(path.read_text(encoding='utf-8-sig'))
    if account.get('type') != 'service_account' or account.get('project_id') != project:
        raise ValueError('Service account does not match the production project')
    print(json.dumps({'configuration': 'ok', 'project': project, 'http_port': port}))

if __name__ == '__main__':
    try:
        check()
    except (OSError, ValueError, KeyError) as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
