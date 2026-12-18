import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const viteBin = path.resolve(rootDir, 'node_modules/vite/bin/vite.js');
const pwBin = path.resolve(rootDir, 'node_modules/playwright/cli.js');
const port = Number(process.env.PW_PORT ?? '4173');
const distIndex = path.resolve(rootDir, 'dist/index.html');

if (!fs.existsSync(distIndex) || process.env.PW_FORCE_BUILD === '1') {
  const buildResult = spawnSync(process.execPath, [viteBin, 'build'], {
    cwd: rootDir,
    stdio: 'inherit',
  });
  if (buildResult.status !== 0) {
    process.exit(buildResult.status ?? 1);
  }
}

const server = await preview({
  root: rootDir,
  preview: {
    port,
    strictPort: true,
    host: '127.0.0.1',
  },
});

const pwArgs = [pwBin, 'test', ...process.argv.slice(2)];
const child = spawn(process.execPath, pwArgs, {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    PW_PORT: String(port),
  },
});

const exitCode = await new Promise((resolve) => {
  child.on('exit', (code) => resolve(code ?? 1));
  child.on('error', () => resolve(1));
});

try {
  server.httpServer.closeAllConnections?.();
  server.httpServer.close();
} catch {
  // Ignore shutdown errors after Playwright finishes.
}
process.exit(exitCode);
