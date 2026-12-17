import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const errors = [];

function mustExist(relPath) {
  const abs = path.join(root, relPath);
  if (!fs.existsSync(abs)) {
    errors.push(`Missing required file: ${relPath}`);
  }
}

const requiredFiles = [
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  'SECURITY.md',
  'PRIVACY.md',
  'MEDICAL_DISCLAIMER.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'CODEOWNERS',
  'SUPPORT.md',
  'llms.txt',
  '.editorconfig',
  '.gitattributes',
  '.gitignore',
  'CITATION.cff',
  'docs/architecture.md',
  'docs/clinical-basis.md',
  'docs/accessibility.md',
  'docs/testing.md',
  'docs/deployment.md',
  'docs/design-system.md',
  'docs/threat-model.md',
  'docs/data-sources.md',
  'docs/data-verification.md',
  'docs/i18n-guide.md',
  'docs/translation-review.md',
  'docs/known-issues.md',
  'docs/traceability.md',
  'docs/JUDGES.md',
  'docs/SUBMISSION.md',
  'docs/bug-log.md',
  'docs/licenses.md',
  'docs/sbom.json',
  'docs/reports/lighthouse.report.json',
  'docs/reports/lighthouse.report.html',
  'docs/releases/v0.6.0.md',
  'docs/releases/v0.7.0.md',
  'docs/releases/v0.8.0.md',
  'docs/releases/v1.0.0.md',
  'vercel.json',
  'docs/adr/0001-pwa-offline-first.md',
  'docs/adr/0002-client-only-no-backend.md',
  'docs/adr/0003-localstorage-data-classification.md',
  'docs/adr/0004-overflow-x-clip-sticky-header.md',
  'docs/adr/0005-areas-as-keys-data-model.md',
  'docs/adr/0006-tts-fallback-strategy.md',
  'docs/adr/0007-csp-and-uri-sanitization.md',
  'docs/screenshots/wizard-en.png',
  'docs/screenshots/wizard-hi.png',
  'docs/screenshots/wizard-mr.png',
  'docs/screenshots/escalation-en.png',
  'docs/screenshots/monitor-en.png',
  'docs/screenshots/hospitals-en.png',
  'docs/screenshots/passport-en.png',
];

for (const file of requiredFiles) {
  mustExist(file);
}

// 1. Collect all markdown files in root + docs/
function collectMarkdownFiles(dirRel) {
  const dirAbs = path.join(root, dirRel);
  const out = [];
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const rel = dirRel ? `${dirRel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (
        ['node_modules', 'dist', 'test-results', 'playwright-report'].includes(
          entry.name,
        )
      ) {
        continue;
      }
      if (dirRel === '' && entry.name !== 'docs') {
        continue;
      }
      out.push(...collectMarkdownFiles(rel));
    } else if (entry.name.endsWith('.md')) {
      out.push(rel);
    }
  }
  return out;
}

const mdFiles = collectMarkdownFiles('');
const legacyPlaceholders = [
  '[COPYRIGHT HOLDER NAME]',
  '[LIVE DEPLOYMENT URL PLACEHOLDER]',
  '[DEMO VIDEO URL PLACEHOLDER]',
  '<REPO_URL>',
];

// 2. Verify local markdown links and check for unapproved legacy placeholders
const linkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;
for (const rel of mdFiles) {
  const abs = path.join(root, rel);
  const content = fs.readFileSync(abs, 'utf8');
  const dir = path.dirname(abs);

  for (const legacy of legacyPlaceholders) {
    if (content.includes(legacy)) {
      errors.push(`${rel} contains unstandardized placeholder "${legacy}"`);
    }
  }

  let match;
  while ((match = linkRe.exec(content)) !== null) {
    const rawTarget = match[1].trim();
    if (
      rawTarget.startsWith('http://') ||
      rawTarget.startsWith('https://') ||
      rawTarget.startsWith('mailto:') ||
      rawTarget.startsWith('#')
    ) {
      continue;
    }
    const cleanTarget = rawTarget.split('#')[0];
    if (!cleanTarget) continue;
    const resolved = path.resolve(dir, cleanTarget);
    if (!fs.existsSync(resolved)) {
      errors.push(`${rel}: broken link target "${rawTarget}"`);
    }
  }
}

// 3. Verify separate layer counts against real test runs / source files
function countSourceFiles(dirRel, pattern) {
  let count = 0;
  for (const entry of fs.readdirSync(path.join(root, dirRel), {
    withFileTypes: true,
  })) {
    const rel = `${dirRel}/${entry.name}`;
    if (entry.isDirectory()) {
      count += countSourceFiles(rel, pattern);
    } else if (pattern.test(entry.name)) {
      count += 1;
    }
  }
  return count;
}

const vitestFileCount = countSourceFiles('src', /\.test\.tsx?$/);
const e2eContent = fs.readFileSync(
  path.join(root, 'e2e/befast.spec.ts'),
  'utf8',
);
const e2eSpecCount = (e2eContent.match(/^\s*test\s*\(/gm) ?? []).length;
const pwConfig = fs.readFileSync(
  path.join(root, 'playwright.config.ts'),
  'utf8',
);
const viewportProjectsCount = (pwConfig.match(/name:\s*['"]chromium-/g) ?? [])
  .length;
const expectedE2eCases = e2eSpecCount * viewportProjectsCount;

// Run vitest with JSON output and cross-check real Vitest test count (Vitest 5 writes .vitest/json/output.json)
let realVitestTests = null;
const vitestDir = path.join(root, '.vitest');
const vitestReportPath = path.join(vitestDir, 'json', 'output.json');
try {
  const vitestOut = execFileSync(
    process.execPath,
    [
      path.join(root, 'node_modules/vitest/vitest.mjs'),
      'run',
      '--reporter=json',
      '--maxWorkers=2',
    ],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const jsonText = fs.existsSync(vitestReportPath)
    ? fs.readFileSync(vitestReportPath, 'utf8')
    : vitestOut;
  const parsed = JSON.parse(jsonText);
  realVitestTests = parsed.numTotalTests;
  if (parsed.numFailedTests > 0) {
    errors.push(`Vitest reported ${parsed.numFailedTests} failed tests`);
  }
} catch (err) {
  errors.push(`Unable to run Vitest JSON check: ${err.message}`);
} finally {
  if (fs.existsSync(vitestDir)) {
    fs.rmSync(vitestDir, { recursive: true, force: true });
  }
}

const countCheckedDocs = [
  'README.md',
  'docs/testing.md',
  'docs/JUDGES.md',
  'docs/SUBMISSION.md',
];

for (const rel of countCheckedDocs) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) continue;
  const content = fs.readFileSync(abs, 'utf8');
  if (realVitestTests !== null && !content.includes(String(realVitestTests))) {
    errors.push(`${rel}: missing real Vitest test count (${realVitestTests})`);
  }
  if (!content.includes(String(vitestFileCount))) {
    errors.push(`${rel}: missing Vitest file count (${vitestFileCount})`);
  }
  if (!content.includes(String(expectedE2eCases))) {
    errors.push(
      `${rel}: missing Playwright e2e case count (${expectedE2eCases})`,
    );
  }
}

// 4. Verify Lighthouse scores match docs/reports/lighthouse.report.json
const lhPath = path.join(root, 'docs/reports/lighthouse.report.json');
if (fs.existsSync(lhPath)) {
  const lh = JSON.parse(fs.readFileSync(lhPath, 'utf8'));
  const perf = Math.round((lh.categories?.performance?.score ?? 0) * 100);
  const a11y = Math.round((lh.categories?.accessibility?.score ?? 0) * 100);
  const bp = Math.round((lh.categories?.['best-practices']?.score ?? 0) * 100);
  const seo = Math.round((lh.categories?.seo?.score ?? 0) * 100);

  for (const rel of ['README.md', 'docs/JUDGES.md']) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const content = fs.readFileSync(abs, 'utf8');
    for (const [name, score] of [
      ['Performance', perf],
      ['Accessibility', a11y],
      ['Best Practices', bp],
      ['SEO', seo],
    ]) {
      if (!content.includes(String(score))) {
        errors.push(`${rel}: missing Lighthouse ${name} score (${score})`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error('Documentation check FAILED:');
  for (const e of errors) {
    console.error(` - ${e}`);
  }
  process.exit(1);
}

console.log(
  `Docs check PASSED: ${mdFiles.length} markdown files verified; Vitest=${realVitestTests} tests/${vitestFileCount} files; Playwright=${expectedE2eCases} cases (${e2eSpecCount} specs x ${viewportProjectsCount} viewports).`,
);
