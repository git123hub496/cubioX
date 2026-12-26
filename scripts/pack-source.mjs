// Bundles the project into public/cubiox-source.tar.gz for install-cubiox.sh.
// The archive is served publicly, so secrets and large binaries stay out.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Write outside the project first so tar never reads its own output.
const tmp = mkdtempSync(path.join(tmpdir(), 'cubiox-'));
const archive = path.join(tmp, 'cubiox-source.tar.gz');

const excludes = [
  'node_modules',
  '.git',
  './dist',
  './public/cubiox-source.tar.gz',
  // secrets
  '.env',
  '.env.*',
  // generated files and app packages
  './dev-dist',
  './.aistudio',
  './ctat-workspace',
  './ctct-workspace',
  './public/downloads/ctat',
  './public/downloads/ctct',
  '*.apk',
  '*.aab',
];

try {
  execFileSync('tar', ['-czf', archive, ...excludes.map((e) => `--exclude=${e}`), '.'], {
    cwd: root,
    stdio: 'inherit',
  });
  copyFileSync(archive, path.join(root, 'public', 'cubiox-source.tar.gz'));
  console.log('Created public/cubiox-source.tar.gz');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
