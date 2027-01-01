"""Run with Python 3 from a Git checkout. Checks paths and common frontend credential patterns."""
from pathlib import Path
import subprocess, sys
root = Path(__file__).resolve().parents[1]
def git(*args):
    return subprocess.run(['git', *args],cwd=root,capture_output=True,text=True)
from integrity import check_frontend
for frontend in ("web", "web-react"):
    check_frontend(root / "apps" / frontend)
if not (root/'.git').exists():
    sys.exit('Initialize Git in the TrustLayer root first.')
blocked = ['apps/api/.env','apps/web-react/.env.local','secrets/key.pem','uploads/input.jpg',
           'research/training/datasets/raw.csv','reports/result.pdf','backups/db.dump',
           'packages/detector/models/onnx/weights.onnx','apps/web-react/dist/index.html']
errors=[p for p in blocked if git('check-ignore','--no-index','-q',p).returncode!=0]
tracked=git('ls-files','-ci','--exclude-standard')
if tracked.returncode: sys.exit(tracked.stderr)
errors += tracked.stdout.splitlines()
for folder in ['apps/web-react/public','apps/web-react/dist']:
    for p in (root/folder).rglob('*'):
        if p.is_file() and p.name!='.gitkeep' and (p.name.startswith('.') or p.suffix.lower() not in
            {'.html','.css','.js','.mjs','.woff','.woff2','.webp','.jpg','.jpeg','.png','.svg','.ico','.webmanifest'}):
            errors.append(str(p))
if errors: sys.exit('Review these paths before publishing:\n'+'\n'.join(errors))
print('Layout checks passed. Review file contents separately before committing.')
