"""비밀 설정·개인 키·개발 의존성을 제외한 배포 소스 아카이브를 만듭니다."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'tmp/releases'
ITEMS = ['compose.yaml', '.dockerignore', '.env.deploy.example', 'frontend/Dockerfile',
    'frontend/package.json', 'frontend/package-lock.json', 'frontend/index.html',
    'frontend/tsconfig.json', 'frontend/vite.config.ts', 'frontend/src', 'frontend/public',
    'backend/Dockerfile', 'backend/.dockerignore', 'backend/requirements.txt', 'backend/app', 'deploy']

def include(path):
    relative = path.relative_to(ROOT)
    return not (path.is_symlink() or any(part in {'secrets', '__pycache__', '.venv', 'node_modules', 'tmp'} for part in relative.parts)
        or path.suffix.lower() in {'.pem', '.key', '.pyc', '.p12'}
        or ('firebase-adminsdk' in path.name) or path.name.startswith('service-account')
        or (path.name.startswith('.env') and not path.name.endswith('.example')))

def main():
    files = {}
    for item in ITEMS:
        path = ROOT / item
        for file in ([path] if path.is_file() else sorted(path.rglob('*'))):
            if file.is_file() and include(file):
                files[file.relative_to(ROOT).as_posix()] = file
    assert all(name in files for name in ['compose.yaml', 'deploy/nginx.conf', 'backend/Dockerfile', 'frontend/Dockerfile'])
    hashes = {name: hashlib.sha256(file.read_bytes()).hexdigest() for name, file in sorted(files.items())}
    digest = hashlib.sha256(json.dumps(hashes, sort_keys=True).encode()).hexdigest()
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    dirty = bool(subprocess.check_output(['git', 'status', '--porcelain'], cwd=ROOT, text=True).strip())
    manifest = json.dumps({'git_commit': revision, 'worktree_changes': dirty, 'content_sha256': digest, 'files': hashes}, indent=2).encode()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    archive = OUTPUT / f'trippups-{revision[:12]}-{digest[:12]}.tar.gz'
    with tarfile.open(archive, 'w:gz') as bundle:
        for name, file in sorted(files.items()):
            entry = bundle.gettarinfo(str(file), arcname=name)
            entry.mode = 0o755 if file.suffix == '.sh' else 0o644
            entry.uid = entry.gid = 0
            entry.uname = entry.gname = ''
            with file.open('rb') as source:
                bundle.addfile(entry, source)
        entry = tarfile.TarInfo('release-manifest.json')
        entry.size = len(manifest)
        bundle.addfile(entry, io.BytesIO(manifest))
    checksum = hashlib.sha256(archive.read_bytes()).hexdigest()
    archive.with_suffix(archive.suffix + '.sha256').write_text(f'{checksum}  {archive.name}\n', encoding='utf-8')
    print(json.dumps({'archive': str(archive), 'files': len(files), 'bytes': archive.stat().st_size, 'worktree_changes': dirty}))

if __name__ == '__main__':
    main()
