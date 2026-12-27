import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const baselineDir = path.join(rootDir, 'parity', 'baseline');
const currentDir = path.join(rootDir, 'parity', 'current');
const diffDir = path.join(rootDir, 'parity', 'diff');

const BASE_URL = process.env.PARITY_URL || 'http://127.0.0.1:4200';
const UPDATE_BASELINE = process.argv.includes('--update-baseline');
const MAX_DIFF_RATIO = 0.003; // 0.3%

const ROUTES = [
  { name: 'home', hash: '#/' },
  { name: 'about', hash: '#/من-نحن' },
  { name: 'services', hash: '#/الخدمات' },
  { name: 'service-detail', hash: '#/الخدمات/ذكاء-اصطناعي' },
  { name: 'projects', hash: '#/المشاريع' },
  { name: 'project-detail', hash: '#/المشاريع/طلاب-السعودية-إدارة-وسائل-التواصل-الاجتماعي' },
  { name: 'articles', hash: '#/المقالات' },
  { name: 'careers', hash: '#/الوظائف' },
  { name: 'contact', hash: '#/اتصل-بنا' },
  { name: 'privacy', hash: '#/سياسة-الخصوصية' },
];

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
];

const STYLE_SELECTORS = [
  'h1',
  'h2',
  'h3',
  '.th-eyebrow',
  '.th-body',
  '.th-small',
  'header nav a',
  'header .th-btn',
  '.th-btn-primary',
  '.th-more-btn',
  '.stat-num',
  '.srv-card__title',
  '.work-title',
  '.td-quote',
  '.th-footer__heading',
  '.th-footer__link',
  '.th-footer__stat-num',
  '.th-footer__stat-label',
  '.th-footer__tagline',
  '.th-footer__copy',
  '.mock-cal-days span',
];

async function loadDeps() {
  const { chromium } = await import('playwright');
  const { default: pixelmatch } = await import('pixelmatch');
  const { PNG } = await import('pngjs');
  return { chromium, pixelmatch, PNG };
}

async function captureTypography(page) {
  return page.evaluate((selectors) => {
    const out = [];
    const seen = new Set();
    for (const sel of selectors) {
      const nodes = Array.from(document.querySelectorAll(sel));
      for (let i = 0; i < Math.min(nodes.length, 3); i++) {
        const el = nodes[i];
        if (seen.has(el)) continue;
        seen.add(el);
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        const cs = getComputedStyle(el);
        out.push({
          selector: sel,
          index: i,
          text: (el.textContent || '').trim().slice(0, 48),
          fontFamily: cs.fontFamily,
          fontWeight: cs.fontWeight,
          fontSize: cs.fontSize,
          lineHeight: cs.lineHeight,
          letterSpacing: cs.letterSpacing,
          color: cs.color,
        });
        if (out.length >= 40) return out;
      }
    }
    return out;
  }, STYLE_SELECTORS);
}

function diffStyles(baseline, current) {
  const diffs = [];
  const maxLen = Math.max(baseline.length, current.length);
  for (let i = 0; i < maxLen; i++) {
    const b = baseline[i];
    const c = current[i];
    if (!b || !c) {
      diffs.push({ index: i, baseline: b ?? null, current: c ?? null });
      continue;
    }
    const keys = ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'letterSpacing', 'color'];
    for (const k of keys) {
      if (b[k] !== c[k]) {
        diffs.push({
          selector: c.selector,
          index: c.index,
          text: c.text,
          property: k,
          baseline: b[k],
          current: c[k],
        });
      }
    }
  }
  return diffs;
}

async function run() {
  let deps;
  try {
    deps = await loadDeps();
  } catch (err) {
    console.error(
      'Missing optional dev tools for visual parity. Install locally with: npm i -D playwright pixelmatch pngjs && npx playwright install chromium',
    );
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  const { chromium, pixelmatch, PNG } = deps;
  fs.mkdirSync(baselineDir, { recursive: true });
  fs.mkdirSync(currentDir, { recursive: true });
  fs.mkdirSync(diffDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  let failed = false;

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();

      for (const route of ROUTES) {
        const key = `${route.name}-${vp.name}`;
        await page.goto(`${BASE_URL}/${route.hash}`, { waitUntil: 'networkidle' });
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, document.body.scrollHeight);
          await new Promise((r) => setTimeout(r, 300));
          window.scrollTo(0, 0);
          await new Promise((r) => setTimeout(r, 200));
        });

        const shotPath = path.join(UPDATE_BASELINE ? baselineDir : currentDir, `${key}.png`);
        const stylePath = path.join(UPDATE_BASELINE ? baselineDir : currentDir, `${key}.styles.json`);

        await page.screenshot({ path: shotPath, fullPage: true });
        const styles = await captureTypography(page);
        fs.writeFileSync(stylePath, JSON.stringify(styles, null, 2));

        if (UPDATE_BASELINE) {
          console.log(`[baseline] captured ${key}`);
          continue;
        }

        const baseShotPath = path.join(baselineDir, `${key}.png`);
        const baseStylePath = path.join(baselineDir, `${key}.styles.json`);
        if (!fs.existsSync(baseShotPath) || !fs.existsSync(baseStylePath)) {
          console.error(`[FAIL] Missing baseline for ${key}. Run with --update-baseline first.`);
          failed = true;
          continue;
        }

        const imgBase = PNG.sync.read(fs.readFileSync(baseShotPath));
        const imgCurr = PNG.sync.read(fs.readFileSync(shotPath));
        const w = Math.min(imgBase.width, imgCurr.width);
        const h = Math.min(imgBase.height, imgCurr.height);
        const diffPng = new PNG({ width: w, height: h });

        let mismatched = Math.abs(imgBase.width - imgCurr.width) * h + Math.abs(imgBase.height - imgCurr.height) * w;
        if (imgBase.width === imgCurr.width && imgBase.height === imgCurr.height) {
          mismatched = pixelmatch(imgBase.data, imgCurr.data, diffPng.data, w, h, {
            threshold: 0.1,
          });
        }
        const totalPixels = imgBase.width * imgBase.height;
        const diffRatio = mismatched / Math.max(1, totalPixels);

        const baseStyles = JSON.parse(fs.readFileSync(baseStylePath, 'utf8'));
        const styleDiffs = diffStyles(baseStyles, styles);

        if (diffRatio > MAX_DIFF_RATIO || styleDiffs.length > 0) {
          failed = true;
          fs.writeFileSync(path.join(diffDir, `${key}.diff.png`), PNG.sync.write(diffPng));
          fs.writeFileSync(path.join(diffDir, `${key}.styles.diff.json`), JSON.stringify(styleDiffs, null, 2));
          console.error(
            `[FAIL] ${key}: pixelDiff=${(diffRatio * 100).toFixed(3)}% (max 0.300%), styleDiffs=${styleDiffs.length}`,
          );
        } else {
          console.log(`[PASS] ${key}: pixelDiff=${(diffRatio * 100).toFixed(3)}%, styleDiffs=0`);
        }
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  if (failed) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
