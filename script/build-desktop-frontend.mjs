import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, {
    cwd: rootDir,
    stdio: 'inherit',
    env,
    shell: process.platform === 'win32',
  });
  if (result.error) {
    console.error(`[build-desktop-frontend] Failed to run ${command}:`, result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log('[build-desktop-frontend] Building backend content...');
run(npmCmd, ['--prefix', 'backend', 'run', 'build']);

console.log('[build-desktop-frontend] Exporting static API JSON...');
run(process.execPath, [path.join(rootDir, 'script', 'export-static-api.mjs')]);

console.log('[build-desktop-frontend] Building frontend with static API enabled...');
run(npmCmd, ['--prefix', 'frontend', 'run', 'build'], {
  ...process.env,
  VITE_STATIC_API: 'true',
});
