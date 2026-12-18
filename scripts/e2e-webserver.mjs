import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const viteBin = path.resolve(rootDir, 'node_modules/vite/bin/vite.js');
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

const shutdown = () => {
  try {
    server.httpServer.closeAllConnections?.();
    server.httpServer.close(() => process.exit(0));
  } catch {
    process.exit(0);
  }
  setTimeout(() => process.exit(0), 150).unref();
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
if (process.stdin) {
  process.stdin.on('end', shutdown);
  process.stdin.resume();
}
