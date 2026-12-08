import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');

function parseVars(block: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const re = /(--color-[a-z-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*;/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(block)) !== null) {
    const name = match[1];
    const value = match[2];
    if (name && value) {
      vars[name] = value.toUpperCase();
    }
  }
  return vars;
}

function tok(tokens: Record<string, string>, key: string): string {
  const val = tokens[key];
  if (!val) {
    throw new Error(`Missing token ${key}`);
  }
  return val;
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const linearize = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Design system tokens & WCAG AA contrast', () => {
  const cssPath = path.join(projectRoot, 'src/index.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  const rootMatch = css.match(/:root\s*\{([^}]+)\}/);
  const darkMatch = css.match(/\[data-theme=['"]dark['"]\]\s*\{([^}]+)\}/);

  const light = parseVars(rootMatch?.[1] ?? '');
  const dark = parseVars(darkMatch?.[1] ?? '');

  it('defines all semantic color tokens in both light and dark themes', () => {
    const required = [
      '--color-bg',
      '--color-surface',
      '--color-surface-muted',
      '--color-text',
      '--color-text-muted',
      '--color-border',
      '--color-brand',
      '--color-brand-text',
      '--color-on-solid',
      '--color-emergency',
      '--color-emergency-soft',
      '--color-emergency-text',
      '--color-unsure',
      '--color-unsure-soft',
      '--color-unsure-text',
      '--color-calm',
      '--color-calm-soft',
      '--color-calm-text',
    ];
    for (const token of required) {
      expect(light[token], `Light missing ${token}`).toMatch(/^#[0-9A-F]{6}$/);
      expect(dark[token], `Dark missing ${token}`).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('meets WCAG AA >= 4.5:1 for all text pairs in light and dark modes', () => {
    const checkPairs = (mode: string, tokens: Record<string, string>) => {
      const textPairs: Array<[string, string, string]> = [
        ['text on bg', tok(tokens, '--color-text'), tok(tokens, '--color-bg')],
        [
          'text on surface',
          tok(tokens, '--color-text'),
          tok(tokens, '--color-surface'),
        ],
        [
          'text on surface-muted',
          tok(tokens, '--color-text'),
          tok(tokens, '--color-surface-muted'),
        ],
        [
          'text-muted on bg',
          tok(tokens, '--color-text-muted'),
          tok(tokens, '--color-bg'),
        ],
        [
          'text-muted on surface',
          tok(tokens, '--color-text-muted'),
          tok(tokens, '--color-surface'),
        ],
        [
          'text-muted on surface-muted',
          tok(tokens, '--color-text-muted'),
          tok(tokens, '--color-surface-muted'),
        ],
        [
          'on-solid on emergency',
          tok(tokens, '--color-on-solid'),
          tok(tokens, '--color-emergency'),
        ],
        [
          'on-solid on unsure',
          tok(tokens, '--color-on-solid'),
          tok(tokens, '--color-unsure'),
        ],
        [
          'on-solid on calm',
          tok(tokens, '--color-on-solid'),
          tok(tokens, '--color-calm'),
        ],
        [
          'emergency-text on emergency-soft',
          tok(tokens, '--color-emergency-text'),
          tok(tokens, '--color-emergency-soft'),
        ],
        [
          'emergency-text on surface',
          tok(tokens, '--color-emergency-text'),
          tok(tokens, '--color-surface'),
        ],
        [
          'unsure-text on unsure-soft',
          tok(tokens, '--color-unsure-text'),
          tok(tokens, '--color-unsure-soft'),
        ],
        [
          'unsure-text on surface',
          tok(tokens, '--color-unsure-text'),
          tok(tokens, '--color-surface'),
        ],
        [
          'calm-text on calm-soft',
          tok(tokens, '--color-calm-text'),
          tok(tokens, '--color-calm-soft'),
        ],
        [
          'calm-text on surface',
          tok(tokens, '--color-calm-text'),
          tok(tokens, '--color-surface'),
        ],
        [
          'brand-text on bg',
          tok(tokens, '--color-brand-text'),
          tok(tokens, '--color-bg'),
        ],
        [
          'brand-text on surface',
          tok(tokens, '--color-brand-text'),
          tok(tokens, '--color-surface'),
        ],
        [
          'brand-text on surface-muted',
          tok(tokens, '--color-brand-text'),
          tok(tokens, '--color-surface-muted'),
        ],
      ];

      for (const [label, fg, bg] of textPairs) {
        const ratio = contrastRatio(fg, bg);
        expect(
          ratio,
          `${mode}: ${label} (${fg} on ${bg}) = ${ratio.toFixed(2)}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    };

    checkPairs('light', light);
    checkPairs('dark', dark);
  });

  it('meets WCAG AA >= 3.0:1 for UI/border pairs in light and dark modes', () => {
    const checkUi = (mode: string, tokens: Record<string, string>) => {
      const uiPairs: Array<[string, string, string]> = [
        [
          'border on bg',
          tok(tokens, '--color-border'),
          tok(tokens, '--color-bg'),
        ],
        [
          'border on surface',
          tok(tokens, '--color-border'),
          tok(tokens, '--color-surface'),
        ],
        [
          'emergency on surface',
          tok(tokens, '--color-emergency'),
          tok(tokens, '--color-surface'),
        ],
        [
          'unsure on surface',
          tok(tokens, '--color-unsure'),
          tok(tokens, '--color-surface'),
        ],
        [
          'calm on surface',
          tok(tokens, '--color-calm'),
          tok(tokens, '--color-surface'),
        ],
        [
          'brand on surface',
          tok(tokens, '--color-brand'),
          tok(tokens, '--color-surface'),
        ],
        [
          'brand on bg',
          tok(tokens, '--color-brand'),
          tok(tokens, '--color-bg'),
        ],
      ];

      for (const [label, fg, bg] of uiPairs) {
        const ratio = contrastRatio(fg, bg);
        expect(
          ratio,
          `${mode}: ${label} (${fg} on ${bg}) = ${ratio.toFixed(2)}`,
        ).toBeGreaterThanOrEqual(3.0);
      }
    };

    checkUi('light', light);
    checkUi('dark', dark);
  });

  it('bundles self-hosted fonts <= 150 KB combined', () => {
    const fontPaths = [
      path.join(projectRoot, 'public/fonts/inter-var-latin.woff2'),
      path.join(projectRoot, 'public/fonts/noto-sans-devanagari-regular.woff2'),
      path.join(projectRoot, 'public/fonts/noto-sans-devanagari-bold.woff2'),
    ];
    for (const fontPath of fontPaths) {
      expect(fs.existsSync(fontPath), `Font missing: ${fontPath}`).toBe(true);
    }
    const totalSize = fontPaths.reduce(
      (sum, fontPath) => sum + fs.statSync(fontPath).size,
      0,
    );
    expect(totalSize).toBeLessThanOrEqual(150 * 1024);
  });
});
