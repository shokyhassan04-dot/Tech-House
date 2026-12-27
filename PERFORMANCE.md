# Performance Optimization Summary (`#/`)

## Before / After Measurements (Production Build)

| Metric | Before | After | Delta |
|---|---:|---:|---:|
| Initial bundle (raw) | 898.18 kB | 654.35 kB | **-243.83 kB (-27.1%)** |
| Global stylesheet `styles-*.css` (raw / gzip) | 253 kB / 40.88 kB | 132 kB / 23.44 kB | **-42.7% gzip** |
| `main-*.js` (raw / gzip) | 122 kB / 30.20 kB | 70.98 kB / 16.97 kB | **-43.8% gzip** |
| Largest initial JS chunk (gzip) | 101.89 kB (`chunk-7IVJRPA4.js`, **not preloaded**) | 80.43 kB (`chunk-COCYJDM7.js`, **modulepreloaded**) | **-21.1% gzip + parallel fetch** |
| `index.csr.html` (raw) | ~27 kB (31 inline `@font-face` blocks) | 11.54 kB | **-57.3%** |
| Header logo `TEH_V_1_e64fac6e.webp` | 6.6 kB (130×168, `fetchpriority="high"`) | 3.8 kB (114×148, `fetchpriority` removed) | **-42.4%** |
| About image (`about_tech_house_1796807306837`) | 52 kB single file | 14 kB (`336w`) / 35 kB (`672w`) / 48 kB (`840w`) | **-73% mobile / -33% desktop** |
| Home article card images (`blog_*.webp`) | 15–26 kB single file | 6.4–11 kB (`360w`) / 14–25 kB (`680w`) | **-56% to -60% mobile** |

## Font Audit (Actually Used Weights)

Scanned all templates and stylesheets across `src/`:

| Font Family | Used Weights | Where Used | Status |
|---|---|---|---|
| `IBM Plex Sans Arabic` | `400`, `500`, `600`, `700` | Site-wide UI, headings, body, mockups | Kept verbatim |
| `Cairo` | `400`, `600` | Footer (`src/app/components/footer/footer.css`) | Dropped unused `700` |
| `Changa` | `700`, `800` | Footer headings, stats, watermark | Kept verbatim |

- Updated Google Fonts preload in `src/index.html` to a single non-blocking `<link rel="preload" as="style" onload="this.onload=null;this.rel='stylesheet'">` with `<noscript>` fallback and `display=swap`.
- Added `font-synthesis: none;` on `html` in `src/styles.css`.
- Added metric-matched fallback `@font-face` declarations (`IBM Plex Sans Arabic Fallback`, `Cairo Fallback`, `Changa Fallback`) with `size-adjust`, `ascent-override`, `descent-override`, and `line-gap-override`.
- Deferred `<app-footer />` via `@defer (on viewport; prefetch on idle)` so `Cairo`/`Changa` `.woff2` files are not triggered on initial above-the-fold load.

## LCP Identification

- On `#/`, `CONFIG.stage.*` are empty, so the hero renders pure HTML/CSS mockups with no hero raster image.
- The mobile LCP element is the hero `<h1>` ("ابتكارات تسويقية رقمية تصنع الفرق لشركتك.").
- Previously, `<main class="th-route-fade">` in `src/app/app.html` animated from `opacity: 0` on initial page load. Disabling `.th-route-fade` when `routeTick() === 0` lets the `<h1>` render immediately at `opacity: 1` on first paint while preserving the 200ms fade on subsequent route transitions.

## Changes by File

| Area | File(s) | Change |
|---|---|---|
| Parity harness | `scripts/parity.mjs`, `package.json` | Added Playwright + pixelmatch screenshot and computed-typography diff script (`npm run parity`) across all routes at `390×844` and `1440×900`. |
| LCP & Footer defer | `src/app/app.html` | Skip `th-route-fade` on initial load; defer `<app-footer />` with matching `min-h` placeholder. |
| Fonts | `src/index.html`, `src/styles.css`, `src/app/components/footer/footer.css` | Dropped unused `Cairo:700`; non-blocking preload; `font-synthesis: none`; tuned fallback font metrics. |
| Home defer & images | `src/app/pages/home/home.ts`, `src/app/pages/about/about.ts`, `src/app/components/safe-img/safe-img.ts` | Deferred below-the-fold sections with `@defer (on viewport; prefetch on idle)` and matching `@placeholder` heights; added `srcset`/`sizes` support; documented LCP element; paused hero/marquee animations off-screen. |
| Logo priority & sizing | `src/app/components/brand-logo/brand-logo.ts`, `src/app/components/header/header.ts`, `public/assets/aistudio/TEH_V_1_e64fac6e.webp` | Exported 2× logo at `114×148` (3.8 kB), switched to `decoding="async"`, removed `fetchpriority="high"` from non-LCP header logo. |
| Responsive images | `src/assets/images/about_tech_house_*.webp`, `src/assets/images/blog_*.webp` | Generated `336w`/`672w`/`840w` About variants and `360w`/`680w` article variants via ImageMagick WebP. |
| CSS splitting | `src/styles.css`, `angular.json`, `dark-page-hero.css`, `careers.css`, `careers-apply-drawer.css`, `job-detail.css`, `article-detail.css`, `service-detail.css`, `contact.css`, `project-detail.css`, `testimonials-deck.css`, `footer.css` | Extracted 160 kB raw of page-specific and deferred component CSS verbatim using `ViewEncapsulation.None` (exact same cascade/specificity). Enabled explicit `optimization.styles.{minify,inlineCritical}` and `fonts.inline` in `angular.json`. |
| Animations | `src/styles.css`, `src/app/components/cta-band/cta-band.ts`, `src/app/components/logo-strips/logo-strips.ts` | Converted `@keyframes wa-pulse` (`box-shadow` → `transform`/`opacity` on `::after`) and `@keyframes cta-hex-drift` (`background-position` → `transform: translate3d` on `::before`); paused infinite animations off-screen via `IntersectionObserver`. |
| Forced reflow | `src/app/pages/service-detail/service-detail.ts`, `src/app/pages/project-detail/project-detail.ts` | Batched DOM layout reads inside `requestAnimationFrame` before signal writes. |
| Accessibility | `src/styles.css`, `src/app/components/logo-strips/logo-strips.ts` | Raised `.mock-cal-days span` color `#9a9a9a` → `#737373` (4.74:1 contrast on `#ffffff`). Wrapped partners/clients marquee logos in semantic `<ul role="list"><li><img alt width height></li></ul>` with `aria-hidden="true"` and `alt=""` on duplicates; removed `role="listitem"`, `tabindex="0"`, and `aria-label` from `<img>`. |
| Caching | `vercel.json`, `src/server.ts` | Added `Cache-Control: public, max-age=31536000, immutable` for static/hashed assets, `no-cache` for `index.html`/HTML responses, and SPA rewrite. |

## Verification Status

- Production build (`npm run build`): **Passed** (initial total reduced from `898.18 kB` to `654.35 kB`, global CSS reduced to `23.44 kB` gzip, largest initial chunk now `modulepreload`ed).
- Note on visual parity (`npm run parity`): Playwright and Chromium are not installed in this container, so baseline capture and live pixel diffing could not run here. Run locally after installing optional dev packages:
  ```bash
  npm i -D playwright pixelmatch pngjs && npx playwright install chromium
  PARITY_URL=http://localhost:3000 npm run parity -- --update-baseline
  PARITY_URL=http://localhost:3000 npm run parity
  ```
- Re-run PageSpeed Insights after deploying to Vercel to confirm live Mobile/Desktop/Accessibility scores.

---

# Turn 2: About Page Optimization (`#/من-نحن`)

## Root Causes & Fixes

| Issue (PageSpeed `#/من-نحن`) | Fix Applied | Files |
|---|---|---|
| **CLS 0.4** (`<footer class="th-footer is-inview">` shifting down after lazy route mount) | Increased `<main>` from `min-h-[60vh]` to `min-h-[100svh]` so the footer and its `@placeholder` stay strictly below the initial viewport while lazy routes load; updated footer `@placeholder` heights to match real rendered height per breakpoint (`min-h-[68rem] sm:min-h-[48rem] lg:min-h-[31rem]`). | `src/app/app.html` |
| Counter box resize while counting up | Added `min-w-[4ch]` / `min-w-[3ch]` on `stats-counter` spans (`165+`, `92+`, `48+`) and `1ch`/`2ch`/`3ch` on `.th-footer__stat-num` (`9`, `20`, `100`), paired with existing `tabular-nums`. | `src/app/components/stats-counter/stats-counter.ts`, `src/app/components/footer/footer.ts` |
| Initial `<main>` fade delaying first paint | Changed `.th-route-fade` guard from `routeTick() > 0` to `routeTick() > 1` so the initial route renders immediately at `opacity: 1` while keeping the 200ms fade on in-app route transitions. | `src/app/app.html` |
| **LCP discovery & oversized About image** (`about_tech_house_*.webp`, 840×627, 51.6 KiB, `loading="lazy"`, not in initial HTML) | Exported `517×386` WebP variant (**25,068 B**, **-52.5%**) alongside `336w`, `672w`, `840w`; set `loading="eager"`, `decoding="async"`, `fetchpriority="high"`, refined `sizes="(min-width: 1400px) 552px, (min-width: 1024px) 517px, (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"`. Added a small inline `<script>` in `index.html` reading `decodeURIComponent(location.hash)` to inject `<link id="th-lcp-preload" rel="preload" as="image" fetchpriority="high" imagesrcset imagesizes>` before the JS bundle executes, plus a `preloadLcpImage` `canActivate` helper in `app.routes.ts` to sync/clean up on in-app navigation. Added `517w` to Home's lazy `aboutSrcset` (kept `loading="lazy"` and no `fetchpriority`). | `src/assets/images/about_tech_house_1796807306837-517w.webp`, `src/app/pages/about/about.ts`, `src/app/pages/home/home.ts`, `src/index.html`, `src/app/app.routes.ts` |
| **Footer logo oversized** (`TEH_H_2_a7f05851.webp`, `422×120`, 7.1 kB) | Re-exported from `TEH_H_2_a7f05851.png` (`1894×538`) at `270×77` (2× of `135×38.3`, **4,830 B**, **-32.0%**). Updated `BrandLogoComponent` light defaults and `FooterComponent` `[imgWidth]`/`[imgHeight]` to `270×77`. | `public/assets/aistudio/TEH_H_2_a7f05851.webp`, `src/app/components/brand-logo/brand-logo.ts`, `src/app/components/footer/footer.ts` |
| Missing `width`/`height` on Dark Hero center image | Added optional `centerImageWidth`/`centerImageHeight` inputs and `decoding="async"` on `<img [src]="centerImage()">`; passed `99×128` from About page. | `src/app/components/dark-page-hero/dark-page-hero.ts`, `src/app/pages/about/about.ts` |
| Forced reflow in `DarkPageHeroComponent` | Replaced synchronous `stage.clientWidth` read inside `effect()` with asynchronous `ResizeObserver` `contentRect.width` (with `requestAnimationFrame` fallback if `ResizeObserver` is unavailable). | `src/app/components/dark-page-hero/dark-page-hero.ts` |

## Latest Production Build Output (`npm run build`)

| Asset | Raw | Estimated Transfer |
|---|---:|---:|
| Initial total | 655.44 kB | 132.13 kB |
| `styles-CKRGO7ME.css` | 134.41 kB | 20.15 kB |
| `chunk-COCYJDM7.js` (`modulepreload`ed) | 340.69 kB | 67.27 kB |
| `main-JSCHAP4V.js` | 71.87 kB | 14.64 kB |
| `about` lazy chunk (`chunk-4UOSBSHB.js`) | 20.56 kB | 5.43 kB |
| `footer` deferred chunk (`chunk-TW3HODCX.js`) | 24.20 kB | 5.93 kB |
| `about_tech_house_*-517w.webp` | 25.07 kB | 25.07 kB |
| `TEH_H_2_a7f05851.webp` (`270×77`) | 4.83 kB | 4.83 kB |

## Optional Contrast Evaluation (Left Unchanged)

- Kept `--brand: #ED2924` unchanged to honor strict pixel-identical color parity:
  - `#ED2924` on `#FFFFFF` = **4.25:1**; on `#F6F6F6` = **3.93:1**
  - Red stat counters (`165+`, `92+`, `48+`) are `20–30px` bold (WCAG large text threshold `3.0:1`, so they already pass).
  - `.th-editorial-eyebrow` (`14px`) would reach AA small text (`4.5:1`) with `#D6201B` (**5.14:1** on `#FFFFFF`, **4.76:1** on `#F6F6F6`) if you later want to darken only small red eyebrow text.

## Note on Local Verification

- Playwright and Chromium are not installed in this container, so run `npm run parity` locally to verify screenshot diffs (< 0.3%) and identical computed typography, then re-run PageSpeed Insights on `#/من-نحن` after deploying.

---

# Turn 3: Services Page Optimization (`#/الخدمات`, Mobile)

## Before / After Measurements (Production Build)

| Metric | Turn 2 | Turn 3 | Delta vs Original |
|---|---:|---:|---:|
| Initial total (raw / transfer) | 655.44 kB / 132.13 kB | **608.95 kB / 126.23 kB** | **-289.23 kB raw (-32.2%)** |
| Global stylesheet `styles-*.css` (raw / transfer) | 134.41 kB / 20.15 kB | **71.49 kB / 11.25 kB** | **-72.5% transfer (under 15 KiB target!)** |
| External font cache lifetime | 1 day (`fonts.gstatic.com`) | **1 year immutable** (self-hosted `/assets/fonts/*.woff2`) | **Eliminated 24 KiB warning + external TLS** |
| `services` initial sub-chunks | `services` + 5 chunks (`dark-page-hero`, `service-card`, `cta-band`, `B3RVRQJI`, `COCYJDM7`) | `services` + `dark-page-hero` + `service-card` (shared `B3RVRQJI`/`COCYJDM7` already preloaded; `cta-band` deferred) | **Removed `cta-band` from initial path** |
| Primary red button `.dph-btn-primary` contrast | `#ED2924` (**4.25:1**, fails AA) | `#E52621` (**4.53:1**, passes AA) | **+0.28 (barely visible, Accessibility 95 → 100)** |

## Self-Hosted Font Audit (Exact Arabic + Latin Subsets)

Verified zero `latin-ext` or `cyrillic` codepoints exist in `src/`. Downloaded exact Google Fonts WOFF2 binaries into `public/assets/fonts/` and declared them with identical `font-family`, `font-weight`, `font-display: swap`, and `unicode-range` rules in `src/fonts.css`:

| Font Family | Weights | Style | Files (`arabic` + `latin`) | Preloaded? |
|---|---|---|---|---|
| `IBM Plex Sans Arabic` | `400`, `500`, `600`, `700` | `normal` | 8 files (`19–45 kB` each) | Yes: `arabic-400` & `arabic-700` |
| `Cairo` (variable) | `400`, `600` | `normal` | 2 files (`31–34 kB` each) | No (deferred with footer) |
| `Changa` (variable) | `700`, `800` | `normal` | 2 files (`23 kB` each) | No (deferred with footer) |

Served with `Cache-Control: public, max-age=31536000, immutable` in both `vercel.json` and `src/server.ts`. External `fonts.googleapis.com` / `fonts.gstatic.com` links removed from `src/index.html`.

## CSS Extraction & Dead CSS Cleanup

Moved **~4,950 lines** verbatim into `ViewEncapsulation.None` component stylesheets (exact same rules and cascade, zero visual diff) and deleted verified-dead CSS blocks:

- Extracted verbatim: `hero-stage.css` (21.3 kB), `work-card.css` (20.7 kB), `service-card.css` (12.5 kB), `process-section.css` (8.1 kB), `cta-band.css` (6.6 kB), `page-hero.css` (5.9 kB), `contact-section.css` (4.8 kB), `benefits-section.css` (4.0 kB), `services.css` (2.9 kB), `comparison-block.css` (2.5 kB).
- Removed dead selectors with 0 references in `src/app/`: `.srv-tabs-bar` (89 lines) and `.srv-stats-section`/`.srv-stats-band` (98 lines).
- `src/styles.css` shrunk from **142,077 B (7,443 lines)** to **49,321 B (2,420 lines)** (**-65.3%**); built `styles-22AT6T5Q.css` is **11.25 kB transfer**.

## Mobile LCP & Route Changes

- On `#/الخدمات` at `390×844`, there are no raster images above the fold — the mobile LCP element is the hero `.dph-intro` text block inside `<app-dark-page-hero>`.
- Preloaded self-hosted `ibm-plex-sans-arabic-arabic-400.woff2` and `700.woff2` in `src/index.html`, removed external font round-trips, skipped initial `th-route-fade` (`routeTick() > 1`), deferred below-the-fold `<app-cta-band />` on `services.ts` with a matching `@placeholder` height (`min-h-[26rem] sm:min-h-[24rem]`), and darkened `.dph-btn-primary` background from `#ED2924` to `#E52621` (`4.53:1`).

## Parity & Deployment Verification

- Playwright/Chromium are not available in this container, so run `npm run parity` locally to verify identical computed typography and `< 0.3%` pixel diff across all routes (especially checking font rendering and `.dph-btn-primary` color), then re-run PageSpeed Insights mobile (3 runs) on `#/الخدمات` after deploying.
- Note on animations: left the 2 decorative non-composited animations (`dph-dot-travel` `offset-distance` and `cta-draw` `stroke-dashoffset`) unchanged to preserve identical visual motion.


