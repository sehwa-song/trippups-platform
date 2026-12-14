"""배포 URL의 SPA 경로·API 프록시·정적 파일 제공 확인. 계정 데이터는 변경하지 않습니다."""
import argparse
import json
from urllib.error import HTTPError
from urllib.parse import urljoin
from urllib.request import urlopen

parser = argparse.ArgumentParser()
parser.add_argument('url')
args = parser.parse_args()
base = args.url.rstrip('/') + '/'
if not base.startswith(('http://', 'https://')):
    parser.error('An HTTP(S) deployment URL is required')

def read(path):
    try:
        with urlopen(urljoin(base, path.lstrip('/')), timeout=20) as response:
            return response.status, response.headers, response.read()
    except HTTPError as error:
        return error.code, error.headers, error.read()

home_status, headers, home = read('/')
assert home_status == 200 and b'id="root"' in home, 'Frontend index is unavailable'
for path in ['/discover', '/guide', '/tools', '/mates', '/activities', '/trips', '/saved', '/account', '/login']:
    status, _, content = read(path)
    assert status == 200 and content == home, f'SPA fallback failed: {path}'
status, _, content = read('/health')
assert status == 200 and json.loads(content) == {'status': 'ok'}, 'API health proxy failed'
status, _, content = read('/api/auth/me')
assert status == 401 and 'detail' in json.loads(content), 'API authentication route was rewritten to HTML'
for path in ['/assets/missing.js', '/.env', '/tests/trip-editor.html', '/src/main.tsx']:
    status, _, _ = read(path)
    assert status == 404, f'Unexpected content exposed: {path}'
print(json.dumps({'url': base, 'frontend': 'ok', 'spa_routes': 'ok', 'api_proxy': 'ok', 'missing_assets_and_source': '404'}))
